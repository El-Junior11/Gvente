import crypto from 'node:crypto';
import argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import { config } from './config.js';
import { HttpError } from './errors.js';

export const PASSWORD_RE = /^(?=.*[A-Za-z])(?=.*\d).{8,128}$/;
export const passwordIsValid = (p) => typeof p === 'string' && PASSWORD_RE.test(p);

export const hashPassword = (p) => argon2.hash(p);
export async function verifyPassword(password, hash) {
  try { return await argon2.verify(hash, password); } catch { return false; }
}

export function createToken(userId, kind, version) {
  const expiresIn = kind === 'access' ? `${config.accessTokenMinutes}m` : `${config.refreshTokenDays}d`;
  return jwt.sign({ typ: kind, ver: version }, config.secretKey, { subject: String(userId), expiresIn, algorithm: 'HS256', jwtid: crypto.randomBytes(8).toString('hex') });
}

export function decodeToken(token, kind) {
  let data;
  try { data = jwt.verify(token, config.secretKey, { algorithms: ['HS256'] }); } catch { throw new HttpError(401, 'Session invalide ou expirée.'); }
  if (data.typ !== kind) throw new HttpError(401, 'Type de jeton incorrect.');
  return data;
}

export const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
export const hmacHex = (secret, body) => crypto.createHmac('sha256', secret).update(body).digest('hex');
export function safeEqual(a, b) {
  const x = Buffer.from(String(a)); const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}
export const newOneTimeToken = () => { const raw = crypto.randomBytes(32).toString('base64url'); return { raw, hash: sha256(raw) }; };
