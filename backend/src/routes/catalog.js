// Routes publiques et acheteur : offres, catégories, annonces, favoris, notifications, signalements.
import { Router } from 'express';
import { db } from '../db.js';
import { HttpError } from '../errors.js';
import { hydrateOne, hydrateProducts, insertReturningId, likePattern, paginate, whereContains } from '../helpers.js';
import { auth, idParam, limiter, optionalAuth, validate } from '../middleware.js';
import { contactIn, pageQuery, productQuery, reportIn } from '../schemas.js';
import { categoryOut, notificationOut, planOut, sellerPublic } from '../serialize.js';
import { notify } from '../services.js';

export const catalogRouter = Router();
const pid = idParam('id');

catalogRouter.get('/plans', async (req, res) => {
  const rows = await db('subscription_plans').where({ is_active: true }).orderBy([{ column: 'sort_order' }, { column: 'price' }]);
  res.json(rows.map(planOut));
});
catalogRouter.get('/categories', async (req, res) => {
  const rows = await db('categories').where({ is_active: true }).orderBy([{ column: 'sort_order' }, { column: 'name' }]);
  res.json(rows.map(categoryOut));
});

catalogRouter.get('/products', optionalAuth, validate(productQuery, 'query'), async (req, res) => {
  const f = req.validQuery;
  const qb = db('products').join('users', 'users.id', 'products.seller_id').where('products.status', 'active').where('users.is_active', true).select('products.*');
  if (f.q) qb.where((w) => { whereContains(w, 'products.title', f.q); w.orWhereRaw("lower(??) like ? escape '\\'", ['products.description', likePattern(f.q)]); });
  if (f.category_id) qb.where('products.category_id', f.category_id);
  if (f.min_price != null) qb.where('products.price', '>=', f.min_price);
  if (f.max_price != null) qb.where('products.price', '<=', f.max_price);
  if (f.location) whereContains(qb, 'products.location', f.location);
  if (f.condition) qb.where('products.condition', f.condition);
  if (f.featured === 'true') qb.where('products.is_featured', true);
  if (f.seller_id) qb.where('products.seller_id', f.seller_id);
  const orders = { recent: [['products.is_featured', 'desc'], ['products.created_at', 'desc'], ['products.id', 'desc']], price_asc: [['products.price', 'asc'], ['products.id', 'desc']],
    price_desc: [['products.price', 'desc'], ['products.id', 'desc']], popular: [['products.views', 'desc'], ['products.id', 'desc']] }[f.sort];
  orders.forEach(([c, d]) => qb.orderBy(c, d));
  res.json(await paginate(qb, f.page, f.page_size, (rows) => hydrateProducts(rows, req.user?.id)));
});

catalogRouter.get('/products/:id', optionalAuth, async (req, res) => {
  const p = await db('products').where({ id: pid(req) }).first();
  const seller = p && (await db('users').where({ id: p.seller_id }).first());
  const isOwner = !!(p && req.user && req.user.id === p.seller_id);
  const visible = p && ((p.status === 'active' && seller.is_active) || isOwner || req.user?.role === 'admin');
  if (!visible) throw new HttpError(404, 'Annonce introuvable.');
  if (!isOwner) {
    await db('products').where({ id: p.id }).increment('views', 1);
    p.views += 1;
    if (req.user) await db('view_history').insert({ user_id: req.user.id, product_id: p.id, viewed_at: new Date() });
  }
  res.json(await hydrateOne(p, req.user?.id));
});

catalogRouter.get('/sellers/:id', async (req, res) => {
  const seller = await db('users').where({ id: pid(req) }).first();
  if (!seller || !seller.is_active) throw new HttpError(404, 'Vendeur introuvable.');
  const n = await db('products').where({ seller_id: seller.id, status: 'active' }).count({ n: '*' }).first();
  res.json({ seller: sellerPublic(seller), active_listings: Number(n.n) });
});

const activeProduct = async (id) => {
  const p = await db('products').where({ id }).first();
  if (!p || p.status !== 'active') throw new HttpError(404, 'Annonce introuvable.');
  return p;
};

catalogRouter.post('/products/:id/report', auth, limiter(3600000, 20), validate(reportIn), async (req, res) => {
  const p = await activeProduct(pid(req));
  if (await db('reports').where({ product_id: p.id, reporter_id: req.user.id, status: 'open' }).first()) throw new HttpError(409, 'Vous avez déjà signalé cette annonce.');
  const now = new Date();
  await db('reports').insert({ product_id: p.id, reporter_id: req.user.id, reason: req.body.reason, details: req.body.details ?? null, status: 'open', created_at: now, updated_at: now });
  res.status(201).json({ detail: "Signalement transmis à l'équipe de modération." });
});

catalogRouter.post('/products/:id/contact', auth, limiter(3600000, 20), validate(contactIn), async (req, res) => {
  const p = await activeProduct(pid(req));
  if (p.seller_id === req.user.id) throw new HttpError(400, 'Vous ne pouvez pas vous contacter vous-même.');
  await db('contact_messages').insert({ product_id: p.id, sender_id: req.user.id, seller_id: p.seller_id, message: req.body.message, created_at: new Date() });
  await notify(db, p.seller_id, 'Nouveau message', `${req.user.name} vous écrit au sujet de « ${p.title} ».`);
  res.status(201).json({ detail: 'Message envoyé au vendeur.' });
});

// ---------- Favoris ----------
catalogRouter.get('/favorites', auth, validate(pageQuery, 'query'), async (req, res) => {
  const qb = db('products').join('favorites', 'favorites.product_id', 'products.id').where('favorites.user_id', req.user.id).select('products.*').orderBy('favorites.id', 'desc');
  const { page, page_size } = req.validQuery;
  res.json(await paginate(qb, page, page_size, (rows) => hydrateProducts(rows, req.user.id)));
});
catalogRouter.put('/favorites/:id', auth, async (req, res) => {
  const p = await activeProduct(pid(req));
  if (!(await db('favorites').where({ user_id: req.user.id, product_id: p.id }).first())) await db('favorites').insert({ user_id: req.user.id, product_id: p.id, created_at: new Date() });
  res.status(204).end();
});
catalogRouter.delete('/favorites/:id', auth, async (req, res) => {
  await db('favorites').where({ user_id: req.user.id, product_id: pid(req) }).del();
  res.status(204).end();
});

catalogRouter.get('/me/history', auth, validate(pageQuery, 'query'), async (req, res) => {
  const latest = db('view_history').where({ user_id: req.user.id }).groupBy('product_id').select('product_id').max({ t: 'viewed_at' }).as('h');
  const qb = db('products').join(latest, 'h.product_id', 'products.id').where('products.status', 'active').select('products.*').orderBy('h.t', 'desc');
  const { page, page_size } = req.validQuery;
  res.json(await paginate(qb, page, page_size, (rows) => hydrateProducts(rows, req.user.id)));
});

// ---------- Notifications ----------
catalogRouter.get('/notifications', auth, validate(pageQuery, 'query'), async (req, res) => {
  const { page, page_size } = req.validQuery;
  const qb = db('notifications').where({ user_id: req.user.id }).orderBy('id', 'desc');
  const out = await paginate(qb, page, page_size, (rows) => rows.map(notificationOut));
  out.unread = Number((await db('notifications').where({ user_id: req.user.id, is_read: false }).count({ n: '*' }).first()).n);
  res.json(out);
});
catalogRouter.post('/notifications/read-all', auth, async (req, res) => { await db('notifications').where({ user_id: req.user.id }).update({ is_read: true }); res.status(204).end(); });
catalogRouter.post('/notifications/:id/read', auth, async (req, res) => { await db('notifications').where({ id: pid(req), user_id: req.user.id }).update({ is_read: true }); res.status(204).end(); });

export { insertReturningId };
