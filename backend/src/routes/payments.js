import { loadReceivers } from '../receivers.js';

import express, { Router } from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import multer from 'multer';
import sharp from 'sharp';
import { config } from '../config.js';
import { db } from '../db.js';
import { HttpError } from '../errors.js';
import { insertReturningId } from '../helpers.js';
import { auth, idParam, limiter, validate } from '../middleware.js';
import { availableProviders, PROVIDERS, processEvent } from '../payments.js';
import { checkoutIn } from '../schemas.js';
import { iso, money, paymentOut, subscriptionOut } from '../serialize.js';
import { getActiveSubscription } from '../services.js';

export const paymentsRouter = Router();
const pid = idParam('id');

const json = express.json({ limit: '100kb' });
paymentsRouter.use((req, res, next) =>
  req.path.startsWith('/payments/webhook/') ? next() : json(req, res, next)
);

paymentsRouter.use('/payments', async (req, res, next) => {
  await loadReceivers();
  next();
});

const withPlan = async (p) =>
  paymentOut(p, await db('subscription_plans').where({ id: p.plan_id }).first());

const MANUAL_CHANNELS = {
  mvola: { label: 'MVola' },
  orange_money: { label: 'Orange Money' },
  airtel_money: { label: 'Airtel Money' },
};

const manualProviders = () =>
  Object.entries(MANUAL_CHANNELS)
    .filter(([key]) => Boolean(config.manualPaymentReceivers[key]))
    .map(([key, value]) => ({
      name: `manual_${key}`,
      channel: key,
      label: `${value.label} — Paiement manuel`,
      is_demo: false,
      mode: 'manual',
    }));

paymentsRouter.get('/payments/providers', (req, res) => {
  const automatic = availableProviders().map((p) => ({
    name: p.name,
    label: p.label,
    is_demo: p.isDemo,
    mode: 'automatic',
  }));

  res.json([...automatic, ...manualProviders()]);
});

// Paiement automatique existant : conservé.
paymentsRouter.post(
  '/payments/checkout',
  auth,
  limiter(3600000, 15),
  validate(checkoutIn),
  async (req, res) => {
    const plan = await db('subscription_plans').where({ id: req.body.plan_id }).first();
    if (!plan || !plan.is_active) throw new HttpError(404, 'Offre introuvable.');

    const provider = PROVIDERS[req.body.provider];
    if (!provider || !provider.isAvailable()) {
      throw new HttpError(400, 'Moyen de paiement indisponible.');
    }

    const now = new Date();
    const id = await insertReturningId(db('payments'), {
      user_id: req.user.id,
      plan_id: plan.id,
      amount: plan.price,
      currency: plan.currency,
      provider: provider.name,
      status: 'pending',
      is_demo: provider.isDemo,
      created_at: now,
      updated_at: now,
    });

    let session;
    try {
      session = await provider.createPayment({ id });
    } catch (e) {
      await db('payments').where({ id }).del();
      throw e;
    }

    await db('payments').where({ id }).update({ provider_ref: session.providerRef });
    const payment = await db('payments').where({ id }).first();

    res.status(201).json({
      payment: await withPlan(payment),
      instructions: session.instructions ?? '',
      checkout_url: session.checkoutUrl ?? null,
      is_demo: provider.isDemo,
    });
  }
);

// Création d'un paiement manuel.
paymentsRouter.post(
  '/payments/manual-checkout',
  auth,
  limiter(3600000, 10),
  async (req, res) => {
    const planId = Number(req.body?.plan_id);
    const channel = String(req.body?.channel || '');

    if (!Number.isInteger(planId) || planId < 1) {
      throw new HttpError(400, 'Offre invalide.');
    }

    if (!Object.hasOwn(MANUAL_CHANNELS, channel)) {
      throw new HttpError(400, 'Canal de paiement invalide.');
    }

    const receiver = config.manualPaymentReceivers[channel];
    if (!receiver) {
      throw new HttpError(503, 'Ce moyen de paiement manuel n’est pas encore configuré.');
    }

    const plan = await db('subscription_plans').where({ id: planId }).first();
    if (!plan || !plan.is_active) throw new HttpError(404, 'Offre introuvable.');

    const now = new Date();
    const provider = `manual_${channel}`;

    const id = await insertReturningId(db('payments'), {
      user_id: req.user.id,
      plan_id: plan.id,
      amount: plan.price,
      currency: plan.currency,
      provider,
      status: 'pending',
      is_demo: false,
      created_at: now,
      updated_at: now,
    });

    const providerRef = `MAN-${id}-${randomUUID()}`;
    await db('payments').where({ id }).update({ provider_ref: providerRef });

    const payment = await db('payments').where({ id }).first();

    res.status(201).json({
      payment: await withPlan(payment),
      mode: 'manual',
      channel,
      receiver_number: receiver,
      instructions: `Effectuez un transfert de ${money(plan.price)} ${plan.currency} vers le numéro ${receiver} via ${MANUAL_CHANNELS[channel].label}. Conservez la référence de transaction et envoyez votre justificatif pour vérification.`,
    });
  }
);

const ownPayment = async (req) => {
  const p = await db('payments')
    .where({ id: pid(req), user_id: req.user.id })
    .first();

  if (!p) throw new HttpError(404, 'Paiement introuvable.');
  return p;
};

// Upload privé : les justificatifs ne sont jamais servis par /media.
const proofUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: config.maxUploadMb * 1024 * 1024,
    files: 1,
  },
  fileFilter: (req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.mimetype)) {
      return cb(new HttpError(400, 'Format accepté : JPEG, PNG ou WEBP.'));
    }
    cb(null, true);
  },
});

paymentsRouter.post(
  '/payments/:id/submit-proof',
  auth,
  limiter(3600000, 10),
  proofUpload.single('proof'),
  async (req, res) => {
    const payment = await ownPayment(req);

    if (!payment.provider.startsWith('manual_')) {
      throw new HttpError(400, 'Ce paiement ne nécessite pas de justificatif manuel.');
    }

    if (payment.status !== 'pending') {
      throw new HttpError(409, 'Ce paiement ne peut plus recevoir de justificatif.');
    }

    const reference = String(req.body?.transaction_reference || '').trim();

    if (reference.length < 3 || reference.length > 120) {
      throw new HttpError(400, 'La référence de transaction doit contenir entre 3 et 120 caractères.');
    }

    if (!req.file) {
      throw new HttpError(400, 'Veuillez joindre le justificatif de paiement.');
    }

    let image;
    try {
      const metadata = await sharp(req.file.buffer).metadata();

      if (!['jpeg', 'png', 'webp'].includes(metadata.format)) {
        throw new Error('Format image invalide.');
      }

      image = await sharp(req.file.buffer)
        .rotate()
        .resize({
          width: 2400,
          height: 2400,
          fit: 'inside',
          withoutEnlargement: true,
        })
        .webp({ quality: 82 })
        .toBuffer();
    } catch {
      throw new HttpError(400, 'Le fichier envoyé est une image invalide.');
    }

    await fs.mkdir(config.paymentProofDir, { recursive: true });

    const filename = `${randomUUID()}.webp`;
    const filepath = path.join(config.paymentProofDir, filename);

    await fs.writeFile(filepath, image, { flag: 'wx', mode: 0o600 });

    try {
      const submission = await db.transaction(async (trx) => {
        const lockedPayment = await trx('payments')
          .where({ id: payment.id, user_id: req.user.id })
          .forUpdate()
          .first();

        if (!lockedPayment || lockedPayment.status !== 'pending') {
          throw new HttpError(409, 'Ce paiement ne peut plus recevoir de justificatif.');
        }

        const existing = await trx('manual_payment_submissions')
          .where({ payment_id: payment.id })
          .whereIn('status', ['pending', 'approved'])
          .first();

        if (existing) {
          throw new HttpError(409, 'Un justificatif est déjà en attente ou accepté pour ce paiement.');
        }

        const duplicate = await trx('manual_payment_submissions as s')
          .join('payments as p', 'p.id', 's.payment_id')
          .where('s.transaction_reference', reference)
          .andWhere('p.provider', payment.provider)
          .first('s.id');

        if (duplicate) {
          throw new HttpError(409, 'Cette référence de transaction a déjà été utilisée.');
        }

        const now = new Date();
        const id = await insertReturningId(
          trx('manual_payment_submissions'),
          {
            payment_id: payment.id,
            transaction_reference: reference,
            proof_filename: filename,
            status: 'pending',
            created_at: now,
            updated_at: now,
          }
        );

        return {
          id,
          payment_id: payment.id,
          transaction_reference: reference,
          status: 'pending',
          created_at: now,
        };
      });

      res.status(201).json({
        detail: 'Justificatif envoyé. Votre paiement est en attente de vérification.',
        submission,
      });
    } catch (e) {
      await fs.unlink(filepath).catch(() => {});
      throw e;
    }
  }
);

// Simulation réservée aux paiements de démonstration.
paymentsRouter.post('/payments/:id/demo-confirm', auth, async (req, res) => {
  if (config.isProduction || !config.demoPaymentsEnabled) {
    throw new HttpError(404, 'Introuvable.');
  }

  const p = await ownPayment(req);

  if (!p.is_demo) {
    throw new HttpError(400, 'Seuls les paiements de démonstration peuvent être simulés.');
  }

  await processEvent(
    PROVIDERS.demo,
    {
      eventId: `demo-${p.id}-confirmed`,
      providerRef: p.provider_ref,
      status: 'confirmed',
      amount: Number(p.amount),
      currency: p.currency,
    },
    JSON.stringify({ simulated: true, payment: p.id })
  );

  res.json(await withPlan(await db('payments').where({ id: p.id }).first()));
});

// Webhook : corps brut nécessaire pour vérifier la signature HMAC.
paymentsRouter.post(
  '/payments/webhook/:provider',
  express.raw({ type: '*/*', limit: '256kb' }),
  async (req, res) => {
    const provider = PROVIDERS[req.params.provider];

    if (!provider || provider.isDemo || !provider.isAvailable()) {
      throw new HttpError(404, 'Introuvable.');
    }

    const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.from('');

    if (!provider.verifyWebhook(raw, req.headers['x-signature'])) {
      throw new HttpError(401, 'Signature invalide.');
    }

    let event;
    try {
      event = provider.parseEvent(JSON.parse(raw.toString('utf8')));
    } catch (e) {
      throw new HttpError(400, e.message || 'Corps JSON invalide');
    }

    res.json({
      result: await processEvent(provider, event, raw.toString('utf8')),
    });
  }
);

paymentsRouter.get('/payments', auth, async (req, res) => {
  const rows = await db('payments')
    .where({ user_id: req.user.id })
    .orderBy('id', 'desc')
    .limit(200);

  const plans = rows.length
    ? await db('subscription_plans').whereIn('id', [...new Set(rows.map((r) => r.plan_id))])
    : [];

  const submissions = rows.length
    ? await db('manual_payment_submissions')
        .whereIn('payment_id', rows.map((r) => r.id))
        .orderBy('id', 'desc')
    : [];

  res.json(
    rows.map((p) => ({
      ...paymentOut(p, plans.find((x) => x.id === p.plan_id)),
      manual_submission:
        submissions.find((s) => s.payment_id === p.id)
          ? {
              id: submissions.find((s) => s.payment_id === p.id).id,
              status: submissions.find((s) => s.payment_id === p.id).status,
              transaction_reference: submissions.find((s) => s.payment_id === p.id).transaction_reference,
              rejection_reason: submissions.find((s) => s.payment_id === p.id).rejection_reason,
              created_at: iso(submissions.find((s) => s.payment_id === p.id).created_at),
            }
          : null,
    }))
  );
});

paymentsRouter.get('/payments/:id', auth, async (req, res) => {
  const p = await ownPayment(req);
  const submission = await db('manual_payment_submissions')
    .where({ payment_id: p.id })
    .orderBy('id', 'desc')
    .first();

  res.json({
    ...(await withPlan(p)),
    manual_submission: submission
      ? {
          id: submission.id,
          status: submission.status,
          transaction_reference: submission.transaction_reference,
          rejection_reason: submission.rejection_reason,
          created_at: iso(submission.created_at),
        }
      : null,
  });
});

paymentsRouter.get('/payments/:id/receipt', auth, async (req, res) => {
  const p = await ownPayment(req);

  if (!['confirmed', 'refunded'].includes(p.status)) {
    throw new HttpError(409, "Aucun reçu : le paiement n'est pas confirmé.");
  }

  const plan = await db('subscription_plans').where({ id: p.plan_id }).first();

  res.json({
    receipt_number: p.receipt_number,
    date: iso(p.confirmed_at),
    customer: req.user.name,
    email: req.user.email,
    plan: plan.name,
    amount: money(p.amount),
    currency: p.currency,
    provider: p.provider,
    status: p.status,
    is_demo: !!p.is_demo,
    notice: p.is_demo ? 'REÇU DE DÉMONSTRATION — aucune valeur comptable.' : null,
  });
});

paymentsRouter.get('/subscriptions/me', auth, async (req, res) => {
  const cur = await getActiveSubscription(req.user.id);
  const hist = await db('subscriptions')
    .where({ user_id: req.user.id })
    .orderBy('id', 'desc')
    .limit(20);
  const plans = await db('subscription_plans');

  res.json({
    current: cur ? subscriptionOut(cur, cur.plan) : null,
    history: hist.map((s) =>
      subscriptionOut(s, plans.find((p) => p.id === s.plan_id))
    ),
  });
});
