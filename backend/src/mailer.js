import nodemailer from 'nodemailer';
import { config } from './config.js';

export async function sendMail(to, subject, text) {
  const s = config.smtp;
  if (!s.host) {
    if (!config.isProduction && config.env !== 'test') console.warn(`SMTP non configuré — e-mail pour ${to} : ${subject}\n${text}`); // jamais de lien sensible en production
    return;
  }
  try {
    const transport = nodemailer.createTransport({ host: s.host, port: s.port, auth: s.user ? { user: s.user, pass: s.password } : undefined });
    await transport.sendMail({ from: s.from, to, subject, text });
  } catch (e) { console.error("Échec d'envoi d'e-mail", e.message); }
}
