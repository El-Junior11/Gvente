import { z } from 'zod';
import { PASSWORD_RE } from './security.js';

const password = z.string().max(128).regex(PASSWORD_RE, 'Le mot de passe doit contenir au moins 8 caractères, avec une lettre et un chiffre.');
const email = z.string().trim().toLowerCase().email("Adresse e-mail invalide.").max(255);
const money = z.union([z.string(), z.number()]).transform((v) => String(v).replace(',', '.')).pipe(z.string().regex(/^\d{1,12}(\.\d{1,2})?$/, 'Montant invalide.'));
const cur = z.string().regex(/^[A-Z]{3}$/);

export const registerIn = z.object({ name: z.string().trim().min(2).max(120), email, phone: z.string().regex(/^[0-9+\-\s()]{6,30}$/, 'Numéro invalide.').nullish(), password });
export const loginIn = z.object({ email, password: z.string().max(128) });
export const refreshIn = z.object({ refresh_token: z.string() });
export const emailIn = z.object({ email });
export const resetIn = z.object({ token: z.string().min(10), password });
export const tokenIn = z.object({ token: z.string().min(10) });
export const profileUpdate = z.object({ name: z.string().trim().min(2).max(120), phone: z.string().max(30).nullish(), location: z.string().max(120).nullish(), bio: z.string().max(1000).nullish() }).partial();
export const passwordChange = z.object({ current_password: z.string().max(128), new_password: password });

const condition = z.enum(['new', 'used', 'not_applicable']);
export const productIn = z.object({ title: z.string().trim().min(3).max(160), description: z.string().trim().min(10).max(5000), price: money, currency: cur.default('MGA'),
  category_id: z.number().int(), condition: condition.default('used'), track_stock: z.boolean().default(false), quantity: z.number().int().min(0).nullish(),
  location: z.string().trim().min(2).max(120), is_featured: z.boolean().default(false) });
export const productUpdate = z.object({ title: z.string().trim().min(3).max(160), description: z.string().trim().min(10).max(5000), price: money, currency: cur,
  category_id: z.number().int(), condition, track_stock: z.boolean(), quantity: z.number().int().min(0).nullable(), location: z.string().trim().min(2).max(120),
  is_featured: z.boolean(), status: z.enum(['active', 'inactive']) }).partial();

const page = z.coerce.number().int().min(1).max(10000).default(1);
export const productQuery = z.object({ q: z.string().max(100).optional(), category_id: z.coerce.number().int().optional(), min_price: z.coerce.number().min(0).optional(),
  max_price: z.coerce.number().min(0).optional(), location: z.string().max(100).optional(), condition: condition.optional(), featured: z.enum(['true', 'false']).optional(),
  seller_id: z.coerce.number().int().optional(), sort: z.enum(['recent', 'price_asc', 'price_desc', 'popular']).default('recent'), page, page_size: z.coerce.number().int().min(1).max(50).default(20) });
export const pageQuery = z.object({ page, page_size: z.coerce.number().int().min(1).max(100).default(20) });
export const reportIn = z.object({ reason: z.enum(['spam', 'fraud', 'prohibited', 'inappropriate', 'other']), details: z.string().max(1000).nullish() });
export const contactIn = z.object({ message: z.string().trim().min(5).max(1000) });

export const checkoutIn = z.object({ plan_id: z.number().int(), provider: z.string() });
export const planIn = z.object({ code: z.string().regex(/^[a-z0-9_-]{2,30}$/), name: z.string().min(2).max(80), description: z.string().default(''), price: money, currency: cur.default('MGA'),
  duration_days: z.number().int().min(1).max(3660), max_active_listings: z.number().int().min(0).max(100000), max_featured: z.number().int().min(0).default(0),
  detailed_stats: z.boolean().default(false), features: z.array(z.string()).default([]), is_demo_price: z.boolean().default(true), is_active: z.boolean().default(true), sort_order: z.number().int().default(0) });
export const planUpdate = planIn.omit({ code: true }).partial();
export const categoryIn = z.object({ name: z.string().trim().min(2).max(80), icon: z.string().max(40).nullish(), is_active: z.boolean().default(true), sort_order: z.number().int().default(0) });
export const paymentStatusIn = z.object({ status: z.enum(['cancelled', 'refunded']), reason: z.string().trim().min(5).max(500) });
export const moderationIn = z.object({ action: z.enum(['disable', 'restore']), reason: z.string().trim().min(3).max(500) });
export const reportHandleIn = z.object({ status: z.enum(['resolved', 'dismissed']), disable_product: z.boolean().default(false) });
export const policyIn = z.object({ expired_listings_policy: z.enum(['suspend', 'keep']) });
