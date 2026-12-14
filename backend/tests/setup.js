// Base de test distincte : SQLite en mémoire, JAMAIS la base de développement ou de production.
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'sqlite://memory';
process.env.SECRET_KEY = 'test-secret-key-' + 'x'.repeat(32);
process.env.RATE_LIMIT_ENABLED = 'false';
process.env.DEMO_PAYMENTS_ENABLED = 'true';
process.env.MVOLA_API_KEY = 'k';
process.env.MVOLA_WEBHOOK_SECRET = 'whsec_test';
process.env.UPLOAD_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'viomarket-test-'));
