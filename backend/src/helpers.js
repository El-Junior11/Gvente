import { db } from './db.js';
import { productOut } from './serialize.js';

export const likePattern = (q) => `%${q.toLowerCase().replace(/[\\%_]/g, '\\$&')}%`;
export const whereContains = (qb, col, q) => qb.whereRaw("lower(??) like ? escape '\\'", [col, likePattern(q)]);

/** Pagination : renvoie { items, total, page, page_size, pages }. */
export async function paginate(query, page, size, mapper = async (rows) => rows) {
  const total = Number((await query.clone().clearSelect().clearOrder().count({ n: '*' }).first()).n);
  const rows = await query.clone().offset((page - 1) * size).limit(size);
  return { items: await mapper(rows), total, page, page_size: size, pages: Math.max(Math.ceil(total / size), 1) };
}

/** Charge vendeurs, catégories et images d'une liste de produits (3 requêtes, pas de N+1). */
export async function hydrateProducts(products, userId = null) {
  if (!products.length) return [];
  const ids = products.map((p) => p.id);
  const [sellers, cats, images, favRows] = await Promise.all([
    db('users').whereIn('id', [...new Set(products.map((p) => p.seller_id))]),
    db('categories').whereIn('id', [...new Set(products.map((p) => p.category_id))]),
    db('product_images').whereIn('product_id', ids).orderBy('position'),
    userId ? db('favorites').where({ user_id: userId }).whereIn('product_id', ids) : [],
  ]);
  const favs = new Set(favRows.map((f) => f.product_id));
  return products.map((p) => productOut(p, { seller: sellers.find((s) => s.id === p.seller_id), category: cats.find((c) => c.id === p.category_id),
    images: images.filter((i) => i.product_id === p.id), favs }));
}
export const hydrateOne = async (p, userId) => (await hydrateProducts([p], userId))[0];

export const insertReturningId = async (qb, row) => { const [r] = await qb.insert(row).returning('id'); return r.id ?? r; };
