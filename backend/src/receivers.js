// backend/src/receivers.js
// Les numéros saisis par l'admin (table settings) remplacent ceux du .env.
import { config } from './config.js';
import { db } from './db.js';
import { getSetting } from './services.js';

export const RECEIVERS_KEY = 'payment_receivers';
const envDefaults = { ...config.manualPaymentReceivers };

export async function loadReceivers() {
  const raw = await getSetting(db, RECEIVERS_KEY, null);
  Object.assign(config.manualPaymentReceivers, envDefaults, raw ? JSON.parse(raw) : {});
  return config.manualPaymentReceivers;
}
