// Données initiales : catégories et offres de DÉMONSTRATION (prix non validés, à modifier par l'administrateur).
import { db } from '../src/db.js';
import { slugify } from '../src/services.js';

export const CATEGORIES = [['Informatique', 'laptop'], ['Téléphones', 'phone'], ['Vêtements', 'shirt'], ['Meubles', 'sofa'], ['Véhicules', 'car'],
  ['Alimentation', 'apple'], ['Équipements professionnels', 'briefcase'], ['Autres', 'tag']];
export const PLANS = [
  { code: 'starter', name: 'Starter', description: 'Pour démarrer et tester la plateforme.', price: 10000, duration_days: 30, max_active_listings: 5, max_featured: 0, detailed_stats: false, sort_order: 1, features: ['5 annonces actives', '30 jours', 'Statistiques simples'] },
  { code: 'pro', name: 'Pro', description: 'Pour les vendeurs réguliers.', price: 30000, duration_days: 30, max_active_listings: 30, max_featured: 3, detailed_stats: true, sort_order: 2, features: ['30 annonces actives', '3 annonces mises en avant', 'Statistiques détaillées'] },
  { code: 'business', name: 'Business', description: 'Pour les professionnels.', price: 90000, duration_days: 90, max_active_listings: 200, max_featured: 20, detailed_stats: true, sort_order: 3, features: ['200 annonces actives', '20 mises en avant', '90 jours', 'Renouvellement simple'] },
];

export async function seed(knex = db) {
  const now = new Date();
  for (const [i, [name, icon]] of CATEGORIES.entries()) {
    if (!(await knex('categories').where({ name }).first())) await knex('categories').insert({ name, slug: slugify(name), icon, sort_order: i, is_active: true, created_at: now, updated_at: now });
  }
  for (const p of PLANS) {
    if (!(await knex('subscription_plans').where({ code: p.code }).first())) {
      await knex('subscription_plans').insert({ ...p, features: JSON.stringify(p.features), currency: 'MGA', is_demo_price: true, is_active: true, created_at: now, updated_at: now });
    }
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await db.migrate.latest();
  await seed();
  console.log('Seed terminé (catégories et offres de démonstration).');
  await db.destroy();
}
