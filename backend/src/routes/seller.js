// Espace vendeur : annonces, images, tableau de bord, messages.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { Router } from 'express';
import multer from 'multer';
import sharp from 'sharp';
import { config } from '../config.js';
import { db } from '../db.js';
import { coded, HttpError } from '../errors.js';
import { hydrateOne, hydrateProducts, insertReturningId, paginate } from '../helpers.js';
import { auth, idParam, subscriber, validate } from '../middleware.js';
import { pageQuery, productIn, productUpdate } from '../schemas.js';
import { iso, paymentOut, subscriptionOut } from '../serialize.js';
import { countListings, favoritesReceived, getActiveSubscription } from '../services.js';

export const sellerRouter = Router();
sellerRouter.use(auth);
const pid = idParam('id');
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: config.maxUploadMb * 1024 * 1024, files: 1 } });
const ALLOWED = new Set(['jpeg', 'png', 'webp']);

async function owned(req) {
  const p = await db('products').where({ id: pid(req) }).first();
  if (!p) throw new HttpError(404, 'Annonce introuvable.');
  if (p.seller_id !== req.user.id) throw new HttpError(403, 'Cette annonce ne vous appartient pas.');
  return p;
}
async function checkCategory(id) {
  const c = await db('categories').where({ id }).first();
  if (!c || !c.is_active) throw new HttpError(422, 'Catégorie invalide ou désactivée.');
}
function checkStock(track, qty) {
  if (track && (qty == null)) throw new HttpError(422, 'Indiquez la quantité disponible ou désactivez le suivi de stock.');
  return track ? qty : null;
}
const unlink = (img) => fs.unlink(path.join(config.uploadDir, path.basename(img.path))).catch(() => {});

sellerRouter.post('/products', subscriber, validate(productIn), async (req, res) => {
  const d = req.body;
  await checkCategory(d.category_id);
  const limit = req.sub.plan.max_active_listings;
  if ((await countListings(req.user.id)) >= limit) throw coded(403, 'listing_limit_reached', `Limite de ${limit} annonces actives atteinte pour votre offre.`);
  if (d.is_featured && (await countListings(req.user.id, true)) >= req.sub.plan.max_featured) throw coded(403, 'featured_limit_reached', "Votre offre ne permet plus de mise en avant.");
  const now = new Date();
  const id = await insertReturningId(db('products'), { ...d, quantity: checkStock(d.track_stock, d.quantity), seller_id: req.user.id, status: 'active', views: 0, created_at: now, updated_at: now });
  res.status(201).json(await hydrateOne(await db('products').where({ id }).first(), req.user.id));
});

sellerRouter.get('/products', validate(pageQuery, 'query'), async (req, res) => {
  const qb = db('products').where({ seller_id: req.user.id }).orderBy('id', 'desc');
  if (['active', 'inactive', 'suspended', 'moderated'].includes(req.query.status)) qb.where({ status: req.query.status });
  const { page, page_size } = req.validQuery;
  res.json(await paginate(qb, page, page_size, (rows) => hydrateProducts(rows, req.user.id)));
});

sellerRouter.patch('/products/:id', validate(productUpdate), async (req, res) => {
  const p = await owned(req);
  const ch = { ...req.body };
  if (p.status === 'moderated' && ('status' in ch || ch.is_featured)) throw new HttpError(403, 'Cette annonce a été désactivée par la modération.');
  if (ch.category_id) await checkCategory(ch.category_id);
  // Réactivation ou mise en avant = fonctionnalités payantes : contrôlées côté serveur.
  const becomesActive = ch.status === 'active' && p.status !== 'active';
  const becomesFeatured = ch.is_featured === true && !p.is_featured;
  if (becomesActive || becomesFeatured) {
    const sub = await getActiveSubscription(req.user.id);
    if (!sub) throw coded(403, 'subscription_required', 'Un abonnement actif est requis.');
    if (becomesActive && (await countListings(req.user.id)) >= sub.plan.max_active_listings) throw coded(403, 'listing_limit_reached', "Limite d'annonces actives atteinte.");
    if (becomesFeatured && (await countListings(req.user.id, true)) >= sub.plan.max_featured) throw coded(403, 'featured_limit_reached', 'Votre offre ne permet plus de mise en avant.');
  }
  const track = ch.track_stock ?? !!p.track_stock;
  const qty = 'quantity' in ch ? ch.quantity : p.quantity;
  ch.quantity = checkStock(track, qty);
  await db('products').where({ id: p.id }).update({ ...ch, updated_at: new Date() });
  res.json(await hydrateOne(await db('products').where({ id: p.id }).first(), req.user.id));
});

sellerRouter.delete('/products/:id', async (req, res) => {
  const p = await owned(req);
  for (const img of await db('product_images').where({ product_id: p.id })) await unlink(img);
  await db('product_images').where({ product_id: p.id }).del();
  await db('favorites').where({ product_id: p.id }).del();
  await db('view_history').where({ product_id: p.id }).del();
  await db('contact_messages').where({ product_id: p.id }).del();
  await db('reports').where({ product_id: p.id }).del();
  await db('products').where({ id: p.id }).del();
  res.status(204).end();
});

sellerRouter.post('/products/:id/images', upload.single('file'), async (req, res) => {
  const p = await owned(req);
  if (!req.file) throw new HttpError(422, 'Fichier image manquant.');
  const existing = await db('product_images').where({ product_id: p.id });
  if (existing.length >= config.maxImagesPerProduct) throw new HttpError(422, `Maximum ${config.maxImagesPerProduct} images par annonce.`);
  let meta;
  try { meta = await sharp(req.file.buffer, { limitInputPixels: 40_000_000 }).metadata(); } catch { throw new HttpError(422, 'Fichier image invalide.'); }
  if (!ALLOWED.has(meta.format)) throw new HttpError(422, 'Formats acceptés : JPEG, PNG, WEBP.');
  await fs.mkdir(config.uploadDir, { recursive: true });
  const name = `${crypto.randomUUID().replaceAll('-', '')}.webp`;
  // Ré-encodage : supprime les métadonnées et d'éventuelles charges cachées.
  await sharp(req.file.buffer).rotate().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).webp({ quality: 85 }).toFile(path.join(config.uploadDir, name));
  await db('product_images').insert({ product_id: p.id, path: `/media/${name}`, position: existing.length });
  res.status(201).json(await hydrateOne(p, req.user.id));
});

sellerRouter.delete('/products/:id/images/:imageId', async (req, res) => {
  const p = await owned(req);
  const img = await db('product_images').where({ id: Number(req.params.imageId), product_id: p.id }).first();
  if (!img) throw new HttpError(404, 'Image introuvable.');
  await unlink(img);
  await db('product_images').where({ id: img.id }).del();
  res.status(204).end();
});

sellerRouter.get('/dashboard', async (req, res) => {
  const uid = req.user.id;
  const sub = await getActiveSubscription(uid);
  const views = Number((await db('products').where({ seller_id: uid }).sum({ v: 'views' }).first()).v || 0);
  const total = Number((await db('products').where({ seller_id: uid }).count({ n: '*' }).first()).n);
  const payments = await db('payments').where({ user_id: uid }).orderBy('id', 'desc').limit(5);
  const out = {
    is_subscriber: !!sub, subscription: sub ? subscriptionOut(sub, sub.plan) : null, active_listings: await countListings(uid), total_listings: total,
    listing_limit: sub ? sub.plan.max_active_listings : 0, total_views: views, favorites_received: await favoritesReceived(uid),
    recent_payments: payments.map((p) => paymentOut(p)), expiry_warning: !!(sub && new Date(sub.expires_at) - Date.now() <= 3 * 86400000), top_products: [],
  };
  if (sub?.plan.detailed_stats) {
    out.top_products = (await db('products').where({ seller_id: uid }).orderBy('views', 'desc').limit(5)).map((p) => ({ id: p.id, title: p.title, views: p.views }));
  }
  res.json(out);
});

sellerRouter.get('/messages', validate(pageQuery, 'query'), async (req, res) => {
  const qb = db('contact_messages as m').join('products as p', 'p.id', 'm.product_id').join('users as u', 'u.id', 'm.sender_id').where('m.seller_id', req.user.id)
    .select('m.id', 'm.message', 'm.created_at', 'm.product_id', 'p.title as product_title', 'u.name as sender_name', 'u.email as sender_email').orderBy('m.id', 'desc');
  const { page, page_size } = req.validQuery;
  res.json(await paginate(qb, page, page_size, (rows) => rows.map((r) => ({ ...r, created_at: iso(r.created_at) }))));
});
