/* Abstraction des prestataires de paiement + traitement idempotent des événements.
 * Règle d'or : un paiement n'est confirmé que par un événement fiable (webhook signé), jamais par un retour sur une page de succès. */
import { config } from './config.js';
import { db } from './db.js';
import { coded } from './errors.js';
import { hmacHex, safeEqual } from './security.js';
import { activateSubscription, audit, notify } from './services.js';

class Provider {
  isDemo = false;
  /** HMAC-SHA256 hexadécimal du corps brut. Adapter au schéma réel du prestataire. */
  verifyWebhook(raw, signature) {
    const secret = this.webhookSecret();
    if (!secret || !signature) return false;
    return safeEqual(hmacHex(secret, raw), String(signature).trim().toLowerCase());
  }
  parseEvent(payload) {
    if (!payload || !payload.event_id || !payload.reference || !payload.status) throw new Error('Événement de paiement mal formé');
    return { eventId: String(payload.event_id), providerRef: String(payload.reference), status: String(payload.status),
      amount: payload.amount != null ? Number(payload.amount) : null, currency: payload.currency ?? null };
  }
}

class DemoProvider extends Provider {
  name = 'demo'; label = 'Paiement de démonstration (fictif)'; isDemo = true;
  isAvailable() { return config.demoPaymentsEnabled && !config.isProduction; }
  webhookSecret() { return ''; } // aucun webhook externe en mode démo
  async createPayment(payment) {
    return { providerRef: `demo_${payment.id}_${Date.now()}`, instructions: "Mode démonstration : aucun paiement réel n'est effectué." };
  }
}

/** Squelette MVola / Orange Money / Airtel Money / carte : volontairement non implémenté (contrat marchand requis). */
class MobileMoneyProvider extends Provider {
  constructor(name, label) { super(); this.name = name; this.label = label; }
  isAvailable() { const c = config.providers[this.name]; return !!(c.apiKey && c.webhookSecret); }
  webhookSecret() { return config.providers[this.name].webhookSecret; }
  async createPayment() {
    throw coded(503, 'provider_not_implemented', `${this.label} : identifiants présents mais intégration API non implémentée (voir backend/src/payments.js et README).`);
  }
}

/**
 * Voaray : squelette en attente de la documentation API marchand.
 * Ne pas activer avant de confirmer les endpoints, signatures et événements officiels.
 */
class VoarayProvider extends Provider {
  name = 'voaray';
  label = 'Voaray — Carte bancaire et Mobile Money';

  // Désactivé tant que l'adaptateur API officiel n'est pas implémenté.
  isAvailable() { return false; }

  webhookSecret() { return config.providers.voaray.webhookSecret; }

  async createPayment() {
    throw coded(503, 'provider_not_implemented', 'Voaray : intégration en préparation, documentation API marchand requise.');
  }
}

export const PROVIDERS = Object.fromEntries([new DemoProvider(), new MobileMoneyProvider('mvola', 'MVola'), new MobileMoneyProvider('orange_money', 'Orange Money'),
  new MobileMoneyProvider('airtel_money', 'Airtel Money'), new MobileMoneyProvider('card', 'Carte bancaire'), new VoarayProvider()].map((p) => [p.name, p]));
export const availableProviders = () => Object.values(PROVIDERS).filter((p) => p.isAvailable());

const isUnique = (e) => /unique|duplicate|constraint/i.test(`${e?.code ?? ''} ${e?.message ?? ''}`);

/** Applique un événement vérifié. Idempotent : (provider, event_id) est unique en base. */
export async function processEvent(provider, event, raw) {
  try {
    return await db.transaction(async (trx) => {
      const now = new Date();
      let eventRowId;
      try {
        [eventRowId] = (await trx('payment_events').insert({ provider: provider.name, event_id: event.eventId, status: event.status, payload: raw, created_at: now }).returning('id')).map((r) => r.id ?? r);
      } catch (e) { if (isUnique(e)) return 'duplicate'; throw e; }
      const note = (n) => trx('payment_events').where({ id: eventRowId }).update({ note: n });

      const payment = await trx('payments').where({ provider: provider.name, provider_ref: event.providerRef }).forUpdate().first();
      if (!payment) { await note('paiement inconnu'); return 'unknown_payment'; }
      await trx('payment_events').where({ id: eventRowId }).update({ payment_id: payment.id });

      if ((event.amount != null && Number(payment.amount) !== event.amount) || (event.currency && event.currency !== payment.currency)) {
        await note('montant/devise différents : événement ignoré');
        await audit(trx, null, 'payment.amount_mismatch', 'payment', payment.id, { expected: String(payment.amount), received: String(event.amount) });
        return 'amount_mismatch';
      }
      if (payment.status === 'pending') {
        if (event.status === 'confirmed') {
          const receipt = `${payment.is_demo ? 'DEMO' : 'REC'}-${now.getFullYear()}-${String(payment.id).padStart(6, '0')}`;
          await trx('payments').where({ id: payment.id }).update({ status: 'confirmed', confirmed_at: now, receipt_number: receipt, updated_at: now });
          await activateSubscription(trx, payment);
          await audit(trx, null, 'payment.confirmed', 'payment', payment.id, { provider: provider.name });
        } else if (['failed', 'cancelled'].includes(event.status)) {
          await trx('payments').where({ id: payment.id }).update({ status: event.status, updated_at: now });
          await notify(trx, payment.user_id, 'Paiement non abouti', `Statut : ${event.status}.`);
        }
        return 'applied';
      }
      if (payment.status === 'confirmed' && event.status === 'refunded') {
        await trx('payments').where({ id: payment.id }).update({ status: 'refunded', updated_at: now });
        if (payment.subscription_id) await trx('subscriptions').where({ id: payment.subscription_id, status: 'active' }).update({ status: 'cancelled' });
        await audit(trx, null, 'payment.refunded', 'payment', payment.id);
        return 'applied';
      }
      await note(`ignoré (paiement déjà ${payment.status})`);
      return 'ignored';
    });
  } catch (e) { if (isUnique(e)) return 'duplicate'; throw e; }
}
