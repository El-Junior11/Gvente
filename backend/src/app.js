import { siteAdminRouter, siteRouter } from './site.js';
import fs from 'node:fs';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { config } from './config.js';
import { db } from './db.js';
import { errorHandler, HttpError } from './errors.js';
import { adminRouter } from './routes/admin.js';
import { authRouter, usersRouter } from './routes/auth.js';
import { catalogRouter } from './routes/catalog.js';
import { paymentsRouter } from './routes/payments.js';
import { sellerRouter } from './routes/seller.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  if (config.trustProxy) app.set('trust proxy', 1);
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } })); // images servies à l'app web
  app.use(cors({ origin: config.corsOrigins, methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'], allowedHeaders: ['Authorization', 'Content-Type'] }));

  // Webhooks : corps brut (signature HMAC), donc avant express.json()
  app.use('/api/site', siteRouter);
  app.use('/api/admin/site', siteAdminRouter);
  app.use('/api', paymentsRouter);
  app.use(express.json({ limit: '100kb' }));

  fs.mkdirSync(config.uploadDir, { recursive: true });
  app.use('/media', express.static(config.uploadDir, { fallthrough: false, index: false, setHeaders: (res) => res.setHeader('X-Content-Type-Options', 'nosniff') }));

  app.get('/health', (req, res) => res.json({ status: 'ok', app: config.appName }));
  app.get('/health/ready', async (req, res) => {
    try { await db.raw('select 1'); res.json({ status: 'ready' }); } catch { res.status(503).json({ status: 'database_unavailable' }); }
  });

  app.use('/api/auth', authRouter);
  app.use('/api/users', usersRouter);
  app.use('/api/seller', sellerRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api', catalogRouter);

  app.use((req, res, next) => next(new HttpError(404, 'Route introuvable.')));
  app.use(errorHandler());
  return app;
}
