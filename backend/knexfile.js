
// Utilisé par la CLI knex (migrations) et par l'application.
import { config } from './src/config.js';

export function knexConfig(url = config.databaseUrl) {
  if (url.startsWith('sqlite:')) {
    // SQLite : uniquement pour les tests / démonstrations locales.
    const filename = url.replace(/^sqlite:\/\//, '') || ':memory:';
    return {
      client: 'better-sqlite3',
      connection: {
        filename: filename === 'memory' ? ':memory:' : filename
      },
      useNullAsDefault: true,
      pool: { min: 1, max: 1 },
      migrations: { directory: './migrations' }
    };
  }

  return {
    client: 'pg',
    connection: {
      connectionString: url,
      ssl: { rejectUnauthorized: false }
    },
    pool: { min: 0, max: 10 },
    migrations: { directory: './migrations' }
  };
}

export default knexConfig();
