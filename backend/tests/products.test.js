import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { adminHeaders, api, PRODUCT, register, subscribe, useDatabase } from './helpers.js';
import { db } from '../src/db.js';
import { expireDueSubscriptions } from '../src/services.js';

useDatabase();
const create = (h, extra = {}) => api().post('/api/seller/products').set(h).send({ ...PRODUCT, ...extra });

describe('annonces', () => {
  it('crée, modifie (propriétaire) et refuse un autre utilisateur', async () => {
    const { h } = await register(); const { h: h2 } = await register('bob@example.com', 'Bob');
    await subscribe(h); await subscribe(h2);
    const p = (await create(h)).body;
    const r = await api().patch(`/api/seller/products/${p.id}`).set(h).send({ price: '800000' });
    expect(r.status).toBe(200);
    expect(Number(r.body.price)).toBe(800000);
    expect((await api().patch(`/api/seller/products/${p.id}`).set(h2).send({ price: '1' })).status).toBe(403);
    expect((await api().delete(`/api/seller/products/${p.id}`).set(h2)).status).toBe(403);
    expect((await api().delete(`/api/seller/products/${p.id}`).set(h)).status).toBe(204);
  });

  it('valide les données', async () => {
    const { h } = await register(); await subscribe(h);
    expect((await create(h, { price: '-5' })).status).toBe(422);
    expect((await create(h, { title: 'x' })).status).toBe(422);
    expect((await create(h, { category_id: 999 })).status).toBe(422);
    expect((await create(h, { track_stock: true })).status).toBe(422);
  });

  it('impose la limite d\'annonces côté serveur', async () => {
    const { h } = await register(); await subscribe(h); // starter = 5
    for (let i = 0; i < 5; i++) expect((await create(h)).status).toBe(201);
    const r = await create(h);
    expect(r.status).toBe(403);
    expect(r.body.detail.code).toBe('listing_limit_reached');
  });

  it("la mise en avant dépend de l'offre", async () => {
    const { h } = await register(); await subscribe(h);
    const r = await create(h, { is_featured: true });
    expect(r.status).toBe(403);
    expect(r.body.detail.code).toBe('featured_limit_reached');
  });

  it('recherche publique : filtres, tri, pagination, échappement LIKE', async () => {
    const { h } = await register(); await subscribe(h, 'pro');
    await create(h, { title: 'iPhone 12', price: '900000', category_id: 2 });
    await create(h, { title: 'Canapé cuir', price: '500000', condition: 'new', category_id: 4 });
    await create(h, { title: 'iPhone 14', price: '2500000', condition: 'new', category_id: 2 });
    const total = async (qs) => (await api().get(`/api/products?${qs}`)).body.total;
    expect(await total('q=iphone')).toBe(2);
    expect(await total('category_id=4')).toBe(1);
    expect(await total('min_price=1000000')).toBe(1);
    expect(await total('condition=new&q=iphone')).toBe(1);
    const page = (await api().get('/api/products?sort=price_asc&page_size=2')).body;
    expect(page.items.map((i) => i.title)).toEqual(['Canapé cuir', 'iPhone 12']);
    expect(page.pages).toBe(2);
    expect(await total('q=%25')).toBe(0);
  });

  it('favoris, vues, historique, contact, signalement, tableau de bord', async () => {
    const { h } = await register(); const { h: b } = await register('bob@example.com', 'Bob');
    await subscribe(h);
    const p = (await create(h)).body;
    expect((await api().put(`/api/favorites/${p.id}`)).status).toBe(401);
    expect((await api().put(`/api/favorites/${p.id}`).set(b)).status).toBe(204);
    expect((await api().get('/api/favorites').set(b)).body.total).toBe(1);
    const d = (await api().get(`/api/products/${p.id}`).set(b)).body;
    expect(d.is_favorite).toBe(true);
    expect(d.views).toBe(1);
    expect((await api().get('/api/me/history').set(b)).body.total).toBe(1);
    expect((await api().post(`/api/products/${p.id}/contact`).set(b).send({ message: 'Toujours dispo ?' })).status).toBe(201);
    expect((await api().get('/api/seller/messages').set(h)).body.total).toBe(1);
    expect((await api().post(`/api/products/${p.id}/report`).set(b).send({ reason: 'spam' })).status).toBe(201);
    expect((await api().post(`/api/products/${p.id}/report`).set(b).send({ reason: 'spam' })).status).toBe(409);
    expect((await api().get('/api/seller/dashboard').set(h)).body.favorites_received).toBe(1);
  });

  it("valide et ré-encode les images", async () => {
    const { h } = await register(); await subscribe(h);
    const p = (await create(h)).body;
    const png = await sharp({ create: { width: 40, height: 40, channels: 3, background: '#6D28D9' } }).png().toBuffer();
    const ok = await api().post(`/api/seller/products/${p.id}/images`).set(h).attach('file', png, 'a.png');
    expect(ok.status).toBe(201);
    expect(ok.body.images[0].path).toMatch(/^\/media\/.+\.webp$/);
    expect((await api().get(ok.body.images[0].path)).status).toBe(200);
    const bad = await api().post(`/api/seller/products/${p.id}/images`).set(h).attach('file', Buffer.from('<script>alert(1)</script>'), 'a.png');
    expect(bad.status).toBe(422);
  });

  it("l'expiration suspend sans supprimer ; le renouvellement restaure", async () => {
    const { h } = await register(); await subscribe(h);
    await create(h);
    await db('subscriptions').update({ expires_at: new Date(Date.now() - 86400000) });
    await expireDueSubscriptions();
    expect((await db('products').first()).status).toBe('suspended');
    expect((await api().get('/api/products')).body.total).toBe(0);
    expect((await create(h)).status).toBe(403);
    await subscribe(h);
    expect((await db('products').first()).status).toBe('active');
  });

  it('modération admin : signalement traité, le vendeur ne peut pas réactiver', async () => {
    const { h } = await register(); const { h: b } = await register('bob@example.com', 'Bob');
    const admin = await adminHeaders(); await subscribe(h);
    const p = (await create(h)).body;
    await api().post(`/api/products/${p.id}/report`).set(b).send({ reason: 'fraud' });
    const rep = (await api().get('/api/admin/reports').set(admin)).body.items[0];
    expect((await api().post(`/api/admin/reports/${rep.id}/handle`).set(admin).send({ status: 'resolved', disable_product: true })).status).toBe(200);
    expect((await api().get(`/api/products/${p.id}`)).status).toBe(404);
    expect((await api().patch(`/api/seller/products/${p.id}`).set(h).send({ status: 'active' })).status).toBe(403);
  });

  it('admin : catégories dynamiques et offres modifiables', async () => {
    const admin = await adminHeaders(); const { h } = await register();
    const c = (await api().post('/api/admin/categories').set(admin).send({ name: 'Jouets' })).body;
    expect(c.slug).toBe('jouets');
    expect((await api().post('/api/admin/categories').set(admin).send({ name: 'Jouets' })).status).toBe(409);
    await api().put(`/api/admin/categories/${c.id}`).set(admin).send({ name: 'Jouets', is_active: false });
    expect((await api().get('/api/categories')).body.map((x) => x.name)).not.toContain('Jouets');
    const plans = (await api().get('/api/admin/plans').set(admin)).body;
    const r = await api().patch(`/api/admin/plans/${plans[0].id}`).set(admin).send({ price: '12345' });
    expect(Number(r.body.price)).toBe(12345);
    expect((await api().patch(`/api/admin/plans/${plans[0].id}`).set(h).send({ price: '1' })).status).toBe(403);
  });

  it('admin : suspension de compte', async () => {
    const { h, body } = await register(); const admin = await adminHeaders();
    expect((await api().post(`/api/admin/users/${body.user.id}/suspend`).set(admin)).status).toBe(200);
    expect((await api().get('/api/users/me').set(h)).status).toBe(401);
    expect((await api().post('/api/auth/login').send({ email: 'alice@example.com', password: 'Motdepasse1' })).status).toBe(403);
  });

  it('santé et erreurs centralisées', async () => {
    expect((await api().get('/health')).body.status).toBe('ok');
    expect((await api().get('/health/ready')).status).toBe(200);
    expect((await api().get('/api/inexistant')).status).toBe(404);
    expect((await api().post('/api/auth/login').set('content-type', 'application/json').send('{pas du json')).status).toBe(400);
  });
});
