// Logique métier partagée : audit, notifications, abonnements, expiration.
import { db } from './db.js';

export const EXPIRED_POLICY_KEY = 'expired_listings_policy'; // suspend (défaut) | keep
const DAY = 86400000;

export async function audit(trx, actorId, action, entity, entityId = null, details = {}) {
  await trx('audit_logs').insert({ actor_id: actorId, action, entity, entity_id: entityId == null ? null : String(entityId), details: JSON.stringify(details), created_at: new Date() });
}
export const notify = (trx, userId, title, body = '') => trx('notifications').insert({ user_id: userId, title, body, is_read: false, created_at: new Date() });

export async function getSetting(trx, key, def) { const r = await trx('settings').where({ key }).first(); return r ? r.value : def; }
export async function setSetting(trx, key, value) {
  const r = await trx('settings').where({ key }).first();
  if (r) await trx('settings').where({ key }).update({ value }); else await trx('settings').insert({ key, value });
}

/** Abonnement réellement valide (actif ET non expiré), indépendamment du job d'expiration. */
export async function getActiveSubscription(userId, trx = db) {
  const sub = await trx('subscriptions').where({ user_id: userId, status: 'active' }).where('expires_at', '>', new Date()).orderBy('expires_at', 'desc').first();
  if (!sub) return null;
  return { ...sub, plan: await trx('subscription_plans').where({ id: sub.plan_id }).first() };
}

export async function countListings(userId, featured = false, trx = db) {
  const q = trx('products').where({ seller_id: userId, status: 'active' });
  if (featured) q.andWhere({ is_featured: true });
  const r = await q.count({ n: '*' }).first();
  return Number(r.n);
}

/** Appelé uniquement après confirmation fiable d'un paiement. Même plan = prolongation ; autre plan = remplacement. */
export async function activateSubscription(trx, payment) {
  const now = new Date();
  const plan = await trx('subscription_plans').where({ id: payment.plan_id }).first();
  const current = await getActiveSubscription(payment.user_id, trx);
  const duration = plan.duration_days * DAY;
  let subId;
  let expires;
  if (current && current.plan_id === plan.id) {
    expires = new Date(new Date(current.expires_at).getTime() + duration);
    await trx('subscriptions').where({ id: current.id }).update({ expires_at: expires, expiry_warned: false, updated_at: now });
    subId = current.id;
  } else {
    if (current) await trx('subscriptions').where({ id: current.id }).update({ status: 'replaced', updated_at: now });
    expires = new Date(now.getTime() + duration);
    [subId] = (await trx('subscriptions').insert({ user_id: payment.user_id, plan_id: plan.id, status: 'active', starts_at: now, expires_at: expires, expiry_warned: false, created_at: now, updated_at: now }).returning('id')).map((r) => r.id ?? r);
  }
  await trx('payments').where({ id: payment.id }).update({ subscription_id: subId });
  await restoreSuspendedListings(trx, payment.user_id, plan.max_active_listings);
  await notify(trx, payment.user_id, 'Abonnement activé', `Offre ${plan.name} active jusqu'au ${expires.toLocaleDateString('fr-FR')}.`);
  return subId;
}

export async function restoreSuspendedListings(trx, sellerId, limit) {
  const room = Math.max(limit - (await countListings(sellerId, false, trx)), 0);
  if (!room) return;
  const ids = (await trx('products').where({ seller_id: sellerId, status: 'suspended' }).orderBy('created_at').limit(room).select('id')).map((r) => r.id);
  if (ids.length) await trx('products').whereIn('id', ids).update({ status: 'active' });
}

/** Marque les abonnements expirés, applique la politique choisie (jamais de suppression) et prévient avant l'échéance. */
export async function expireDueSubscriptions() {
  const now = new Date();
  return db.transaction(async (trx) => {
    const policy = await getSetting(trx, EXPIRED_POLICY_KEY, 'suspend');
    const expired = await trx('subscriptions').where({ status: 'active' }).where('expires_at', '<=', now);
    for (const sub of expired) {
      await trx('subscriptions').where({ id: sub.id }).update({ status: 'expired', updated_at: now });
      if (!(await getActiveSubscription(sub.user_id, trx))) {
        if (policy === 'suspend') await trx('products').where({ seller_id: sub.user_id, status: 'active' }).update({ status: 'suspended' });
        await notify(trx, sub.user_id, 'Abonnement expiré', 'Vos données sont conservées. Renouvelez pour publier et réactiver vos annonces.');
      }
    }
    const soon = await trx('subscriptions').where({ status: 'active', expiry_warned: false }).where('expires_at', '>', now).where('expires_at', '<=', new Date(now.getTime() + 3 * DAY));
    for (const sub of soon) {
      await trx('subscriptions').where({ id: sub.id }).update({ expiry_warned: true });
      await notify(trx, sub.user_id, 'Votre abonnement expire bientôt', `Échéance : ${new Date(sub.expires_at).toLocaleDateString('fr-FR')}.`);
    }
    return expired.length;
  });
}

export async function favoritesReceived(userId) {
  const r = await db('favorites').join('products', 'products.id', 'favorites.product_id').where('products.seller_id', userId).count({ n: '*' }).first();
  return Number(r.n);
}

export const slugify = (text) => text.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'categorie';
