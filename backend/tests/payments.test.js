import { describe, expect, it } from 'vitest';
import { adminHeaders, api, PRODUCT, planId, register, subscribe, useDatabase } from './helpers.js';
import { db } from '../src/db.js';
import { hmacHex } from '../src/security.js';

useDatabase();

const webhook = (ref, eventId, { status = 'confirmed', sign = true, amount } = {}) => {
  const body = { event_id: eventId, reference: ref, status, ...(amount ? { amount, currency: 'MGA' } : {}) };
  const raw = JSON.stringify(body);
  return api().post('/api/payments/webhook/mvola').set('content-type', 'application/json').set('x-signature', sign ? hmacHex('whsec_test', raw) : '00').send(raw);
};
async function mvolaPayment() {
  const u = await db('users').where({ email: 'alice@example.com' }).first();
  const now = new Date();
  await db('payments').insert({ user_id: u.id, plan_id: await planId(), amount: 10000, currency: 'MGA', provider: 'mvola', provider_ref: 'MV-1', status: 'pending', created_at: now, updated_at: now });
}
const current = async (h) => (await api().get('/api/subscriptions/me').set(h)).body;

describe('offres et abonnements', () => {
  it('les offres sont publiques', async () => {
    const r = await api().get('/api/plans');
    expect(r.status).toBe(200);
    expect(r.body.map((p) => p.code).sort()).toEqual(['business', 'pro', 'starter']);
  });

  it('refuse la publication sans abonnement', async () => {
    const { h } = await register();
    const r = await api().post('/api/seller/products').set(h).send(PRODUCT);
    expect(r.status).toBe(403);
    expect(r.body.detail.code).toBe('subscription_required');
  });

  it("un paiement en attente n'active rien", async () => {
    const { h } = await register();
    const pay = (await api().post('/api/payments/checkout').set(h).send({ plan_id: await planId(), provider: 'demo' })).body;
    expect(pay.is_demo).toBe(true);
    expect(pay.payment.status).toBe('pending');
    expect((await current(h)).current).toBeNull();
    expect((await api().post('/api/seller/products').set(h).send(PRODUCT)).status).toBe(403);
  });

  it("la confirmation de démonstration active l'abonnement et le reçu est marqué démo", async () => {
    const { h } = await register();
    const pid = await subscribe(h);
    expect((await current(h)).current.plan.code).toBe('starter');
    expect((await api().post('/api/seller/products').set(h).send(PRODUCT)).status).toBe(201);
    const receipt = (await api().get(`/api/payments/${pid}/receipt`).set(h)).body;
    expect(receipt.is_demo).toBe(true);
    expect(receipt.notice).toContain('DÉMONSTRATION');
  });

  it('le montant vient du serveur, jamais du client', async () => {
    const { h } = await register();
    const r = await api().post('/api/payments/checkout').set(h).send({ plan_id: await planId(), provider: 'demo', amount: '1' });
    expect(Number(r.body.payment.amount)).toBe(10000);
  });

  it('refuse un prestataire non configuré et ne simule jamais un prestataire réel', async () => {
    const { h } = await register();
    expect((await api().post('/api/payments/checkout').set(h).send({ plan_id: await planId(), provider: 'orange_money' })).status).toBe(400);
    expect((await api().post('/api/payments/checkout').set(h).send({ plan_id: await planId(), provider: 'mvola' })).status).toBe(503);
  });

  it('Voaray reste indisponible tant que son intégration officielle n’est pas implémentée', async () => {
    const { h } = await register();
    const providers = await api().get('/api/payments/providers');
    expect(providers.status).toBe(200);
    expect(providers.body.some((p) => p.name === 'voaray')).toBe(false);

    const checkout = await api().post('/api/payments/checkout').set(h).send({
      plan_id: await planId(),
      provider: 'voaray',
    });
    expect(checkout.status).toBe(400);
  });

  it('webhook : signature invalide rejetée', async () => {
    const { h } = await register();
    await mvolaPayment();
    expect((await webhook('MV-1', 'e1', { sign: false })).status).toBe(401);
    expect((await current(h)).current).toBeNull();
  });

  it('webhook : un événement ne confirme qu\'une seule fois', async () => {
    const { h } = await register();
    await mvolaPayment();
    expect((await webhook('MV-1', 'e1')).body.result).toBe('applied');
    expect((await webhook('MV-1', 'e1')).body.result).toBe('duplicate');
    expect((await webhook('MV-1', 'e2')).body.result).toBe('ignored');
    expect((await current(h)).history).toHaveLength(1);
  });

  it('webhook : montant incohérent ignoré', async () => {
    const { h } = await register();
    await mvolaPayment();
    expect((await webhook('MV-1', 'e1', { amount: '1' })).body.result).toBe('amount_mismatch');
    expect((await current(h)).current).toBeNull();
  });

  it('webhooks concurrents : un seul traitement', async () => {
    const { h } = await register();
    await mvolaPayment();
    const results = await Promise.all([webhook('MV-1', 'same'), webhook('MV-1', 'same'), webhook('MV-1', 'same')]);
    expect(results.map((r) => r.body.result).filter((x) => x === 'applied')).toHaveLength(1);
    expect((await current(h)).history).toHaveLength(1);
  });

  it("un autre utilisateur ne peut pas confirmer ma commande démo", async () => {
    const { h } = await register();
    const { h: h2 } = await register('bob@example.com', 'Bob');
    const pay = (await api().post('/api/payments/checkout').set(h).send({ plan_id: await planId(), provider: 'demo' })).body.payment;
    expect((await api().post(`/api/payments/${pay.id}/demo-confirm`).set(h2)).status).toBe(404);
  });

  it('le renouvellement du même plan prolonge la durée', async () => {
    const { h } = await register();
    await subscribe(h);
    const first = (await current(h)).current.expires_at;
    await subscribe(h);
    expect(new Date((await current(h)).current.expires_at) > new Date(first)).toBe(true);
  });

  it("l'admin ne peut pas confirmer à la main ; annulation tracée avec motif", async () => {
    const { h } = await register();
    const admin = await adminHeaders();
    const pay = (await api().post('/api/payments/checkout').set(h).send({ plan_id: await planId(), provider: 'demo' })).body.payment;
    expect((await api().post(`/api/admin/payments/${pay.id}/status`).set(admin).send({ status: 'refunded', reason: 'contournement' })).status).toBe(409);
    expect((await api().post(`/api/admin/payments/${pay.id}/status`).set(admin).send({ status: 'cancelled', reason: 'doublon de commande' })).status).toBe(200);
    const logs = (await api().get('/api/admin/audit-logs?action=manual_status').set(admin)).body;
    expect(logs.total).toBe(1);
    expect(logs.items[0].details.reason).toBe('doublon de commande');
  });
});
