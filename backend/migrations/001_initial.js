// Schéma initial. Types portables (PostgreSQL en production, SQLite pour les tests).
// Montants : decimal(14,2). Dates : toujours renseignées par l'application (UTC).
export async function up(knex) {
  const ts = (t, name = 'created_at') => t.timestamp(name, { useTz: true }).notNullable();

  await knex.schema.createTable('users', (t) => {
    t.increments('id');
    t.string('name', 120).notNullable();
    t.string('email', 255).notNullable().unique();
    t.string('phone', 30);
    t.string('password_hash', 255).notNullable();
    t.enu('role', ['user', 'admin']).notNullable().defaultTo('user');
    t.boolean('is_active').notNullable().defaultTo(true);
    t.boolean('email_verified').notNullable().defaultTo(false);
    t.string('location', 120);
    t.text('bio');
    t.integer('token_version').notNullable().defaultTo(0);
    t.integer('failed_logins').notNullable().defaultTo(0);
    t.timestamp('locked_until', { useTz: true });
    ts(t); ts(t, 'updated_at');
  });

  await knex.schema.createTable('one_time_tokens', (t) => {
    t.increments('id');
    t.integer('user_id').notNullable().references('users.id').onDelete('CASCADE').index();
    t.string('purpose', 20).notNullable(); // reset | verify
    t.string('token_hash', 64).notNullable().unique(); // seul le hash est stocké
    t.timestamp('expires_at', { useTz: true }).notNullable();
    t.timestamp('used_at', { useTz: true });
  });

  await knex.schema.createTable('categories', (t) => {
    t.increments('id');
    t.string('name', 80).notNullable().unique();
    t.string('slug', 100).notNullable().unique();
    t.string('icon', 40);
    t.boolean('is_active').notNullable().defaultTo(true);
    t.integer('sort_order').notNullable().defaultTo(0);
    ts(t); ts(t, 'updated_at');
  });

  await knex.schema.createTable('subscription_plans', (t) => {
    t.increments('id');
    t.string('code', 30).notNullable().unique();
    t.string('name', 80).notNullable();
    t.text('description').notNullable().defaultTo('');
    t.decimal('price', 14, 2).notNullable();
    t.string('currency', 3).notNullable().defaultTo('MGA');
    t.integer('duration_days').notNullable();
    t.integer('max_active_listings').notNullable();
    t.integer('max_featured').notNullable().defaultTo(0);
    t.boolean('detailed_stats').notNullable().defaultTo(false);
    t.text('features').notNullable().defaultTo('[]'); // JSON sérialisé
    t.boolean('is_demo_price').notNullable().defaultTo(true);
    t.boolean('is_active').notNullable().defaultTo(true);
    t.integer('sort_order').notNullable().defaultTo(0);
    ts(t); ts(t, 'updated_at');
  });

  await knex.schema.createTable('subscriptions', (t) => {
    t.increments('id');
    t.integer('user_id').notNullable().references('users.id').index();
    t.integer('plan_id').notNullable().references('subscription_plans.id');
    t.enu('status', ['active', 'expired', 'replaced', 'cancelled']).notNullable().defaultTo('active');
    t.timestamp('starts_at', { useTz: true }).notNullable();
    t.timestamp('expires_at', { useTz: true }).notNullable().index();
    t.boolean('expiry_warned').notNullable().defaultTo(false);
    ts(t); ts(t, 'updated_at');
  });

  await knex.schema.createTable('payments', (t) => {
    t.increments('id');
    t.integer('user_id').notNullable().references('users.id').index();
    t.integer('plan_id').notNullable().references('subscription_plans.id');
    t.integer('subscription_id').references('subscriptions.id');
    t.decimal('amount', 14, 2).notNullable(); // figé à la commande
    t.string('currency', 3).notNullable();
    t.string('provider', 30).notNullable();
    t.string('provider_ref', 120);
    t.enu('status', ['pending', 'confirmed', 'failed', 'cancelled', 'refunded']).notNullable().defaultTo('pending').index();
    t.boolean('is_demo').notNullable().defaultTo(false);
    t.string('receipt_number', 30).unique();
    t.timestamp('confirmed_at', { useTz: true });
    ts(t); ts(t, 'updated_at');
    t.unique(['provider', 'provider_ref']);
  });

  await knex.schema.createTable('payment_events', (t) => {
    t.increments('id');
    t.integer('payment_id').references('payments.id').index();
    t.string('provider', 30).notNullable();
    t.string('event_id', 120).notNullable();
    t.string('status', 20).notNullable();
    t.string('note', 255);
    t.text('payload').notNullable();
    ts(t);
    t.unique(['provider', 'event_id']); // un événement n'est traité qu'une fois
  });

  await knex.schema.createTable('products', (t) => {
    t.increments('id');
    t.integer('seller_id').notNullable().references('users.id').index();
    t.integer('category_id').notNullable().references('categories.id').index();
    t.string('title', 160).notNullable().index();
    t.text('description').notNullable();
    t.decimal('price', 14, 2).notNullable();
    t.string('currency', 3).notNullable().defaultTo('MGA');
    t.enu('condition', ['new', 'used', 'not_applicable']).notNullable().defaultTo('used');
    t.boolean('track_stock').notNullable().defaultTo(false);
    t.integer('quantity'); // NULL = pas de stock physique
    t.string('location', 120).notNullable().index();
    t.enu('status', ['active', 'inactive', 'suspended', 'moderated']).notNullable().defaultTo('active').index();
    t.boolean('is_featured').notNullable().defaultTo(false);
    t.integer('views').notNullable().defaultTo(0);
    ts(t); ts(t, 'updated_at');
    t.index(['status', 'created_at']);
  });

  await knex.schema.createTable('product_images', (t) => {
    t.increments('id');
    t.integer('product_id').notNullable().references('products.id').onDelete('CASCADE').index();
    t.string('path', 255).notNullable(); // fichier sur disque, jamais en base
    t.integer('position').notNullable().defaultTo(0);
  });

  await knex.schema.createTable('favorites', (t) => {
    t.increments('id');
    t.integer('user_id').notNullable().references('users.id').onDelete('CASCADE').index();
    t.integer('product_id').notNullable().references('products.id').onDelete('CASCADE').index();
    ts(t);
    t.unique(['user_id', 'product_id']);
  });

  await knex.schema.createTable('view_history', (t) => {
    t.increments('id');
    t.integer('user_id').notNullable().references('users.id').onDelete('CASCADE').index();
    t.integer('product_id').notNullable().references('products.id').onDelete('CASCADE');
    t.timestamp('viewed_at', { useTz: true }).notNullable();
  });

  await knex.schema.createTable('notifications', (t) => {
    t.increments('id');
    t.integer('user_id').notNullable().references('users.id').onDelete('CASCADE').index();
    t.string('title', 160).notNullable();
    t.text('body').notNullable().defaultTo('');
    t.boolean('is_read').notNullable().defaultTo(false);
    ts(t);
  });

  await knex.schema.createTable('reports', (t) => {
    t.increments('id');
    t.integer('product_id').notNullable().references('products.id').onDelete('CASCADE').index();
    t.integer('reporter_id').notNullable().references('users.id');
    t.string('reason', 40).notNullable();
    t.text('details');
    t.enu('status', ['open', 'resolved', 'dismissed']).notNullable().defaultTo('open').index();
    t.integer('handled_by').references('users.id');
    ts(t); ts(t, 'updated_at');
  });

  await knex.schema.createTable('contact_messages', (t) => {
    t.increments('id');
    t.integer('product_id').notNullable().references('products.id').onDelete('CASCADE');
    t.integer('sender_id').notNullable().references('users.id');
    t.integer('seller_id').notNullable().references('users.id').index();
    t.text('message').notNullable();
    ts(t);
  });

  await knex.schema.createTable('audit_logs', (t) => {
    t.increments('id');
    t.integer('actor_id').references('users.id').index();
    t.string('action', 60).notNullable().index();
    t.string('entity', 40).notNullable();
    t.string('entity_id', 40);
    t.text('details').notNullable().defaultTo('{}'); // JSON sérialisé
    ts(t);
  });

  await knex.schema.createTable('settings', (t) => {
    t.string('key', 60).primary();
    t.string('value', 255).notNullable();
  });
}

export async function down(knex) {
  for (const t of ['settings', 'audit_logs', 'contact_messages', 'reports', 'notifications', 'view_history', 'favorites',
    'product_images', 'products', 'payment_events', 'payments', 'subscriptions', 'subscription_plans', 'categories',
    'one_time_tokens', 'users']) {
    await knex.schema.dropTableIfExists(t);
  }
}
