// Normalisation des lignes SQL (PostgreSQL et SQLite diffèrent : booléens, décimaux, dates).
export const iso = (v) => (v == null ? null : new Date(v).toISOString());
export const money = (v) => (v == null ? null : Number(v).toFixed(2));
export const parseJson = (v, d) => { try { return typeof v === 'string' ? JSON.parse(v) : (v ?? d); } catch { return d; } };

export const userOut = (u) => ({ id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role, is_active: !!u.is_active,
  email_verified: !!u.email_verified, location: u.location, bio: u.bio, created_at: iso(u.created_at) });
export const sellerPublic = (u) => ({ id: u.id, name: u.name, location: u.location, bio: u.bio, created_at: iso(u.created_at) });
export const categoryOut = (c) => ({ id: c.id, name: c.name, slug: c.slug, icon: c.icon, is_active: !!c.is_active, sort_order: c.sort_order });
export const planOut = (p) => ({ id: p.id, code: p.code, name: p.name, description: p.description, price: money(p.price), currency: p.currency,
  duration_days: p.duration_days, max_active_listings: p.max_active_listings, max_featured: p.max_featured, detailed_stats: !!p.detailed_stats,
  features: parseJson(p.features, []), is_demo_price: !!p.is_demo_price, is_active: !!p.is_active, sort_order: p.sort_order });
export const paymentOut = (p, plan) => ({ id: p.id, plan_id: p.plan_id, amount: money(p.amount), currency: p.currency, provider: p.provider,
  status: p.status, is_demo: !!p.is_demo, receipt_number: p.receipt_number, created_at: iso(p.created_at), confirmed_at: iso(p.confirmed_at),
  plan: plan ? planOut(plan) : null });
export const subscriptionOut = (s, plan) => ({ id: s.id, status: s.status, starts_at: iso(s.starts_at), expires_at: iso(s.expires_at),
  plan: planOut(plan), days_left: Math.max(Math.floor((new Date(s.expires_at) - Date.now()) / 86400000), 0) });
export const notificationOut = (n) => ({ id: n.id, title: n.title, body: n.body, is_read: !!n.is_read, created_at: iso(n.created_at) });

export function productOut(p, { seller, category, images = [], favs = new Set() }) {
  return { id: p.id, title: p.title, description: p.description, price: money(p.price), currency: p.currency, condition: p.condition,
    track_stock: !!p.track_stock, quantity: p.quantity, location: p.location, status: p.status, is_featured: !!p.is_featured, views: p.views,
    created_at: iso(p.created_at), updated_at: iso(p.updated_at), category: categoryOut(category), seller: sellerPublic(seller),
    images: images.map((i) => ({ id: i.id, path: i.path, position: i.position })), is_favorite: favs.has(p.id),
    available: p.status === 'active' && (!p.track_stock || (p.quantity || 0) > 0) };
}
