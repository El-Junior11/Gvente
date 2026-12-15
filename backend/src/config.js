// Configuration centralisée (variables d'environnement / fichier .env).
import 'dotenv/config';

const env = process.env;
const bool = (v, d) => (v === undefined || v === '' ? d : ['1', 'true', 'yes'].includes(String(v).toLowerCase()));
const int = (v, d) => (v === undefined || v === '' ? d : Number.parseInt(v, 10));

export const config = {
  appName: env.APP_NAME || 'VioMarket', // nom provisoire : modifiable ici ou via APP_NAME
  env: env.NODE_ENV || 'development',
  port: int(env.PORT, 8000),
  docsEnabled: bool(env.DOCS_ENABLED, true),
  databaseUrl: env.DATABASE_URL || 'postgresql://viomarket:viomarket@localhost:5432/viomarket',
  secretKey: env.SECRET_KEY || 'change-me-in-env',
  accessTokenMinutes: int(env.ACCESS_TOKEN_MINUTES, 15),
  refreshTokenDays: int(env.REFRESH_TOKEN_DAYS, 7),
  corsOrigins: (env.CORS_ORIGINS || 'http://localhost:5173,http://localhost:8080').split(',').map((s) => s.trim()).filter(Boolean),
  defaultCurrency: env.DEFAULT_CURRENCY || 'MGA',
  uploadDir: env.UPLOAD_DIR || 'uploads',
  paymentProofDir: env.PAYMENT_PROOF_DIR || '/srv/private-payments',

manualPaymentReceivers: {
  mvola: env.MVOLA_RECEIVER_NUMBER || '',
  orange_money: env.ORANGE_MONEY_RECEIVER_NUMBER || '',
  airtel_money: env.AIRTEL_MONEY_RECEIVER_NUMBER || '',
},
  maxUploadMb: int(env.MAX_UPLOAD_MB, 5),
  maxImagesPerProduct: int(env.MAX_IMAGES_PER_PRODUCT, 8),
  loginMaxAttempts: int(env.LOGIN_MAX_ATTEMPTS, 5),
  loginLockoutMinutes: int(env.LOGIN_LOCKOUT_MINUTES, 15),
  rateLimitEnabled: bool(env.RATE_LIMIT_ENABLED, true),
  trustProxy: bool(env.TRUST_PROXY, false),
  demoPaymentsEnabled: bool(env.DEMO_PAYMENTS_ENABLED, true),
  providers: {
    mvola: { apiKey: env.MVOLA_API_KEY || '', webhookSecret: env.MVOLA_WEBHOOK_SECRET || '' },
    orange_money: { apiKey: env.ORANGE_MONEY_API_KEY || '', webhookSecret: env.ORANGE_MONEY_WEBHOOK_SECRET || '' },
    airtel_money: { apiKey: env.AIRTEL_MONEY_API_KEY || '', webhookSecret: env.AIRTEL_MONEY_WEBHOOK_SECRET || '' },
    card: { apiKey: env.CARD_API_KEY || '', webhookSecret: env.CARD_WEBHOOK_SECRET || '' },
    voaray: { apiKey: env.VOARAY_API_KEY || '', webhookSecret: env.VOARAY_WEBHOOK_SECRET || '' },
  },
  smtp: { host: env.SMTP_HOST || '', port: int(env.SMTP_PORT, 587), user: env.SMTP_USER || '', password: env.SMTP_PASSWORD || '', from: env.MAIL_FROM || 'no-reply@viomarket.local' },
  requireEmailVerification: bool(env.REQUIRE_EMAIL_VERIFICATION, false),
  get isProduction() { return this.env === 'production'; },
};

/** Refuse de démarrer en production avec une configuration dangereuse. */
export function validateForProduction(cfg = config) {
  if (!cfg.isProduction) return;
  const problems = [];
  if (cfg.secretKey.startsWith('change-me') || cfg.secretKey.length < 32) problems.push('SECRET_KEY doit être unique et faire au moins 32 caractères');
  if (cfg.demoPaymentsEnabled) problems.push('DEMO_PAYMENTS_ENABLED doit être false en production');
  if (cfg.corsOrigins.includes('*')) problems.push("CORS_ORIGINS ne doit pas contenir '*' en production");
  if (problems.length) throw new Error(`Configuration de production invalide : ${problems.join(' ; ')}`);
}
