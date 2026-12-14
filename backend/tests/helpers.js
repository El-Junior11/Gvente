import request from 'supertest';
import { beforeAll, beforeEach, afterAll } from 'vitest';
import { createApp } from '../src/app.js';
import { db } from '../src/db.js';
import { hashPassword } from '../src/security.js';
import { seed } from '../scripts/seed.js';

export const PWD = 'Motdepasse1';
export const app = createApp();
export const api = () => request(app);

const TABLES = ['settings', 'audit_logs', 'contact_messages', 'reports', 'notifications', 'view_history', 'favorites', 'product_images', 'products', 'payment_events',
  'payments', 'subscriptions', 'subscription_plans', 'categories', 'one_time_tokens', 'users'];

/** À appeler en tête de chaque fichier de test : migre, puis remet la base à zéro avant chaque test. */
export function useDatabase() {
  beforeAll(async () => { await db.migrate.latest(); });
  beforeEach(async () => {
    for (const t of TABLES) await db(t).del();
    await db.raw('delete from sqlite_sequence');
    await seed();
  });
  afterAll(async () => { await db.destroy(); });
}

export const bearer = (token) => ({ Authorization: `Bearer ${token}` });

export async function register(email = 'alice@example.com', name = 'Alice') {
  const r = await api().post('/api/auth/register').send({ name, email, password: PWD });
  if (r.status !== 201) throw new Error(`register ${r.status} ${JSON.stringify(r.body)}`);
  return { h: bearer(r.body.access_token), body: r.body };
}
export async function adminHeaders() {
  const now = new Date();
  await db('users').insert({ name: 'Admin', email: 'admin@example.com', password_hash: await hashPassword(PWD), role: 'admin', created_at: now, updated_at: now });
  const r = await api().post('/api/auth/login').send({ email: 'admin@example.com', password: PWD });
  return bearer(r.body.access_token);
}
export const planId = async (code = 'starter') => (await api().get('/api/plans')).body.find((p) => p.code === code).id;

export async function subscribe(h, code = 'starter') {
  const pay = (await api().post('/api/payments/checkout').set(h).send({ plan_id: await planId(code), provider: 'demo' })).body.payment;
  const r = await api().post(`/api/payments/${pay.id}/demo-confirm`).set(h);
  if (r.body.status !== 'confirmed') throw new Error(`confirmation échouée ${JSON.stringify(r.body)}`);
  return pay.id;
}

export const PRODUCT = { title: 'Ordinateur portable', description: 'Très bon état, batterie neuve.', price: '850000', currency: 'MGA', category_id: 1, condition: 'used', location: 'Antananarivo' };
