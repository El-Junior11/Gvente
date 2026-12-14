# VioMarket (version Node.js + React) — plateforme d'annonces par abonnement

Plateforme généraliste : toute personne peut s'inscrire, payer un abonnement puis publier des annonces (informatique, téléphones,
vêtements, meubles, véhicules, alimentation, équipements pro…). **VioMarket est un nom provisoire** (voir « Renommer »).

> ⚠️ **Statut honnête** : backend et frontend sont complets pour une première version, mais **aucun prestataire de paiement réel
> n'est intégré** (seul un mode DÉMONSTRATION fictif fonctionne). Le projet n'a pas encore été testé sur **PostgreSQL réel,
> Docker ni Jenkins** (voir « Vérifications effectuées »).

## Fonctionnalités
- **Visiteurs** : accueil moderne, offres, recherche (texte, catégorie, prix min/max, localisation, état), tri, pagination, détails, profil vendeur, pages légales — sans paiement.
- **Inscrits** : favoris, historique de consultation, contact vendeur, signalement, notifications, profil, paiement d'abonnement.
- **Vendeurs abonnés** : CRUD d'annonces avec **quotas imposés côté serveur**, images validées et ré-encodées, mise en avant selon l'offre, tableau de bord, messages, renouvellement, alerte d'expiration.
- **Administrateurs** (sans privilèges vendeur automatiques) : utilisateurs, offres (prix/durées/limites), catégories dynamiques, modération, signalements, transactions, statistiques, journal d'audit, politique d'expiration.
- **Paiement** : confirmation uniquement par événement serveur fiable (webhook signé HMAC ou simulation de démo), idempotence, contrôle du montant, reçus.
- **Expiration** : jamais de suppression ; annonces suspendues puis restaurées au renouvellement (ou conservées, au choix de l'admin).

## Architecture
| Couche | Technologies |
|---|---|
| API | Node.js 22, Express 5, Knex, PostgreSQL 16, Zod, JWT, Argon2, Multer + Sharp, Helmet, express-rate-limit |
| Web | React 18, Vite, **Tailwind CSS 3**, React Router, Axios, React Hook Form + Zod, lucide-react |
| Ops | Docker, Docker Compose (db + api + web/nginx), Jenkins |
| Tests | Vitest + Supertest (API, SQLite en mémoire), Vitest + Testing Library (React) |

```
VioMarket/
├── backend/   src/ (app, routes/, payments, services, security…), migrations/, scripts/ (seed, createAdmin), tests/, Dockerfile
├── frontend/  src/ (pages/, components/, lib/), tailwind.config.js, nginx.conf, Dockerfile, tests/
├── scripts/   backup.sh, restore.sh, init-db-privileges.sql
├── docker-compose.yml  Jenkinsfile  .env.example
```

## Prérequis
Docker + Docker Compose v2 (voie la plus simple), *ou* Node.js 20/22 LTS (<https://nodejs.org>) + PostgreSQL 16.
PostgreSQL hors Docker : `CREATE USER viomarket PASSWORD '...'; CREATE DATABASE viomarket OWNER viomarket;`.

## Démarrage rapide (Docker Compose)
```bash
cp .env.example .env            # éditez : POSTGRES_PASSWORD, SECRET_KEY (voir les commentaires du fichier)
docker compose up -d --build    # PostgreSQL + API (migrations automatiques) + web
docker compose exec api node scripts/seed.js            # catégories + offres de DÉMONSTRATION
docker compose exec api node scripts/createAdmin.js     # premier administrateur (interactif)
```
- Application web : <http://localhost:8080> (nginx relaie `/api` et `/media` vers l'API)
- API directe (machine locale uniquement) : <http://localhost:8001/health>
- PostgreSQL n'est **pas** publié sur l'hôte. Si le port 8080 ou 8001 est pris, changez `WEB_PORT` / `API_PORT` dans `.env`.

## Développement sans Docker
```bash
# Terminal 1 — API
cd backend && npm install
cp ../.env.example .env         # DATABASE_URL (localhost) et SECRET_KEY
npm run migrate && npm run seed && npm run create-admin
npm run dev                     # http://localhost:8000

# Terminal 2 — web
cd frontend && npm install
npm run dev                     # http://localhost:5173 (Vite relaie /api et /media vers localhost:8000)
```
Autre port d'API : `VITE_DEV_API=http://localhost:8001 npm run dev`. Pour essayer **sans PostgreSQL** : `DATABASE_URL=sqlite:///tmp/viomarket.db` (démonstration locale uniquement).

## Créer le premier administrateur
Aucun mot de passe codé en dur : `npm run create-admin` demande e-mail et mot de passe (ou lit `ADMIN_EMAIL` / `ADMIN_PASSWORD` ; retirez-les ensuite du `.env`).

## Tests
```bash
cd backend && npm test && npm run lint      # 34 tests API (SQLite en mémoire : aucune donnée réelle touchée)
cd frontend && npm test && npm run lint && npm run build   # 13 tests (utilitaires + rendu des pages)
```

## Paiements
Interface `Provider` dans `backend/src/payments.js`. Flux : `POST /api/payments/checkout` (montant lu en base, jamais envoyé par le client) → paiement `pending` →
**seul** un événement vérifié (`POST /api/payments/webhook/:provider`, en-tête `X-Signature` = HMAC-SHA256 hexadécimal du corps brut) confirme et active l'abonnement.
`(provider, event_id)` est unique : un événement rejoué est sans effet. Aucune donnée de carte ne transite par VioMarket.
- **Démonstration** (`DEMO_PAYMENTS_ENABLED=true`, interdit en production) : paiement **fictif**, signalé partout (badge, reçu « DE DÉMONSTRATION », revenus séparés).
- **MVola / Orange Money / Airtel Money / carte** : *squelettes uniquement*. Ils n'apparaissent que si clé API **et** secret webhook sont renseignés, et renvoient alors une erreur 503 explicite tant que l'intégration n'est pas codée. **Vérifiez auprès de chaque opérateur** qu'une API marchande est accessible à votre projet, puis adaptez `createPayment`, `verifyWebhook` et `parseEvent` à leur format.
- Devises : `decimal(14,2)` + code ISO par offre/paiement (MGA par défaut).

## Jenkins
Agent avec Node.js 20+ et Docker ; plugins *Pipeline*, *SSH Agent*, *Credentials Binding*. Identifiants : `registry-credentials` (usernamePassword) et `deploy-ssh` (clé SSH).
Sans registre → publication ignorée (message explicite) ; déploiement demandé sans serveur/registre/URL de santé → **échec explicite**. Aucun secret dans le Jenkinsfile.

## Production
1. `NODE_ENV=production`, `SECRET_KEY` aléatoire ≥ 32 caractères, `DEMO_PAYMENTS_ENABLED=false`, `CORS_ORIGINS` explicite, mot de passe PostgreSQL fort : l'API **refuse de démarrer** sinon.
2. HTTPS obligatoire devant nginx (Caddy/Traefik/nginx). Le limiteur de débit est en mémoire par processus : en multi-instances, ajoutez une limitation au proxy ou Redis.
3. Rôle PostgreSQL à droits limités : `scripts/init-db-privileges.sql`. Images : volume disque `uploads` (stockage objet si plusieurs serveurs).

## Sauvegarde et restauration
`./scripts/backup.sh [dossier]` (dump PostgreSQL + images) · `./scripts/restore.sh backups/db-….dump` (confirmation « OUI »). Planifiez via cron, copiez hors serveur, **testez la restauration**.

## Dépannage
| Symptôme | Solution |
|---|---|
| `port is already allocated` | Changez `WEB_PORT` / `API_PORT` dans `.env` |
| La page s'affiche mais « Impossible de joindre le serveur » | API arrêtée ou mauvais `VITE_DEV_API` ; `docker compose logs api` |
| `Configuration de production invalide` | Corrigez `SECRET_KEY`, `DEMO_PAYMENTS_ENABLED`, `CORS_ORIGINS` |
| `password authentication failed` | `POSTGRES_PASSWORD` modifié après création du volume : `docker compose down -v` (⚠ efface les données) |
| Aucun moyen de paiement | Activez le mode démo (dev) ou configurez un prestataire |
| 429 à la connexion | Verrouillage temporaire après 5 échecs (15 min) |

## Renommer
API : `APP_NAME`. Web : `VITE_APP_NAME` (ou `frontend/src/lib/format.js`) et `frontend/index.html`. Palette : `frontend/tailwind.config.js`.

## Vérifications effectuées
Exécutées avec succès : 34 tests API, 13 tests web, ESLint (api + web), build Vite, migration appliquée sur **SQLite**, démarrage réel de l'API, parcours complet via le proxy Vite
(inscription → paiement démo → publication → recherche).
**Non vérifiés** : PostgreSQL réel (les requêtes sont écrites de façon portable mais non exécutées dessus), concurrence réelle des webhooks sous PostgreSQL, Docker/Compose, Jenkins, rendu visuel dans un navigateur, paiements réels.

## Décisions et limites
- Identifiants entiers ; statuts en `enum` Knex (contraintes `CHECK`). Remplacement de plan : l'ancien abonnement passe à `replaced` (pas de prorata) ; même plan = prolongation.
- Jetons : accès 15 min + rafraîchissement 7 j ; révocation globale via `token_version`. Côté web, ils sont dans `localStorage` (cookies httpOnly = durcissement possible).
- E-mail : vérification/réinitialisation par jeton à usage unique ; sans SMTP, jeton journalisé hors production seulement. L'écran de vérification d'e-mail n'existe pas dans le web (API prête).
- Pas de panier ni de paiement des produits : VioMarket met en relation, elle ne gère pas la vente. Messagerie = demandes de contact à sens unique.
- Textes légaux et prix = **modèles de démonstration** à faire valider.
