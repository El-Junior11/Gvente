import { createApp } from './app.js';
import { config, validateForProduction } from './config.js';
import { db } from './db.js';
import { expireDueSubscriptions } from './services.js';

validateForProduction();
const app = createApp();

// Applique les migrations au démarrage (idempotent), puis lance le job d'expiration des abonnements.
await db.migrate.latest();
const tick = () => expireDueSubscriptions().catch((e) => console.error("Échec du job d'expiration", e));
tick();
const timer = setInterval(tick, 10 * 60 * 1000);

const server = app.listen(config.port, '0.0.0.0', () => console.log(`${config.appName} API prête sur le port ${config.port}`));
const stop = () => { clearInterval(timer); server.close(() => db.destroy().then(() => process.exit(0))); };
process.on('SIGTERM', stop); process.on('SIGINT', stop);
