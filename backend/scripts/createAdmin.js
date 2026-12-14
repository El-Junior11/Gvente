// Création sécurisée du premier administrateur (aucun mot de passe codé en dur).
// Interactif : npm run create-admin     |     CI/Docker : ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run create-admin
import readline from 'node:readline/promises';
import { db } from '../src/db.js';
import { hashPassword, passwordIsValid } from '../src/security.js';

async function ask(question, hidden = false) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  if (hidden) rl._writeToOutput = (s) => { if (s.includes(question)) rl.output.write(s); };
  const answer = await rl.question(question);
  rl.close();
  if (hidden) console.log();
  return answer;
}

const email = (process.env.ADMIN_EMAIL || (await ask('E-mail administrateur : '))).trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD || (await ask('Mot de passe (8+ car., lettre et chiffre) : ', true));
const name = process.env.ADMIN_NAME || 'Administrateur';
await db.migrate.latest();
let code = 0;
if (!passwordIsValid(password)) { console.error('Mot de passe trop faible.'); code = 1; }
else if (await db('users').where({ email }).first()) { console.error('Un compte existe déjà avec cet e-mail.'); code = 1; }
else {
  const now = new Date();
  await db('users').insert({ name, email, password_hash: await hashPassword(password), role: 'admin', email_verified: true, created_at: now, updated_at: now });
  console.log(`Administrateur ${email} créé.`);
}
await db.destroy();
process.exit(code);
