import { Router } from 'express';
import { config } from '../config.js';
import { db } from '../db.js';
import { HttpError } from '../errors.js';
import { sendMail } from '../mailer.js';
import { auth, limiter, validate } from '../middleware.js';
import { createToken, decodeToken, hashPassword, newOneTimeToken, sha256, verifyPassword } from '../security.js';
import { emailIn, loginIn, passwordChange, profileUpdate, refreshIn, registerIn, resetIn, tokenIn } from '../schemas.js';
import { userOut } from '../serialize.js';
import { audit, notify } from '../services.js';
import { insertReturningId } from '../helpers.js';

export const authRouter = Router();
export const usersRouter = Router();
const DUMMY = await hashPassword('dummy-password-1');

const pair = (u) => ({ access_token: createToken(u.id, 'access', u.token_version), refresh_token: createToken(u.id, 'refresh', u.token_version), token_type: 'bearer', user: userOut(u) });

async function issueToken(trx, userId, purpose, hours) {
  const { raw, hash } = newOneTimeToken();
  await trx('one_time_tokens').insert({ user_id: userId, purpose, token_hash: hash, expires_at: new Date(Date.now() + hours * 3600000) });
  return raw;
}
async function consumeToken(raw, purpose) {
  const tok = await db('one_time_tokens').where({ token_hash: sha256(raw), purpose }).first();
  if (!tok || tok.used_at || new Date(tok.expires_at) < new Date()) throw new HttpError(400, 'Lien invalide ou expiré.');
  await db('one_time_tokens').where({ id: tok.id }).update({ used_at: new Date() });
  return tok.user_id;
}

authRouter.post('/register', limiter(3600000, 10), validate(registerIn), async (req, res) => {
  const d = req.body;
  if (await db('users').where({ email: d.email }).first()) throw new HttpError(409, 'Cette adresse e-mail est déjà utilisée.');
  const now = new Date();
  const id = await insertReturningId(db('users'), { name: d.name, email: d.email, phone: d.phone ?? null, password_hash: await hashPassword(d.password), role: 'user', created_at: now, updated_at: now });
  const raw = await issueToken(db, id, 'verify', 48);
  await notify(db, id, 'Bienvenue', 'Choisissez une offre pour commencer à publier vos annonces.');
  await sendMail(d.email, `Confirmez votre e-mail — ${config.appName}`, `Jeton de vérification (à saisir dans l'application) : ${raw}`);
  res.status(201).json(pair(await db('users').where({ id }).first()));
});

authRouter.post('/login', limiter(60000, 20), validate(loginIn), async (req, res) => {
  const { email, password } = req.body;
  const user = await db('users').where({ email }).first();
  if (!user) { await verifyPassword(password, DUMMY); throw new HttpError(401, 'Identifiants incorrects.'); } // égalise le temps de réponse
  if (user.locked_until && new Date(user.locked_until) > new Date()) throw new HttpError(429, 'Trop de tentatives. Réessayez plus tard.');
  if (!(await verifyPassword(password, user.password_hash))) {
    const fails = user.failed_logins + 1;
    if (fails >= config.loginMaxAttempts) {
      await db('users').where({ id: user.id }).update({ failed_logins: 0, locked_until: new Date(Date.now() + config.loginLockoutMinutes * 60000) });
      await audit(db, user.id, 'auth.lockout', 'user', user.id);
    } else await db('users').where({ id: user.id }).update({ failed_logins: fails });
    throw new HttpError(401, 'Identifiants incorrects.');
  }
  if (!user.is_active) throw new HttpError(403, 'Ce compte est suspendu.');
  if (config.requireEmailVerification && !user.email_verified) throw new HttpError(403, "Veuillez d'abord confirmer votre adresse e-mail.");
  await db('users').where({ id: user.id }).update({ failed_logins: 0, locked_until: null });
  res.json(pair(user));
});

authRouter.post('/refresh', limiter(60000, 30), validate(refreshIn), async (req, res) => {
  const payload = decodeToken(req.body.refresh_token, 'refresh');
  const user = await db('users').where({ id: Number(payload.sub) }).first();
  if (!user || !user.is_active || payload.ver !== user.token_version) throw new HttpError(401, 'Session invalide ou expirée.');
  res.json(pair(user));
});

authRouter.post('/logout', auth, async (req, res) => {
  await db('users').where({ id: req.user.id }).increment('token_version', 1); // révoque tous les jetons émis
  res.status(204).end();
});

authRouter.post('/forgot-password', limiter(3600000, 5), validate(emailIn), async (req, res) => {
  const user = await db('users').where({ email: req.body.email }).first();
  if (user?.is_active) {
    const raw = await issueToken(db, user.id, 'reset', 1);
    await sendMail(user.email, `Réinitialisation du mot de passe — ${config.appName}`, `Jeton de réinitialisation (valable 1 h) : ${raw}`);
  }
  res.status(202).json({ detail: "Si un compte existe pour cette adresse, un message vient d'être envoyé." });
});

authRouter.post('/reset-password', limiter(3600000, 10), validate(resetIn), async (req, res) => {
  const userId = await consumeToken(req.body.token, 'reset');
  await db('users').where({ id: userId }).update({ password_hash: await hashPassword(req.body.password), failed_logins: 0, locked_until: null, updated_at: new Date() });
  await db('users').where({ id: userId }).increment('token_version', 1);
  await audit(db, userId, 'auth.password_reset', 'user', userId);
  res.json({ detail: 'Mot de passe mis à jour. Vous pouvez vous connecter.' });
});

authRouter.post('/verify-email', validate(tokenIn), async (req, res) => {
  const userId = await consumeToken(req.body.token, 'verify');
  await db('users').where({ id: userId }).update({ email_verified: true });
  res.json({ detail: 'Adresse e-mail confirmée.' });
});

usersRouter.get('/me', auth, (req, res) => res.json(userOut(req.user)));
usersRouter.patch('/me', auth, validate(profileUpdate), async (req, res) => {
  await db('users').where({ id: req.user.id }).update({ ...req.body, updated_at: new Date() });
  res.json(userOut(await db('users').where({ id: req.user.id }).first()));
});
usersRouter.post('/me/password', auth, validate(passwordChange), async (req, res) => {
  if (!(await verifyPassword(req.body.current_password, req.user.password_hash))) throw new HttpError(400, 'Mot de passe actuel incorrect.');
  await db('users').where({ id: req.user.id }).update({ password_hash: await hashPassword(req.body.new_password), updated_at: new Date() });
  await db('users').where({ id: req.user.id }).increment('token_version', 1);
  res.json({ detail: 'Mot de passe modifié. Reconnectez-vous.' });
});
