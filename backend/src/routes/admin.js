import { loadReceivers, RECEIVERS_KEY } from '../receivers.js';
// Espace administrateur. Chaque route exige le rôle admin ; les actions sensibles sont journalisées.
import { Router } from 'express';
import { db } from '../db.js';
import { HttpError } from '../errors.js';
import { hydrateProducts, insertReturningId, paginate, whereContains } from '../helpers.js';
import { admin, auth, idParam, validate } from '../middleware.js';
import { z } from 'zod';
import { categoryIn, moderationIn, pageQuery, paymentStatusIn, planIn, planUpdate, policyIn, reportHandleIn } from '../schemas.js';
import { categoryOut, iso, money, paymentOut, planOut, userOut } from '../serialize.js';
import { audit, EXPIRED_POLICY_KEY, getActiveSubscription, getSetting, notify, setSetting, slugify } from '../services.js';
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import { activateSubscription } from '../services.js';

export const adminRouter = Router();
adminRouter.use(auth, admin);
const pid = idParam('id');
const count = async (qb) => Number((await qb.count({ n: '*' }).first()).n);

adminRouter.get('/stats', async (req, res) => {
  const now = new Date();
  const activeSubs = () => db('subscriptions').where({ status: 'active' }).where('expires_at', '>', now);
  const rev = await db('payments').where({ status: 'confirmed' }).groupBy('currency', 'is_demo').select('currency', 'is_demo').sum({ total: 'amount' });
  res.json({
    users: await count(db('users')),
    active_sellers: Number((await activeSubs().countDistinct({ n: 'user_id' }).first()).n),
    active_subscriptions: await count(activeSubs()),
    products: await count(db('products')), active_products: await count(db('products').where({ status: 'active' })),
    open_reports: await count(db('reports').where({ status: 'open' })), pending_payments: await count(db('payments').where({ status: 'pending' })),
    revenue: rev.map((r) => ({ currency: r.currency, is_demo: !!r.is_demo, total: money(r.total) })),
  });
});

// ---------- Utilisateurs ----------
const search = pageQuery.extend({ q: z.string().max(100).optional(), status: z.string().max(20).optional(), seller_id: z.coerce.number().int().optional(), provider: z.string().max(30).optional() });

adminRouter.get('/users', validate(search, 'query'), async (req, res) => {
  const { q, page, page_size } = req.validQuery;
  const qb = db('users').orderBy('id', 'desc');
  if (q) qb.where((w) => { whereContains(w, 'email', q); w.orWhereRaw("lower(name) like ? escape '\\'", [`%${q.toLowerCase().replace(/[\\%_]/g, '\\$&')}%`]); });
  res.json(await paginate(qb, page, page_size, (rows) => rows.map(userOut)));
});

adminRouter.get('/users/:id', async (req, res) => {
  const u = await db('users').where({ id: pid(req) }).first();
  if (!u) throw new HttpError(404, 'Utilisateur introuvable.');
  const sub = await getActiveSubscription(u.id);
  const subs = await db('subscriptions').join('subscription_plans as p', 'p.id', 'subscriptions.plan_id').where('user_id', u.id).orderBy('subscriptions.id', 'desc')
    .select('subscriptions.id', 'p.name as plan', 'subscriptions.status', 'subscriptions.starts_at', 'subscriptions.expires_at');
  res.json({ user: userOut(u), active_subscription: sub ? sub.plan.name : null, listings: await count(db('products').where({ seller_id: u.id })),
    subscriptions: subs.map((s) => ({ ...s, starts_at: iso(s.starts_at), expires_at: iso(s.expires_at) })) });
});

adminRouter.post('/users/:id/suspend', async (req, res) => {
  const u = await db('users').where({ id: pid(req) }).first();
  if (!u) throw new HttpError(404, 'Utilisateur introuvable.');
  if (u.id === req.user.id || u.role === 'admin') throw new HttpError(400, 'Impossible de suspendre un administrateur.');
  await db('users').where({ id: u.id }).update({ is_active: false, token_version: u.token_version + 1 });
  await audit(db, req.user.id, 'user.suspend', 'user', u.id);
  res.json({ detail: 'Compte suspendu.' });
});
adminRouter.post('/users/:id/reactivate', async (req, res) => {
  const n = await db('users').where({ id: pid(req) }).update({ is_active: true });
  if (!n) throw new HttpError(404, 'Utilisateur introuvable.');
  await audit(db, req.user.id, 'user.reactivate', 'user', pid(req));
  res.json({ detail: 'Compte réactivé.' });
});
adminRouter.get('/users/:id/products', validate(pageQuery, 'query'), async (req, res) => {
  const { page, page_size } = req.validQuery;
  res.json(await paginate(db('products').where({ seller_id: pid(req) }).orderBy('id', 'desc'), page, page_size, (rows) => hydrateProducts(rows)));
});

// ---------- Offres ----------
const planRow = (d) => ({ ...d, ...(d.features ? { features: JSON.stringify(d.features) } : {}) });
adminRouter.get('/plans', async (req, res) => res.json((await db('subscription_plans').orderBy('sort_order')).map(planOut)));
adminRouter.post('/plans', validate(planIn), async (req, res) => {
  if (await db('subscription_plans').where({ code: req.body.code }).first()) throw new HttpError(409, "Ce code d'offre existe déjà.");
  const now = new Date();
  const id = await insertReturningId(db('subscription_plans'), { ...planRow(req.body), created_at: now, updated_at: now });
  await audit(db, req.user.id, 'plan.create', 'plan', id, { code: req.body.code });
  res.status(201).json(planOut(await db('subscription_plans').where({ id }).first()));
});
adminRouter.patch('/plans/:id', validate(planUpdate), async (req, res) => {
  const plan = await db('subscription_plans').where({ id: pid(req) }).first();
  if (!plan) throw new HttpError(404, 'Offre introuvable.');
  const before = Object.fromEntries(Object.keys(req.body).map((k) => [k, String(plan[k])]));
  await db('subscription_plans').where({ id: plan.id }).update({ ...planRow(req.body), updated_at: new Date() });
  await audit(db, req.user.id, 'plan.update', 'plan', plan.id, { before, after: Object.fromEntries(Object.entries(req.body).map(([k, v]) => [k, String(v)])) });
  res.json(planOut(await db('subscription_plans').where({ id: plan.id }).first()));
});

// ---------- Catégories ----------
adminRouter.get('/categories', async (req, res) => res.json((await db('categories').orderBy([{ column: 'sort_order' }, { column: 'name' }])).map(categoryOut)));
adminRouter.post('/categories', validate(categoryIn), async (req, res) => {
  const slug = slugify(req.body.name);
  if (await db('categories').where({ name: req.body.name }).orWhere({ slug }).first()) throw new HttpError(409, 'Cette catégorie existe déjà.');
  const now = new Date();
  const id = await insertReturningId(db('categories'), { ...req.body, icon: req.body.icon ?? null, slug, created_at: now, updated_at: now });
  await audit(db, req.user.id, 'category.create', 'category', id, { name: req.body.name });
  res.status(201).json(categoryOut(await db('categories').where({ id }).first()));
});
adminRouter.put('/categories/:id', validate(categoryIn), async (req, res) => {
  const id = pid(req);
  if (!(await db('categories').where({ id }).first())) throw new HttpError(404, 'Catégorie introuvable.');
  if (await db('categories').where({ name: req.body.name }).whereNot({ id }).first()) throw new HttpError(409, 'Ce nom est déjà utilisé.');
  await db('categories').where({ id }).update({ ...req.body, icon: req.body.icon ?? null, updated_at: new Date() });
  await audit(db, req.user.id, 'category.update', 'category', id, req.body);
  res.json(categoryOut(await db('categories').where({ id }).first()));
});

adminRouter.delete('/categories/:id', async (req, res) => {
  const id = pid(req);
  const category = await db('categories').where({ id }).first();
  if (!category) throw new HttpError(404, 'Catégorie introuvable.');

  const used = await db('products').where({ category_id: id }).first();
  if (used) throw new HttpError(409, 'Impossible de supprimer cette catégorie : des annonces l’utilisent encore. Désactivez-la plutôt.');

  await db('categories').where({ id }).del();
  await audit(db, req.user.id, 'category.delete', 'category', id, { name: category.name });
  res.json({ detail: 'Catégorie supprimée avec succès.' });
});


// ---------- Annonces & signalements ----------
adminRouter.get('/products', validate(search, 'query'), async (req, res) => {
  const { q, status, seller_id, page, page_size } = req.validQuery;
  const qb = db('products').orderBy('id', 'desc');
  if (q) whereContains(qb, 'title', q);
  if (status) qb.where({ status });
  if (seller_id) qb.where({ seller_id });
  res.json(await paginate(qb, page, page_size, (rows) => hydrateProducts(rows)));
});

adminRouter.post('/products/:id/moderate', validate(moderationIn), async (req, res) => {
  const p = await db('products').where({ id: pid(req) }).first();
  if (!p) throw new HttpError(404, 'Annonce introuvable.');
  let status;
  if (req.body.action === 'disable') { status = 'moderated'; await notify(db, p.seller_id, 'Annonce désactivée', `« ${p.title} » : ${req.body.reason}`); }
  else status = (await getActiveSubscription(p.seller_id)) ? 'active' : 'suspended';
  await db('products').where({ id: p.id }).update({ status, updated_at: new Date() });
  await audit(db, req.user.id, `product.${req.body.action}`, 'product', p.id, { reason: req.body.reason });
  res.json({ detail: 'Annonce mise à jour.', status });
});

adminRouter.get('/reports', validate(pageQuery.extend({ status: z.enum(['open', 'resolved', 'dismissed', 'all']).default('open') }), 'query'), async (req, res) => {
  const { status, page, page_size } = req.validQuery;
  const qb = db('reports as r').join('products as p', 'p.id', 'r.product_id').select('r.id', 'r.reason', 'r.details', 'r.status', 'r.created_at', 'r.product_id', 'p.title as product_title', 'p.status as product_status').orderBy('r.id', 'desc');
  if (status !== 'all') qb.where('r.status', status);
  res.json(await paginate(qb, page, page_size, (rows) => rows.map((r) => ({ ...r, created_at: iso(r.created_at) }))));
});
adminRouter.post('/reports/:id/handle', validate(reportHandleIn), async (req, res) => {
  const r = await db('reports').where({ id: pid(req) }).first();
  if (!r) throw new HttpError(404, 'Signalement introuvable.');
  await db('reports').where({ id: r.id }).update({ status: req.body.status, handled_by: req.user.id, updated_at: new Date() });
  if (req.body.disable_product) {
    const p = await db('products').where({ id: r.product_id }).first();
    await db('products').where({ id: p.id }).update({ status: 'moderated' });
    await notify(db, p.seller_id, 'Annonce désactivée', `« ${p.title} » a été signalée puis modérée.`);
  }
  await audit(db, req.user.id, 'report.handle', 'report', r.id, { status: req.body.status, disabled: req.body.disable_product });
  res.json({ detail: 'Signalement traité.' });
});


// Paiements manuels : liste des justificatifs à vérifier
adminRouter.get('/payment-submissions', async (req, res) => {
  const status = ['pending', 'approved', 'rejected'].includes(req.query.status)
    ? req.query.status
    : null;

  let query = db('manual_payment_submissions as s')
    .join('payments as p', 'p.id', 's.payment_id')
    .join('users as u', 'u.id', 'p.user_id')
    .join('subscription_plans as sp', 'sp.id', 'p.plan_id')
    .select(
      's.id as submission_id',
      's.payment_id',
      's.transaction_reference',
      's.proof_filename',
      's.status as submission_status',
      's.rejection_reason',
      's.created_at as submitted_at',
      'p.user_id',
      'p.amount',
      'p.currency',
      'p.provider',
      'p.status as payment_status',
      'p.plan_id',
      'u.name as user_name',
      'u.email as user_email',
      'sp.name as plan_name'
    )
    .orderBy('s.id', 'desc');

  if (status) query = query.where('s.status', status);

  const submissions = await query.limit(100);

  res.json({
    items: submissions.map((item) => ({
      ...item,
      amount: money(item.amount),
      submitted_at: iso(item.submitted_at),
    })),
  });
});

// Afficher le justificatif privé
adminRouter.get('/payment-submissions/:id/proof', async (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id < 1) {
    throw new HttpError(400, 'Identifiant invalide.');
  }

  const submission = await db('manual_payment_submissions')
    .where({ id })
    .first();

  if (!submission) {
    throw new HttpError(404, 'Justificatif introuvable.');
  }

  const filename = path.basename(submission.proof_filename);

  if (filename !== submission.proof_filename) {
    throw new HttpError(404, 'Justificatif introuvable.');
  }

  const filepath = path.resolve(config.paymentProofDir, filename);

  try {
    await fs.access(filepath);
  } catch {
    throw new HttpError(404, 'Fichier justificatif introuvable.');
  }

  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.type('image/webp');
  res.sendFile(filepath);
});

// Approuver un paiement manuel
adminRouter.post('/payment-submissions/:id/approve', async (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id < 1) {
    throw new HttpError(400, 'Identifiant invalide.');
  }

  await db.transaction(async (trx) => {
    const submission = await trx('manual_payment_submissions')
      .where({ id })
      .forUpdate()
      .first();

    if (!submission || submission.status !== 'pending') {
      throw new HttpError(409, 'Ce justificatif ne peut plus être traité.');
    }

    const payment = await trx('payments')
      .where({ id: submission.payment_id })
      .forUpdate()
      .first();

    if (
      !payment ||
      payment.status !== 'pending' ||
      !payment.provider?.startsWith('manual_')
    ) {
      throw new HttpError(409, 'Ce paiement ne peut pas être confirmé.');
    }

    const now = new Date();
    const receiptNumber = `REC-${now.getFullYear()}-${String(payment.id).padStart(6, '0')}`;

    await trx('manual_payment_submissions')
      .where({ id })
      .update({
        status: 'approved',
        reviewed_by: req.user.id,
        reviewed_at: now,
        updated_at: now,
      });

    await trx('payments')
      .where({ id: payment.id })
      .update({
        status: 'confirmed',
        confirmed_at: now,
        receipt_number: receiptNumber,
        updated_at: now,
      });

    await activateSubscription(trx, {
      ...payment,
      status: 'confirmed',
      confirmed_at: now,
      receipt_number: receiptNumber,
    });

    await audit(
      trx,
      req.user.id,
      'payment.manual_approved',
      'payment',
      payment.id,
      {
        submission_id: submission.id,
        transaction_reference: submission.transaction_reference,
        provider: payment.provider,
      }
    );

    await notify(
      trx,
      payment.user_id,
      'Paiement confirmé',
      'Votre paiement a été vérifié et votre abonnement est activé.'
    );
  });

  res.json({ message: 'Paiement approuvé et abonnement activé.' });
});

// Refuser un justificatif
adminRouter.post('/payment-submissions/:id/reject', async (req, res) => {
  const id = Number(req.params.id);
  const reason = String(req.body?.reason || '').trim();

  if (!Number.isInteger(id) || id < 1) {
    throw new HttpError(400, 'Identifiant invalide.');
  }

  if (reason.length < 5 || reason.length > 500) {
    throw new HttpError(400, 'Le motif doit contenir entre 5 et 500 caractères.');
  }

  await db.transaction(async (trx) => {
    const submission = await trx('manual_payment_submissions')
      .where({ id })
      .forUpdate()
      .first();

    if (!submission || submission.status !== 'pending') {
      throw new HttpError(409, 'Ce justificatif ne peut plus être traité.');
    }

    const payment = await trx('payments')
      .where({ id: submission.payment_id })
      .forUpdate()
      .first();

    if (!payment || payment.status !== 'pending') {
      throw new HttpError(409, 'Ce paiement ne peut pas être traité.');
    }

    const now = new Date();

    await trx('manual_payment_submissions')
      .where({ id })
      .update({
        status: 'rejected',
        reviewed_by: req.user.id,
        reviewed_at: now,
        rejection_reason: reason,
        updated_at: now,
      });

    await audit(
      trx,
      req.user.id,
      'payment.manual_rejected',
      'payment',
      payment.id,
      {
        submission_id: submission.id,
        transaction_reference: submission.transaction_reference,
        reason,
      }
    );

    await notify(
      trx,
      payment.user_id,
      'Justificatif refusé',
      `Votre justificatif a été refusé. Motif : ${reason}`
    );
  });

  res.json({
    message: 'Justificatif refusé. Le vendeur pourra soumettre un nouveau justificatif.',
  });
});

// ---------- Paiements / abonnements ----------
adminRouter.get('/payments', validate(search, 'query'), async (req, res) => {
  const { q, status, provider, page, page_size } = req.validQuery;
  const qb = db('payments').join('users', 'users.id', 'payments.user_id').select('payments.*').orderBy('payments.id', 'desc');
  if (q) qb.where((w) => { whereContains(w, 'users.email', q); w.orWhereRaw("lower(payments.provider_ref) like ? escape '\\'", [`%${q.toLowerCase().replace(/[\\%_]/g, '\\$&')}%`]);
    w.orWhereRaw("lower(payments.receipt_number) like ? escape '\\'", [`%${q.toLowerCase().replace(/[\\%_]/g, '\\$&')}%`]); if (/^\d+$/.test(q)) w.orWhere('payments.id', Number(q)); });
  if (status) qb.where('payments.status', status);
  if (provider) qb.where('payments.provider', provider);
  res.json(await paginate(qb, page, page_size, (rows) => rows.map((p) => ({ ...paymentOut(p), user_id: p.user_id, provider_ref: p.provider_ref }))));
});
adminRouter.get('/payments/:id', async (req, res) => {
  const p = await db('payments').where({ id: pid(req) }).first();
  if (!p) throw new HttpError(404, 'Paiement introuvable.');
  const events = await db('payment_events').where({ payment_id: p.id }).orderBy('id');
  res.json({ payment: paymentOut(p), provider_ref: p.provider_ref, events: events.map((e) => ({ id: e.id, event_id: e.event_id, status: e.status, note: e.note, created_at: iso(e.created_at) })) });
});
// Seules deux transitions manuelles existent (annuler un paiement en attente, marquer un remboursement), toujours avec motif et audit.
// L'administrateur ne peut JAMAIS confirmer un paiement à la main.
adminRouter.post('/payments/:id/status', validate(paymentStatusIn), async (req, res) => {
  const p = await db('payments').where({ id: pid(req) }).first();
  if (!p) throw new HttpError(404, 'Paiement introuvable.');
  const allowed = { cancelled: 'pending', refunded: 'confirmed' };
  if (p.status !== allowed[req.body.status]) throw new HttpError(409, `Transition impossible depuis le statut « ${p.status} ».`);
  await db.transaction(async (trx) => {
    await trx('payments').where({ id: p.id }).update({ status: req.body.status, updated_at: new Date() });
    if (req.body.status === 'refunded' && p.subscription_id) await trx('subscriptions').where({ id: p.subscription_id, status: 'active' }).update({ status: 'cancelled' });
    await audit(trx, req.user.id, 'payment.manual_status', 'payment', p.id, { before: p.status, after: req.body.status, reason: req.body.reason });
  });
  res.json({ detail: 'Statut mis à jour et journalisé.' });
});
adminRouter.get('/subscriptions', validate(search, 'query'), async (req, res) => {
  const { status, page, page_size } = req.validQuery;
  const qb = db('subscriptions as s').join('subscription_plans as p', 'p.id', 's.plan_id').select('s.id', 's.user_id', 'p.name as plan', 's.status', 's.starts_at', 's.expires_at').orderBy('s.id', 'desc');
  if (status) qb.where('s.status', status);
  res.json(await paginate(qb, page, page_size, (rows) => rows.map((r) => ({ ...r, starts_at: iso(r.starts_at), expires_at: iso(r.expires_at) }))));
});

// ---------- Journal & politique ----------
adminRouter.get('/audit-logs', validate(pageQuery.extend({ action: z.string().max(60).optional() }), 'query'), async (req, res) => {
  const { action, page } = req.validQuery;
  const qb = db('audit_logs').orderBy('id', 'desc');
  if (action) whereContains(qb, 'action', action);
  res.json(await paginate(qb, page, 50, (rows) => rows.map((a) => ({ id: a.id, actor_id: a.actor_id, action: a.action, entity: a.entity, entity_id: a.entity_id,
    details: JSON.parse(a.details || '{}'), created_at: iso(a.created_at) }))));
});
adminRouter.get('/settings', async (req, res) => res.json({ expired_listings_policy: await getSetting(db, EXPIRED_POLICY_KEY, 'suspend') }));
adminRouter.put('/settings', validate(policyIn), async (req, res) => {
  await setSetting(db, EXPIRED_POLICY_KEY, req.body.expired_listings_policy);
  await audit(db, req.user.id, 'settings.update', 'setting', EXPIRED_POLICY_KEY, { value: req.body.expired_listings_policy });
  res.json(req.body);
});

const phone = z.preprocess(
  (v) => String(v ?? '').replace(/\s/g, ''),
  z.string().regex(/^$|^(\+261|0)3\d{8}$/, 'Numéro invalide.')
);
const receiversIn = z.object({ mvola: phone, orange_money: phone, airtel_money: phone });
adminRouter.get('/payment-receivers', async (req, res) => res.json(await loadReceivers()));
adminRouter.put('/payment-receivers', validate(receiversIn), async (req, res) => {
  await setSetting(db, RECEIVERS_KEY, JSON.stringify(req.body));
  await audit(db, req.user.id, 'settings.update', 'setting', RECEIVERS_KEY, req.body);
  res.json(await loadReceivers());
});

