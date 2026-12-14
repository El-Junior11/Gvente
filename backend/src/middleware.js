import { rateLimit } from 'express-rate-limit';
import { config } from './config.js';
import { db } from './db.js';
import { coded, HttpError } from './errors.js';
import { decodeToken } from './security.js';
import { getActiveSubscription } from './services.js';

async function userFromRequest(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  const data = decodeToken(header.slice(7), 'access');
  const user = await db('users').where({ id: Number(data.sub) }).first();
  if (!user || data.ver !== user.token_version) throw new HttpError(401, 'Session invalide ou expirée.');
  if (!user.is_active) throw new HttpError(403, 'Ce compte est suspendu.');
  return user;
}

export async function auth(req, res, next) {
  const user = await userFromRequest(req);
  if (!user) throw new HttpError(401, 'Authentification requise.');
  req.user = user;
  next();
}
export async function optionalAuth(req, res, next) { req.user = await userFromRequest(req); next(); }

export function admin(req, res, next) {
  if (req.user?.role !== 'admin') throw new HttpError(403, 'Accès réservé aux administrateurs.');
  next();
}

/** Vendeur abonné. Un administrateur n'obtient PAS automatiquement les privilèges d'un vendeur payant. */
export async function subscriber(req, res, next) {
  const sub = await getActiveSubscription(req.user.id);
  if (!sub) throw coded(403, 'subscription_required', 'Un abonnement actif est requis pour cette action.');
  req.sub = sub;
  next();
}

/** Valide body/query/params avec un schéma zod et remplace la valeur par la version nettoyée. */
export const validate = (schema, source = 'body') => (req, res, next) => {
  const parsed = schema.parse(req[source]);
  Object.defineProperty(req, source === 'query' ? 'validQuery' : source, { value: parsed, writable: true, configurable: true });
  next();
};

export const limiter = (windowMs, limit) => rateLimit({ windowMs, limit, standardHeaders: true, legacyHeaders: false, skip: () => !config.rateLimitEnabled,
  handler: (req, res) => res.status(429).json({ detail: 'Trop de requêtes. Réessayez dans quelques instants.' }) });

export const idParam = (name = 'id') => (req) => {
  const n = Number(req.params[name]);
  if (!Number.isInteger(n) || n < 1) throw new HttpError(404, 'Ressource introuvable.');
  return n;
};
