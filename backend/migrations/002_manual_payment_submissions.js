export async function up(knex) {
  await knex.schema.createTable('manual_payment_submissions', (t) => {
    t.increments('id');

    t.integer('payment_id')
      .notNullable()
      
      .references('payments.id')
      .onDelete('CASCADE');

    t.string('transaction_reference', 120).notNullable().index();

    // Nom du fichier stocké dans un dossier privé, jamais dans /media.
    t.string('proof_filename', 120).notNullable();

    t.enu('status', ['pending', 'approved', 'rejected'])
      .notNullable()
      .defaultTo('pending')
      .index();

    t.integer('reviewed_by')
      .references('users.id')
      .onDelete('SET NULL');

    t.timestamp('reviewed_at', { useTz: true });
    t.string('rejection_reason', 500);

    t.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.timestamp('updated_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
  });
}

export async function down(knex) {
  await knex.schema.dropTableIfExists('manual_payment_submissions');
}
