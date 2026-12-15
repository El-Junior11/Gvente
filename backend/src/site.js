import express, { Router } from 'express';
import { db } from './db.js';
import { HttpError } from './errors.js';
import { insertReturningId } from './helpers.js';
import { admin, auth } from './middleware.js';

let ready;
const ensure = () => (ready ??= (async () => {
  if (!(await db.schema.hasTable('site_content'))) await db.schema.createTable('site_content', (t) => { t.string('key').primary(); t.text('value'); });
  if (!(await db.schema.hasTable('site_images'))) await db.schema.createTable('site_images', (t) => { t.increments('id'); t.string('mime'); t.binary('data'); });
})().catch((e) => { ready = undefined; throw e; }));

export const siteRouter = Router();
siteRouter.get('/', async (req, res) => {
  await ensure();
  const row = await db('site_content').where({ key: 'home' }).first();
  res.json(row ? JSON.parse(row.value) : {});
});
siteRouter.get('/images/:id', async (req, res) => {
  await ensure();
  const row = await db('site_images').where({ id: Number(req.params.id) || 0 }).first();
  if (!row) throw new HttpError(404, 'Image introuvable.');
  res.set({ 'Content-Type': row.mime, 'Cache-Control': 'public, max-age=31536000, immutable', 'Cross-Origin-Resource-Policy': 'cross-origin', 'X-Content-Type-Options': 'nosniff' });
  res.send(row.data);
});

export const siteAdminRouter = Router();
siteAdminRouter.use(auth, admin);
siteAdminRouter.put('/', express.json({ limit: '200kb' }), async (req, res) => {
  await ensure();
  if (!req.body || typeof req.body !== 'object') throw new HttpError(422, 'Contenu invalide.');
  const value = JSON.stringify(req.body);
  await db('site_content').insert({ key: 'home', value }).onConflict('key').merge();
  res.json(req.body);
});
siteAdminRouter.post('/images', express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: '3mb' }), async (req, res) => {
  await ensure();
  if (!Buffer.isBuffer(req.body) || !req.body.length) throw new HttpError(422, 'Image JPEG, PNG ou WebP (3 Mo max).');
  const id = await insertReturningId(db('site_images'), { mime: req.headers['content-type'], data: req.body });
  res.status(201).json({ id });
});
