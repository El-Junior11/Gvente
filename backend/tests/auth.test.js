import { describe, expect, it } from 'vitest';
import { adminHeaders, api, bearer, PRODUCT, PWD, register, useDatabase } from './helpers.js';
import { db } from '../src/db.js';
import { sha256 } from '../src/security.js';

useDatabase();

describe('authentification', () => {
  it('inscription, connexion et profil', async () => {
    const { h } = await register();
    expect((await api().get('/api/users/me').set(h)).body.email).toBe('alice@example.com');
    const r = await api().post('/api/auth/login').send({ email: 'ALICE@example.com', password: PWD });
    expect(r.status).toBe(200);
    expect(r.body.user.role).toBe('user');
  });

  it("l'e-mail doit être unique", async () => {
    await register();
    expect((await api().post('/api/auth/register').send({ name: 'A2', email: 'alice@example.com', password: PWD })).status).toBe(409);
  });

  it('valide les champs', async () => {
    expect((await api().post('/api/auth/register').send({ name: 'Al', email: 'pas-un-mail', password: 'court' })).status).toBe(422);
    expect((await api().post('/api/auth/register').send({ name: 'Alice', email: 'a@b.co', password: 'uniquementlettres' })).status).toBe(422);
  });

  it('verrouille après 5 échecs', async () => {
    await register();
    for (let i = 0; i < 5; i++) expect((await api().post('/api/auth/login').send({ email: 'alice@example.com', password: 'Mauvais123' })).status).toBe(401);
    expect((await api().post('/api/auth/login').send({ email: 'alice@example.com', password: PWD })).status).toBe(429);
  });

  it('protège les routes privées', async () => {
    expect((await api().get('/api/users/me')).status).toBe(401);
    expect((await api().get('/api/users/me').set(bearer('faux'))).status).toBe(401);
  });

  it('refresh, et déconnexion qui révoque les jetons', async () => {
    const { h, body } = await register('c@example.com', 'Carl');
    expect((await api().post('/api/auth/refresh').send({ refresh_token: body.refresh_token })).status).toBe(200);
    expect((await api().post('/api/auth/refresh').send({ refresh_token: body.access_token })).status).toBe(401); // un jeton d'accès n'est pas un refresh
    expect((await api().post('/api/auth/logout').set(h)).status).toBe(204);
    expect((await api().get('/api/users/me').set(h)).status).toBe(401);
    expect((await api().post('/api/auth/refresh').send({ refresh_token: body.refresh_token })).status).toBe(401);
  });

  it("refuse l'espace admin aux utilisateurs normaux", async () => {
    const { h } = await register();
    expect((await api().get('/api/admin/stats').set(h)).status).toBe(403);
    expect((await api().get('/api/admin/users')).status).toBe(401);
  });

  it("l'admin accède à l'admin mais n'a pas les privilèges vendeur", async () => {
    const a = await adminHeaders();
    expect((await api().get('/api/admin/stats').set(a)).status).toBe(200);
    const r = await api().post('/api/seller/products').set(a).send(PRODUCT);
    expect(r.status).toBe(403);
    expect(r.body.detail.code).toBe('subscription_required');
  });

  it('réinitialise le mot de passe avec un jeton à usage unique', async () => {
    const { h } = await register();
    expect((await api().post('/api/auth/forgot-password').send({ email: 'alice@example.com' })).status).toBe(202);
    expect((await api().post('/api/auth/forgot-password').send({ email: 'inconnu@example.com' })).status).toBe(202); // pas d'énumération
    const raw = 'token-de-test-123';
    await db('one_time_tokens').where({ purpose: 'reset' }).update({ token_hash: sha256(raw) });
    expect((await api().post('/api/auth/reset-password').send({ token: raw, password: 'Nouveau1234' })).status).toBe(200);
    expect((await api().post('/api/auth/reset-password').send({ token: raw, password: 'Nouveau1234' })).status).toBe(400);
    expect((await api().post('/api/auth/login').send({ email: 'alice@example.com', password: 'Nouveau1234' })).status).toBe(200);
    expect((await api().get('/api/users/me').set(h)).status).toBe(401); // anciennes sessions révoquées
  });
});
