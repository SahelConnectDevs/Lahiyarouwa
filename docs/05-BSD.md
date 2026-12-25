# BSD — Document du schéma du serveur

**Plateforme Lahiyar Ouwa Da Yaro** — suivi de la santé maternelle et infantile et de la planification familiale

| | |
|---|---|
| **Document** | BSD (Backend Schema Document), 5ᵉ des six documents techniques : PRD, TRD, APF, DBD, BSD, IPD |
| **Version** | 1.0 |
| **Date** | 24 décembre 2026 |
| **Code décrit** | dépôt `SahelConnectDevs/Lahiyarouwa`, branche `main`, dossier `backend/` |
| **Public** | développeurs qui maintiennent ou reprennent le serveur ; jury et partenaires techniques |
| **Langue** | français |

> Ce document décrit **ce qui fonctionne aujourd'hui**. Chaque élément porte un statut :
> - **Disponible** : en production, testé ;
> - **Partiel** : en production, mais une partie reste à faire (précisée) ;
> - **Prévu** : pas encore construit.
>
> Tout ce qui est écrit ici a été relu contre le code. Le document ne contient aucun secret (mot de passe, clé) ni l'adresse IP du serveur.

## Sommaire

1. [Introduction](#1-introduction)
2. [Vue d'ensemble du serveur](#2-vue-densemble-du-serveur)
3. [Conventions de l'API](#3-conventions-de-lapi)
4. [Modèle de données](#4-modèle-de-données)
5. [Référence de l'API](#5-référence-de-lapi)
6. [Fichiers hors de la base](#6-fichiers-hors-de-la-base)
7. [Tâches planifiées](#7-tâches-planifiées)
8. [Sauvegardes et restauration](#8-sauvegardes-et-restauration)
9. [État et évolutions prévues](#9-état-et-évolutions-prévues)
10. [Annexes](#10-annexes)

---

## 1. Introduction

### 1.1 Objet

Le serveur de Lahiyar Ouwa Da Yaro est une **API REST** qui sert trois clients :

- **l'application mobile** (Flutter), utilisée par les femmes : grossesse, consultations prénatales (CPN), vaccins, enfants, planification familiale (PF), signes de danger, assistant santé ;
- **l'espace d'administration web** (`admin-web`, React), utilisé par l'équipe du projet : comptes, contenus, alertes, indicateurs, supervision ;
- **l'espace agent** du même site web, utilisé par les agents de santé communautaires (« relais ») : suivi des femmes qu'ils accompagnent.

Il expose aussi une **façade HL7 FHIR R4** en lecture seule pour l'interopérabilité avec les systèmes de santé, et un **export IHE ADX** pour le DHIS2 national.

Ce document décrit :
- l'organisation du code serveur ;
- les règles communes à toutes les routes (authentification, erreurs, limites) ;
- chaque collection de la base de données, champ par champ ;
- chaque route de l'API, avec ses entrées, ses sorties et ses erreurs ;
- les fichiers, tâches planifiées et sauvegardes gérés par le serveur.

### 1.2 Ce qui n'est pas dans ce document

| Sujet | Document |
|---|---|
| Pourquoi ces choix techniques, exigences non fonctionnelles, sécurité d'ensemble | TRD |
| Parcours des utilisatrices écran par écran | APF |
| Charte graphique, composants, accessibilité | DBD |
| Installation du serveur, déploiement, exploitation, feuille de route | IPD |
| Besoins, profils d'utilisateurs, priorités | PRD |
| Conformité aux normes (FHIR, DHIS2, OMS, ASVS, HAPDP, WCAG) | [NORMES.md](../NORMES.md) |

### 1.3 Comment lire ce document

- Les chemins de fichiers sont relatifs au dossier `backend/` sauf mention contraire.
- Les routes sont écrites sans le préfixe `/api` : `POST /auth/login` désigne `https://api.lahiyarouwadayaro.com/api/auth/login`.
- 🔒 indique une route qui exige d'être connecté.
- Les exemples JSON sont abrégés avec `…` quand une partie n'apporte rien.

### 1.4 Vocabulaire

| Terme | Sens |
|---|---|
| Bénéficiaire | Femme qui utilise l'application mobile (rôle `user`) |
| Agent, relais | Agent de santé communautaire (rôle `relais`) |
| Admin | Membre de l'équipe du projet (rôle `admin`) |
| DDR | Date des dernières règles, point de départ des calculs de grossesse |
| SA | Semaines d'aménorrhée, comptées depuis la DDR |
| CPN | Consultation prénatale |
| PF | Planification familiale |
| Consentement au partage | Accord de la bénéficiaire pour que son agent voie son suivi (`partageRelais`) |

---

## 2. Vue d'ensemble du serveur

### 2.1 Architecture

**Statut : Disponible.**

```mermaid
flowchart TB
  subgraph Clients
    direction LR
    APP["Application mobile<br/>(Flutter)"]
    WEB["Admin web et espace agent<br/>(React, admin.lahiyarouwadayaro.com)"]
    SIS["Systèmes de santé<br/>(FHIR, DHIS2)"]
  end
  subgraph VPS["Serveur privé virtuel (VPS)"]
    NGINX["nginx<br/>HTTPS, en-têtes, tailles de corps"]
    subgraph PM2
      direction LR
      API["lahiyarouwa-api<br/>Node.js + Express<br/>2 instances"]
      BK["lahiyarouwa-backup<br/>chaque nuit 02:30"]
      NT["lahiyarouwa-notifications<br/>07:00 et 17:00"]
    end
    DISK[("Disque partagé<br/>vocaux, guides audio,<br/>modèle IA, sauvegardes")]
  end
  ATLAS[("MongoDB Atlas")]
  SMTP["Brevo<br/>relais SMTP"]
  S3[("Stockage S3<br/>copies chiffrées<br/>(prévu)")]

  APP -- "HTTPS /api" --> NGINX
  WEB -- "HTTPS /api (même origine)" --> NGINX
  SIS -- "HTTPS /api/fhir" --> NGINX
  NGINX --> API
  API --> ATLAS
  API --> DISK
  API -- "codes, liens" --> SMTP
  BK --> ATLAS
  BK --> DISK
  BK -.-> S3
  NT --> ATLAS
```

| Élément | Rôle | Fichiers |
|---|---|---|
| nginx | Termine le HTTPS, transmet `/api` au processus Node sur `127.0.0.1:3000`, limite la taille des corps (100 Ko par défaut, plus pour les routes audio) | `deploy/nginx-api.conf` |
| PM2 | Lance et surveille les trois applications Node | `ecosystem.config.cjs` |
| `lahiyarouwa-api` | L'API, en mode cluster (2 instances, 1,2 Go maximum chacune) | `src/server.ts`, `src/app.ts` |
| `lahiyarouwa-backup` | Sauvegarde de la base chaque nuit, copie chiffrée hors site si configurée | `src/scripts/backup.ts` |
| `lahiyarouwa-notifications` | Rappels du jour, purge des vocaux anciens, comptes inactifs | `src/scripts/notifications.ts` |
| MongoDB Atlas | Base de données, accessible seulement depuis l'IP du VPS | — |
| Disque partagé | Fichiers qui survivent aux déploiements : `shared/vocaux`, `shared/models`, `shared/backups` | voir [section 6](#6-fichiers-hors-de-la-base) |
| Brevo | Envoi des e-mails (codes de connexion, liens de mot de passe) | `src/services/mail.service.ts` |

Le serveur n'appelle **aucun service tiers** pour les fonctions de santé :
- le modèle d'intelligence artificielle de l'assistant tourne sur le VPS ;
- les notifications sont récupérées par l'application, sans Firebase ;
- les messages vocaux restent sur le disque du VPS.

### 2.2 Organisation du code

**Statut : Disponible.**

Le code suit une organisation en couches, une couche par dossier de `src/` :

```mermaid
flowchart TB
  R["routes/<br/>verbe HTTP + chemin<br/>validators, middlewares"] --> C["controllers/<br/>lit la requête,<br/>écrit la réponse"]
  C --> S["services/<br/>règles métier,<br/>lève AppError"]
  S --> M["models/<br/>schémas Mongoose"]
  V["validators/<br/>express-validator"] -.-> R
  MW["middlewares/<br/>auth, rôles, audit,<br/>débit, erreurs"] -.-> R
```

| Dossier | Contenu | Règle |
|---|---|---|
| `routes/` | Un routeur par domaine, monté dans `routes/index.ts` | Déclare les validateurs, `validate`, les middlewares, puis le contrôleur |
| `validators/` | Chaînes `express-validator` | Toute donnée reçue est déclarée et vérifiée ici |
| `controllers/` | Fonctions minces | Lisent l'entrée par `bodyData(req)` / `queryData(req)`, appellent un service, fixent le code HTTP. Aucune règle métier |
| `services/` | Règles métier | Parlent aux modèles, lèvent `AppError` en cas d'erreur |
| `models/` | Schémas Mongoose | Un fichier par collection |
| `middlewares/` | Authentification, rôles, audit, limitation de débit, erreurs, corps audio | — |
| `utils/` | Outils partagés : JWT, téléphone, pagination, CSV, dates | — |
| `config/` | Variables d'environnement, connexion MongoDB, correspondance DHIS2 | — |
| `scripts/` | Commandes : seed, sauvegarde, restauration, création d'admin, notifications | Lancées par npm ou PM2 |

Exemple complet, la création d'un enfant :

```ts
// routes/enfant.routes.ts : chemin, validation, contrôleur
router.use(requireAuth());
router.post('/', createChildValidator, validate, sante.createEnfant);
```

```ts
// validators/sante.validator.ts : seuls ces champs passent
const childFields = (optional: boolean) => [
  opt(body('prenom').isString().trim().notEmpty().withMessage('Le prénom est requis.').isLength({ max: 100 })),
  opt(notInFuture(dateField('dateNaissance', 'Date de naissance'))),
  body('sexe').optional().isIn(SEXES).withMessage('Sexe invalide (F ou M).'),
  body('poidsNaissanceGrammes').optional().isInt({ min: 300, max: 7000 })
    .withMessage('Poids de naissance invalide (en grammes, 300 à 7000).').toInt(),
];
```

```ts
// controllers/sante.controller.ts : pas de règle métier
export const createEnfant = asyncHandler(async (req, res) => {
  const child = await enfantService.create(currentUserId(req), bodyData(req));
  res.status(201).json(child);
});
```

Le service enregistre l'enfant **pour l'utilisatrice connectée uniquement** : l'identifiant du compte vient du jeton, jamais du corps de la requête.

### 2.3 Cycle d'une requête

**Statut : Disponible.**

```mermaid
sequenceDiagram
  participant C as Client
  participant N as nginx
  participant A as Express (app.ts)
  participant R as Routeur
  participant S as Service
  participant DB as MongoDB
  C->>N: HTTPS
  N->>A: HTTP 127.0.0.1:3000
  A->>A: helmet (CSP stricte), CORS, JSON ≤ 100 Ko
  A->>A: Cache-Control: no-store, limite globale 300 req / 15 min
  A->>R: /api/...
  R->>R: requireAuth → requireRole → validateurs → validate → audit
  R->>S: contrôleur → service
  S->>DB: requête filtrée par l'utilisatrice
  DB-->>S: documents
  S-->>C: 2xx JSON
  Note over R,S: Toute erreur → AppError → errorHandler<br/>{ message, errors? }
```

L'ordre des middlewares est fixé dans `src/app.ts` :

```ts
app.use(helmet({ contentSecurityPolicy: { useDefaults: false, directives: {
  defaultSrc: ["'none'"], baseUri: ["'none'"], formAction: ["'none'"], frameAncestors: ["'none'"] } },
  frameguard: { action: 'deny' } }));
app.use(cors({ origin: env.corsOrigin }));
app.use(express.json({ limit: '100kb' }));
app.get('/health', …);                       // sonde de supervision
app.use('/api', (_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
app.use('/api', apiRateLimit, routes);
app.use(notFound);
app.use(errorHandler);
```

`src/app.ts` construit l'application sans la démarrer : c'est ce que les tests importent avec `createApp()`. Seul `src/server.ts` se connecte à MongoDB et écoute le port.

### 2.4 Environnement d'exécution

**Statut : Disponible.**

| Élément | Valeur |
|---|---|
| Node.js | 24 LTS (même version en CI et sur le VPS) |
| Langage | TypeScript, compilé dans `dist/` par `npm run build` |
| Framework | Express 5 |
| Base | MongoDB Atlas, via Mongoose 9.11.4 et le pilote MongoDB ≥ 7.7 |
| Gestionnaire de processus | PM2 |
| Tests | Jest + Supertest, MongoDB en mémoire (`mongodb-memory-server`) |

Les variables d'environnement sont lues dans `shared/.env` sur le VPS (jamais dans le dépôt) et dans `ecosystem.config.cjs` pour les chemins. Leur liste complète, sans valeur, est en [annexe B](#annexe-b--variables-denvironnement).

---

## 3. Conventions de l'API

### 3.1 Adresse et sonde

| | |
|---|---|
| URL de base | `https://api.lahiyarouwadayaro.com/api` |
| Sonde | `GET /health` (hors `/api`) : `200 { "status": "ok", "db": "up" }`, ou `503 { "status": "degraded", "db": "down" }` si MongoDB est injoignable |

La sonde sert au script de déploiement : après chaque mise en ligne, un `503` déclenche le retour à la version précédente.

### 3.2 Formats

- **Corps** : JSON (`Content-Type: application/json`), 100 Ko au plus. Seules les routes audio acceptent un corps binaire (2 ou 5 Mo, voir [6.1](#61-messages-vocaux)).
- **Identifiants** : chaque objet a un champ `id` (chaîne de 24 caractères hexadécimaux), jamais `_id`, jamais `__v`. Un identifiant mal formé donne un `422`, pas un `500`.
- **Dates** : chaînes ISO 8601 en UTC (`"2026-12-24T09:30:00.000Z"`). L'API accepte aussi une date seule (`"2026-12-24"`).
- **Dates futures** : refusées pour tout ce qui a eu lieu (DDR, naissance, dose, renouvellement…), avec une marge d'un jour pour les fuseaux horaires.
- **Téléphone** : numéro nigérien, normalisé en `+227XXXXXXXX`. `91 00 00 01` et `+227 91000001` sont acceptés.
- **Listes paginées** (admin) :

```json
{ "items": [ … ], "page": 1, "limit": 20, "total": 134, "totalPages": 7 }
```

`?page=` commence à 1 ; `?limit=` va de 1 à 100 (20 par défaut, 50 pour le journal, 30 pour les questions de l'assistant).

### 3.3 Authentification

**Statut : Disponible.**

Toutes les routes 🔒 attendent l'en-tête :

```
Authorization: Bearer <jeton>
```

Le jeton est un **JWT** signé par le serveur (`utils/jwt.ts`) :

| Propriété | Valeur |
|---|---|
| Algorithme | `HS256` uniquement, imposé à la signature et à la vérification |
| Émetteur (`iss`) | `https://api.lahiyarouwadayaro.com` |
| Destinataire (`aud`) | `lahiyarouwa-api` |
| Sujet (`sub`) | identifiant du compte |
| `v` | version du jeton (`User.tokenVersion`) |
| Durée | 12 h pour un admin ou un agent (`JWT_STAFF_EXPIRES_IN`), 7 jours par défaut pour une bénéficiaire (`JWT_EXPIRES_IN`) |

Les jetons émis avant l'ajout de `iss` et `aud` restent acceptés jusqu'au 1ᵉʳ janvier 2027, pour ne déconnecter personne. Ce cas sera retiré ensuite.

`requireAuth()` (`middlewares/auth.middleware.ts`) refuse le jeton avec un `401` dans cinq cas :

| Cas | Message |
|---|---|
| En-tête absent | `Token manquant.` |
| Signature, émetteur, destinataire ou date d'expiration invalides | `Token invalide ou expiré.` |
| Compte supprimé | `Utilisateur introuvable.` |
| `v` différent de `tokenVersion` (mot de passe changé, compte désactivé) | `Session expirée, reconnectez-vous.` |
| Compte désactivé | `Ce compte a été désactivé.` |

Chaque `401` déconnecte automatiquement l'application mobile et l'admin web.

**Rôles.** `requireRole(...)`, posé après `requireAuth()`, répond `403` si le rôle ne convient pas.

| Rôle | Qui | Se connecte | Accès |
|---|---|---|---|
| `user` | Bénéficiaire | Application mobile, par téléphone et mot de passe | Ses propres données |
| `relais` | Agent communautaire | Espace agent du site web, par e-mail et code reçu par e-mail | `/relais/*` : ses bénéficiaires ; leur suivi seulement si elles ont accepté le partage |
| `admin` | Équipe du projet | Site d'administration, par e-mail et code reçu par e-mail | `/admin/*` : comptes, contenus, alertes, indicateurs agrégés. **Jamais** le suivi de santé d'une femme |

### 3.4 Double authentification

**Statut : Disponible.** Pour les admins, et pour les agents qui ont un e-mail.

```mermaid
sequenceDiagram
  participant W as Admin web
  participant A as API
  participant M as Boîte e-mail
  W->>A: POST /auth/login { email, password }
  A->>A: mot de passe correct, rôle admin ou relais
  A->>M: code à 6 chiffres (valable 10 min)
  A-->>W: 200 { mfaRequired, challengeToken, email masqué, expiresAt, resendIn }
  W->>A: POST /auth/login/verify { challengeToken, code }
  A-->>W: 200 { token, user }
  Note over A: 5 codes faux au plus par connexion<br/>LoginChallenge supprimé ensuite
```

- `LoginChallenge` ne stocke que des **empreintes HMAC** du jeton et du code, jamais leur valeur.
- `POST /auth/login/resend` envoie un nouveau code (délai d'attente indiqué par `resendIn`).
- Sans SMTP configuré : le code s'affiche dans la console en développement, et la connexion répond `503` en production.

### 3.5 Contrat d'erreur

**Statut : Disponible.** Ce format est partagé par l'application mobile (`lib/core/network/api_client.dart`) et l'admin web (`src/api/client.ts`) : ne pas le changer sans eux.

Toute erreur renvoie :

```json
{ "message": "Données invalides.", "errors": { "phone": "Numéro de téléphone invalide." } }
```

`errors` (un message par champ) n'existe que pour un `422`. Les erreurs viennent de la classe `AppError` (`utils/AppError.ts`), transformée par `middlewares/error.middleware.ts` :

| Code | Constructeur | Quand | Côté mobile |
|---|---|---|---|
| 400 | `AppError.badRequest` | Requête incohérente que la validation ne peut pas voir | `ServerException` |
| 401 | `AppError.unauthorized` | Jeton absent, invalide, expiré ou révoqué ; mot de passe faux | `UnauthorizedException`, déconnexion |
| 403 | `AppError.forbidden` | Rôle insuffisant | `ServerException` |
| 404 | `AppError.notFound` | Objet introuvable, **y compris celui d'un autre compte** | `ServerException` |
| 409 | `AppError.conflict` | Conflit : téléphone déjà inscrit, vocal déjà joint… | `ServerException` |
| 422 | `AppError.validation` | Champ invalide, avec `errors` | `ValidationException` |
| 429 | limiteur ou `AppError.tooManyRequests` | Trop de requêtes | `ServerException` |
| 500 | — | Erreur imprévue : `{ "message": "Erreur interne du serveur." }`, sans détail | `ServerException` |
| 503 | `AppError.unavailable` | Service indisponible (e-mail non configuré, export DHIS2 incomplet) | `ServerException` |

Un objet d'un autre compte donne **404 et non 403** : l'API ne révèle pas qu'il existe.

La façade FHIR a son propre format d'erreur, `OperationOutcome` (voir [5.14](#514-façade-fhir-r4--fhir)).

### 3.6 Validation des entrées

**Statut : Disponible.**

- Chaque route déclare ses champs dans `validators/`, puis appelle `validate`, qui renvoie le `422` ci-dessus.
- Les contrôleurs lisent les données **seulement** par `bodyData(req)` et `queryData(req)` (`utils/request.ts`), qui ne gardent que les champs déclarés. Un champ non prévu, comme `role: "admin"` à l'inscription, est ignoré : c'est la protection contre l'affectation de champs non prévus.
- Les services liés à une utilisatrice filtrent toujours par l'identifiant tiré du jeton.

Validateurs communs (`validators/common.ts`) :

| Outil | Règle |
|---|---|
| `objectIdParam()` | Paramètre d'URL = identifiant MongoDB valide |
| `phoneField()` | Numéro nigérien, normalisé en `+227XXXXXXXX` |
| `dateField()` | Date ISO 8601, convertie en `Date` |
| `notInFuture()` | Pas plus d'un jour dans le futur |
| `paginationQuery` | `page ≥ 1`, `1 ≤ limit ≤ 100` |
| `optionalText(champ, max)` | Texte facultatif, nettoyé, longueur maximale |
| `nullable()` | Champ facultatif où `null` efface la valeur |

### 3.7 Limitation de débit

**Statut : Disponible.** `middlewares/rateLimit.middleware.ts`. Au-delà, réponse `429` avec un `message` en français et les en-têtes standard `RateLimit-*`.

| Limiteur | Plafond | Clé | Routes |
|---|---|---|---|
| `apiRateLimit` | 300 requêtes / 15 min | IP | Toute l'API |
| `loginRateLimit` | 10 / 15 min | IP | `POST /auth/login`, `/auth/password/reset`, `/auth/me/password`, `DELETE /auth/me`, `PATCH /auth/me` avec `currentPassword` |
| `loginCodeRateLimit` | 20 / 15 min | IP | `/auth/login/verify`, `/auth/login/resend` |
| `passwordResetRateLimit` | 5 / heure | IP | `/auth/password/forgot` (et 1 lien par compte toutes les 2 minutes) |
| `registerRateLimit` | 10 / heure | IP | `/auth/register` |
| `assistantRateLimit` | 30 / 10 min | compte | `/assistant/question` |
| `voiceRateLimit` | 20 / heure | compte | `/alertes/:id/vocal`, `/assistant/vocal` |

Derrière nginx, `TRUST_PROXY=1` permet à Express de voir la vraie adresse du client.

### 3.8 En-têtes de réponse

**Statut : Disponible.**

| En-tête | Valeur | Raison |
|---|---|---|
| `Content-Security-Policy` | `default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'` | L'API ne renvoie jamais de page |
| `X-Frame-Options` | `DENY` | Pas d'affichage dans un cadre |
| `Cache-Control` | `no-store` sur tout `/api` | Données de santé ; seule l'écoute publique des guides audio est mise en cache |
| Autres en-têtes `helmet` | valeurs par défaut | `X-Content-Type-Options`, `Strict-Transport-Security`, etc. |
| `Access-Control-Allow-Origin` | `CORS_ORIGIN` (le site d'administration en production) | L'admin web passe en fait par le même domaine, via nginx |

### 3.9 Journal d'audit

**Statut : Disponible.** `middlewares/audit.middleware.ts`, `services/audit.service.ts`, collection [`AuditLog`](#434-auditlog).

`audit('<action>', '<type de cible>')`, posé dans une route après `validate`, enregistre l'action **une fois la réponse réussie** (code < 400) :
- qui (compte, rôle), quoi (action), sur quoi (type et identifiant), quand, depuis quelle IP ;
- les **noms** des champs envoyés, et la valeur de quelques champs non sensibles seulement (`role`, `isActive`, `relais`, `statut`…). Jamais de texte libre, de donnée de santé ni de secret.

Une panne du journal ne fait jamais échouer la requête. Les services enregistrent aussi les connexions des admins et agents (et leurs échecs), et les réinitialisations de mot de passe.

Actions enregistrées : `user.create`, `user.view`, `user.update`, `user.delete`, `user.password_link`, `user.reset_password`, `alerte.update`, `contenu.<type>.create|update|delete`, `zone.create|update|delete`, `export.indicateurs`, `export.indicateurs_mensuels`, `export.agents`, `export.beneficiaires`, `export.dhis2`, `message.envoi`, `assistant.reglages`, `guide.update`, `guide.audio`, `guide.audio_suppression`, `beneficiaire.inscription`, `beneficiaire.consultation`, `suivi.create`, `vocal.ecoute`, `fhir.lecture`, `fhir.dossier`, `fhir.recherche`, `auth.login`, `auth.login.failed`, `auth.password_reset`, `compte.avertissement_inactivite` et `compte.suppression_inactivite`.


---

## 4. Modèle de données

### 4.1 Vue d'ensemble

**Statut : Disponible.** La base compte **23 collections**, une par fichier de `src/models/`. Mongoose donne à chaque collection le nom du modèle en minuscules et au pluriel (`User` → `users`, `Child` → `children`).

```mermaid
erDiagram
  direction LR
  USER ||--o| PREGNANCY : "au plus une en cours"
  USER ||--o{ CHILD : suit
  USER ||--o{ VACCINATION_RECORD : "doses maman"
  CHILD ||--o{ VACCINATION_RECORD : "doses enfant"
  VACCINE ||--o{ VACCINATION_RECORD : "vaccin"
  USER ||--o{ CONTRACTION_SESSION : enregistre
  USER ||--o{ CONTRACEPTION_RECORD : "methodes suivies"
  CONTRACEPTIVE_METHOD ||--o{ CONTRACEPTION_RECORD : "methode"
  USER ||--o{ ALERT : signale
  USER ||--o{ VOICE_MESSAGE : enregistre
  ALERT |o--o| VOICE_MESSAGE : "vocal joint"
  USER ||--o{ FOLLOW_UP : "beneficiaire"
  ALERT |o--o{ FOLLOW_UP : "origine"
  USER |o--o{ USER : "agent relais"
  ZONE |o--o{ USER : "zone"
  ZONE |o--o{ ZONE : "parent"
  USER ||--o{ NOTIFICATION : recoit
  USER ||--o{ LOGIN_CHALLENGE : "2FA"
  USER ||--o{ PASSWORD_RESET : "lien"
  USER |o--o{ AUDIT_LOG : "acteur"
  FAQ_ENTRY |o--o{ ASSISTANT_QUESTION : "reponse trouvee"
```

Les collections se rangent en quatre familles :

| Famille | Collections | Qui écrit |
|---|---|---|
| Comptes et sécurité | `User`, `LoginChallenge`, `PasswordReset`, `AuditLog` | L'API (inscription, connexion, admin) |
| Suivi de santé | `Pregnancy`, `Child`, `VaccinationRecord`, `ContractionSession`, `ContraceptionRecord`, `Alert`, `FollowUp`, `VoiceMessage` | La bénéficiaire (app) ; son agent (`FollowUp`, statut des alertes) |
| Contenus | `CpnStep`, `Vaccine`, `ContraceptiveMethod`, `Conseil`, `NutritionFiche`, `FaqEntry`, `AssistantReglage`, `TabGuide` | Les admins (admin web) ; contenus de départ insérés par `npm run seed` |
| Communication et pilotage | `Notification`, `AssistantQuestion`, `Zone` | L'API (tâches planifiées, assistant) ; les admins (zones) |

### 4.2 Conventions communes

La plupart des schémas utilisent `baseSchemaOptions` (`models/schemaOptions.ts`) :

```ts
export const baseSchemaOptions = {
  timestamps: true,                    // createdAt et updatedAt automatiques
  toJSON: {
    virtuals: false,
    versionKey: false,                 // pas de __v dans les réponses
    transform(_doc, ret) {
      ret.id = String(ret._id);        // id en chaîne au lieu de _id
      delete ret._id;
      return ret;
    },
  },
} satisfies SchemaOptions;
```

Autres règles :

- **Champs cachés** (`select: false`) : jamais lus sans le demander explicitement, donc jamais renvoyés par erreur. C'est le cas de `User.passwordHash`, de `VoiceMessage.fichier` et des vecteurs de `FaqEntry`.
- **Index uniques partiels** : certaines règles « au plus un » ne portent que sur les documents concernés, par exemple une seule grossesse `en_cours` par femme.
- **Index TTL** : MongoDB supprime lui-même les documents expirés (codes, liens, notifications, journal, questions de l'assistant).
- **Listes de valeurs** : les valeurs permises (`enum`) sont exportées par chaque modèle (`ROLES`, `ALERT_SIGNS`…) et réutilisées par les validateurs ; une seule liste fait foi.

Dans les tableaux qui suivent, « Oblig. » signifie obligatoire au niveau du schéma ; `createdAt` et `updatedAt` ne sont pas répétés.

### 4.3 Comptes et sécurité

#### 4.3.1 User

**Collection `users` — Statut : Disponible.** Un compte : bénéficiaire, agent ou admin. Fichier `models/User.ts`.

| Champ | Type | Oblig. | Règles | Description |
|---|---|---|---|---|
| `phone` | chaîne | non | unique si présent, `+227XXXXXXXX` | Identifiant de connexion dans l'app ; exigé à l'inscription mobile |
| `email` | chaîne | non | unique si présent, minuscules | Identifiant des admins et des agents, qui y reçoivent leur code |
| `passwordHash` | chaîne | oui | `select: false` | Empreinte bcrypt du mot de passe, jamais renvoyée |
| `name` | chaîne | oui | | Nom affiché |
| `birthDate` | date | non | | Date de naissance |
| `role` | chaîne | non | `user` (défaut), `relais`, `admin` | Rôle |
| `isActive` | booléen | non | défaut `true` | `false` : connexion et jetons refusés |
| `tokenVersion` | nombre | non | défaut 0 | Incrémenté pour révoquer tous les jetons |
| `lastLoginAt` | date | non | | Dernière connexion |
| `inactiviteAvertieLe` | date | non | | Avertissement avant suppression pour inactivité ; effacé à la connexion |
| `mustChangePassword` | booléen | non | défaut `false` | Mot de passe provisoire à changer |
| `relais` | ObjectId → `User` | non | indexé | Agent qui suit la bénéficiaire |
| `secteur` | chaîne | non | 300 car. max | Zone en texte libre, ou chemin complet de `zone` (« Niamey › Commune V ») |
| `zone` | ObjectId → `Zone` | non | indexé | Zone de la liste gérée par les admins |
| `partageRelais` | booléen | non | défaut `false` | Accord pour partager le suivi avec l'agent |
| `notificationsActives` | booléen | non | défaut `true` | Rappels sur le téléphone |
| `inscritPar` | ObjectId → `User` | non | | Agent qui a inscrit la femme sur le terrain |
| `consentements` | liste | non | jamais réécrite | Journal des accords (ci-dessous) |

Chaque entrée de `consentements` :

| Champ | Type | Valeurs |
|---|---|---|
| `type` | chaîne | `inscription` (création du compte et traitement des données de santé), `partage`, `retrait_partage` |
| `mode` | chaîne | `application` (donné dans l'app), `oral` ou `ecrit` (recueilli par un agent) |
| `date` | date | |
| `recueilliPar` | ObjectId → `User` | Agent qui a recueilli l'accord |
| `reference` | chaîne, 60 car. max | Numéro de la fiche papier |

**Index** : `phone` et `email` uniques, seulement quand le champ existe ; `relais` ; `zone`.

**Sérialisation** : `toJSON` retire `passwordHash`. Les réponses de profil passent par `toPublicUser()` (`services/auth.service.ts`), qui ne garde que les champs utiles au client :

```json
{ "id": "…", "name": "Fatouma Issa", "phone": "+22791000001", "email": null,
  "birthDate": null, "role": "user", "partageRelais": true, "mustChangePassword": false,
  "notificationsActives": true, "consentementRequis": false }
```

`consentementRequis` est calculé : il vaut `true` pour une bénéficiaire sans accord `inscription` dans son journal. L'application affiche alors l'écran d'accord.

**Règles métier principales**

- Une bénéficiaire s'inscrit avec `consentement: true`, enregistré comme accord `inscription`, mode `application`.
- Un agent ou un admin doit avoir un e-mail, qui ne peut pas être retiré : il porte la double authentification.
- Un agent ou un admin ne change pas son propre e-mail ; un admin le fait pour lui.
- Changer d'e-mail (bénéficiaire) demande le mot de passe actuel.
- Modifier `partageRelais` dans l'app ajoute une entrée `partage` ou `retrait_partage` au journal.
- Un admin ne peut pas modifier `partageRelais` : seule la bénéficiaire donne cet accord.

#### 4.3.2 LoginChallenge

**Collection `loginchallenges` — Statut : Disponible.** Deuxième étape d'une connexion avec double authentification.

| Champ | Type | Oblig. | Description |
|---|---|---|---|
| `user` | ObjectId → `User` | oui | Compte qui se connecte |
| `tokenHash` | chaîne | oui, unique | Empreinte HMAC du jeton opaque gardé par le navigateur |
| `codeHash` | chaîne | oui | Empreinte HMAC du code à 6 chiffres |
| `attempts` | nombre | non | Codes faux saisis (5 au plus) |
| `sends` | nombre | non | Codes envoyés pour cette connexion |
| `lastSentAt` | date | oui | Dernier envoi (délai avant renvoi) |
| `expiresAt` | date | oui | Expiration (10 min), **index TTL** |

Supprimé à la connexion réussie, après trop d'essais, avec le compte, ou par MongoDB à expiration.

#### 4.3.3 PasswordReset

**Collection `passwordresets` — Statut : Disponible.** Lien à usage unique pour choisir un mot de passe.

| Champ | Type | Oblig. | Description |
|---|---|---|---|
| `user` | ObjectId → `User` | oui | Compte concerné |
| `tokenHash` | chaîne | oui, unique | Empreinte HMAC du jeton présent dans le lien |
| `expiresAt` | date | oui | **Index TTL** : 30 min (mot de passe oublié) ou 72 h (invitation) |
| `invitation` | booléen | non | `true` : compte créé par un admin, la personne choisit son premier mot de passe |

Le jeton voyage dans la partie `#…` de l'adresse (`/reinitialiser-mot-de-passe#<jeton>` ou `/definir-mot-de-passe#<jeton>`) : il n'arrive jamais dans les journaux des serveurs ni dans l'en-tête `Referer`.

#### 4.3.4 AuditLog

**Collection `auditlogs` — Statut : Disponible.** Journal des actions sensibles (voir [3.9](#39-journal-daudit)).

| Champ | Type | Description |
|---|---|---|
| `acteur` | ObjectId → `User`, indexé | Auteur (absent pour un échec de connexion sur un compte inconnu) |
| `role` | chaîne | Rôle de l'auteur au moment de l'action |
| `action` | chaîne, obligatoire, indexée | Ex. `user.update`, `export.beneficiaires`, `auth.login.failed` |
| `cible.type`, `cible.id` | chaînes | Objet concerné |
| `details` | objet libre | Noms des champs, valeurs non sensibles, filtres d'un export |
| `ip` | chaîne | Adresse du client |
| `date` | date | Défaut : maintenant |

**Conservation** : 2 ans (index TTL `audit_ttl`, 730 jours). Les entrées **survivent à la suppression du compte** : c'est voulu, elles prouvent qui a fait quoi.

### 4.4 Suivi de santé

Ces collections contiennent des données de santé. Toutes sont supprimées avec le compte (voir [4.7](#47-conservation-et-suppression)).

#### 4.4.1 Pregnancy

**Collection `pregnancies` — Statut : Disponible.**

| Champ | Type | Oblig. | Règles | Description |
|---|---|---|---|---|
| `user` | ObjectId → `User` | oui | indexé | Bénéficiaire |
| `ddr` | date | oui | pas dans le futur, 44 semaines au plus en arrière | Date des dernières règles |
| `status` | chaîne | non | `en_cours` (défaut), `terminee` | État |
| `dateAccouchement` | date | non | pas dans le futur | Fin de la grossesse |
| `cpn` | liste | non | | CPN déclarées faites |

Chaque entrée de `cpn` : `numero` (≥ 1, renvoie à `CpnStep.numero`), `effectueeLe` (date), `notes` (1 000 car. max).

**Index** : `une_grossesse_en_cours`, unique sur `user` pour les grossesses `en_cours` — au plus une grossesse en cours par femme.

**Champs calculés** (`services/grossesse.service.ts`), renvoyés par l'API mais non stockés :

| Champ | Calcul |
|---|---|
| `termePrevu` | DDR + 280 jours |
| `semaine`, `jour` | Temps écoulé depuis la DDR, en semaines et jours d'aménorrhée |
| `joursRestants` | Jours jusqu'au terme prévu |
| `trimestre` | 1, 2 ou 3 |

Le calendrier des CPN de la femme combine les étapes `CpnStep` actives, sa DDR et les CPN déclarées : chaque CPN reçoit une fenêtre de dates et un statut (`effectuee`, `en_retard`, `en_cours`, `a_venir`).

#### 4.4.2 Child

**Collection `children` — Statut : Disponible.**

| Champ | Type | Oblig. | Règles | Description |
|---|---|---|---|---|
| `user` | ObjectId → `User` | oui | indexé | Maman ou parent qui suit l'enfant |
| `prenom` | chaîne | oui | 100 car. max | Prénom |
| `dateNaissance` | date | oui | pas dans le futur | Sert au calcul des dates de vaccination |
| `sexe` | chaîne | non | `F`, `M` | |
| `poidsNaissanceGrammes` | nombre | non | 300 à 7 000 | Poids de naissance |

Supprimer un enfant supprime aussi ses doses de vaccin.

#### 4.4.3 VaccinationRecord

**Collection `vaccinationrecords` — Statut : Disponible.** Dose reçue par la maman (`enfant` absent) ou par un enfant.

| Champ | Type | Oblig. | Règles | Description |
|---|---|---|---|---|
| `user` | ObjectId → `User` | oui | indexé | Compte propriétaire |
| `enfant` | ObjectId → `Child` | non | doit appartenir au compte | Absent : dose de la maman |
| `vaccin` | ObjectId → `Vaccine` | oui | | Vaccin du calendrier |
| `date` | date | oui | pas dans le futur | Date de la dose |
| `lieu` | chaîne | non | 200 car. max | Lieu |
| `notes` | chaîne | non | 1 000 car. max | Remarques |

#### 4.4.4 ContractionSession

**Collection `contractionsessions` — Statut : Disponible** (l'app enregistre ; l'historique dans l'app est prévu).

| Champ | Type | Oblig. | Description |
|---|---|---|---|
| `user` | ObjectId → `User` | oui, indexé | Bénéficiaire |
| `debut`, `fin` | dates | oui | Début et fin de la séance du compteur |
| `contractions` | liste de `{ debut, fin }` | non | 300 contractions au plus |

#### 4.4.5 ContraceptionRecord

**Collection `contraceptionrecords` — Statut : Disponible.** Méthode de PF suivie par une femme ; l'historique est conservé.

| Champ | Type | Oblig. | Règles | Description |
|---|---|---|---|---|
| `user` | ObjectId → `User` | oui | indexé | Bénéficiaire |
| `methode` | ObjectId → `ContraceptiveMethod` | oui | | Méthode |
| `statut` | chaîne | non | `en_cours` (défaut), `arretee` | État |
| `dateDebut` | date | oui | pas dans le futur | Pose, première injection, début de plaquette |
| `dateFin` | date | non | | Date d'arrêt |
| `raisonArret` | chaîne | non | 300 car. max | Raison de l'arrêt |
| `dureeJours` | nombre | non | 1 à 5 000 | Durée propre à cette femme (implant de 3 ans au lieu de 5) |
| `heureRappel` | chaîne | non | `HH:MM` | Heure du rappel quotidien (pilule) |
| `dernierRenouvellement` | date | non | | Dernière injection, dernière plaquette |
| `renouvellements` | liste de dates | non | | Historique des renouvellements |
| `notes` | chaîne | non | 1 000 car. max | |

**Index** : `une_methode_en_cours`, unique sur `user` pour le statut `en_cours`. Commencer une méthode arrête automatiquement la précédente.

**Champ calculé** `prochainRappel` : `{ mode, echeance, joursRestants, enRetard, aPrevoir, heure }`, selon le mode de rappel de la méthode (voir [4.5.3](#453-contraceptivemethod)).

#### 4.4.6 Alert

**Collection `alerts` — Statut : Disponible.** Signe de danger signalé par une femme.

| Champ | Type | Oblig. | Règles | Description |
|---|---|---|---|---|
| `user` | ObjectId → `User` | oui | indexé | Bénéficiaire |
| `relais` | ObjectId → `User` | non | indexé | Agent de la femme au signalement ; suit la femme si elle change d'agent tant que l'alerte est ouverte |
| `signe` | chaîne | oui | liste fermée ci-dessous | Signe signalé |
| `details` | chaîne | non | 1 000 car. max | Précisions écrites |
| `statut` | chaîne | non | `nouvelle` (défaut), `en_cours`, `traitee` ; indexé | Suivi |
| `noteSuivi` | chaîne | non | 2 000 car. max | Note de l'agent ou de l'équipe |
| `traiteePar` | ObjectId → `User` | non | | Qui a traité |
| `traiteeLe` | date | non | | Quand |
| `vocal` | ObjectId → `VoiceMessage` | non | un seul par alerte | Message vocal joint |

Signes possibles (`ALERT_SIGNS`) : `Saignement vaginal`, `Forte fièvre`, `Maux de tête sévères`, `Vision trouble`, `Douleur abdominale intense`, `Absence de mouvements du bébé`, `Perte de liquide`, `Convulsions`, `Autre signe`.

Chaque changement de statut crée une notification `alerte` pour la femme.

#### 4.4.7 FollowUp

**Collection `followups` — Statut : Disponible.** Trace d'un accompagnement par l'agent.

| Champ | Type | Oblig. | Règles | Description |
|---|---|---|---|---|
| `beneficiaire` | ObjectId → `User` | oui | indexé | Femme accompagnée |
| `relais` | ObjectId → `User` | non | indexé | Agent auteur (retiré si l'agent est supprimé) |
| `alerte` | ObjectId → `Alert` | non | | Alerte à l'origine du suivi |
| `type` | chaîne | oui | `appel`, `visite`, `orientation`, `autre` | Nature |
| `date` | date | oui | pas dans le futur | Date |
| `note` | chaîne | non | 2 000 car. max | Compte rendu |
| `orienteVers` | chaîne | non | 200 car. max | Ex. « CSI de Lazaret, sage-femme » |

#### 4.4.8 VoiceMessage

**Collection `voicemessages` — Statut : Disponible.** Message vocal enregistré par une femme à la place du texte. L'audio est un **fichier sur le disque** du VPS ; la base n'en garde que la description.

| Champ | Type | Oblig. | Règles | Description |
|---|---|---|---|---|
| `user` | ObjectId → `User` | oui | indexé | Autrice |
| `relais` | ObjectId → `User` | non | indexé | Agent destinataire (suit la femme si elle change d'agent tant que le message n'est pas écouté) |
| `contexte` | chaîne | oui | `alerte`, `assistant` | Origine du message |
| `alerte` | ObjectId → `Alert` | non | | Alerte associée |
| `langue` | chaîne | non | `fr`, `ha`, `dje` | Langue choisie dans l'app |
| `duree` | nombre | non | 1 à 180 s | Durée indiquée par l'app |
| `mime` | chaîne | oui | liste fermée | Format audio |
| `taille` | nombre | oui | ≤ 2 Mo | Octets |
| `fichier` | chaîne | oui | `select: false`, jamais renvoyé | Chemin relatif à `VOICE_DIR` |
| `ecouteLe`, `ecoutePar` | date, ObjectId | non | | Première écoute |
| `date` | date | non | indexé | Envoi |

**Conservation** : 1 an, puis suppression du document et du fichier par la tâche planifiée. Supprimé avec le compte.

### 4.5 Contenus

Les admins modifient les contenus dans l'admin web, à travers un service générique (`services/content.service.ts`). Au déploiement, `npm run seed` insère les contenus de départ qui **manquent**, sans jamais écraser une modification (`scripts/seedData.ts`). Les choix médicaux (calendriers, messages) relèvent de la DSRSE.

#### 4.5.1 CpnStep

**Collection `cpnsteps` — Statut : Disponible.** Étape du calendrier des consultations prénatales.

| Champ | Type | Oblig. | Règles | Description |
|---|---|---|---|---|
| `numero` | nombre | oui | unique, 1 à 20 | Numéro de la CPN |
| `titre` | chaîne | oui | 120 car. max | Ex. « CPN 2 » |
| `periode` | chaîne | oui | 120 car. max | Libellé affiché, ex. « 14 – 20 semaines » |
| `semaineDebut`, `semaineFin` | nombres | non | 0 à 45 | Fenêtre en SA ; absente pour une consultation après l'accouchement |
| `examens` | liste de chaînes | non | 50 au plus | Examens prévus |
| `aApporter` | liste de chaînes | non | 50 au plus | À apporter |
| `actif` | booléen | non | défaut `true` | Étape utilisée |

#### 4.5.2 Vaccine

**Collection `vaccines` — Statut : Disponible.** Vaccin du calendrier vaccinal.

| Champ | Type | Oblig. | Règles | Description |
|---|---|---|---|---|
| `code` | chaîne | oui | unique, `[a-z0-9-]`, 2 à 40 car. | Identifiant stable, ex. `penta-1` |
| `nom` | chaîne | oui | 120 car. max | Nom |
| `cible` | chaîne | oui | `maman`, `enfant` | Pour qui |
| `dose` | chaîne | non | 60 car. max | Ex. « Dose 1 », « Rappel » |
| `moment` | chaîne | oui | 120 car. max | En clair : « À la naissance », « 6 semaines » |
| `ageSemaines` | nombre | non | 0 à 520 | Âge recommandé (enfant), pour la date prévue |
| `description` | chaîne | non | 2 000 car. max | |
| `ordre` | nombre | non | | Tri |
| `actif` | booléen | non | défaut `true` | |

La façade FHIR associe chaque code de vaccin à un code CVX et à un type de vaccin du kit SMART de l'OMS (`services/fhir/terminology.ts`).

#### 4.5.3 ContraceptiveMethod

**Collection `contraceptivemethods` — Statut : Disponible.** Méthode de planification familiale du catalogue.

| Champ | Type | Oblig. | Règles | Description |
|---|---|---|---|---|
| `code` | chaîne | oui | unique, `[a-z0-9-]`, 2 à 40 car. | Ex. `injectable` |
| `nom` | chaîne | oui | 120 car. max | |
| `categorie` | chaîne | oui | `longue`, `courte`, `urgence` | Une méthode d'urgence ne se suit pas |
| `hormonale` | booléen | non | | |
| `efficacite` | chaîne | oui | `tres_efficace`, `efficace`, `depend_usage` | |
| `resume` | chaîne | non | 300 car. max | Ex. « Une injection tous les 3 mois » |
| `dureeProtection` | chaîne | non | 120 car. max | |
| `avantages`, `effetsSecondaires`, `conditions` | listes de chaînes | non | 30 au plus | |
| `rappel.mode` | chaîne | non | voir ci-dessous | |
| `rappel.intervalleJours` | nombre | non | 1 à 3 650 | Intervalle de renouvellement |
| `rappel.dureeJours` | nombre | non | 1 à 5 000 | Durée de protection |
| `rappel.avanceJours` | nombre | non | 0 à 90, défaut 3 | Jours de préavis |
| `ordre`, `actif` | | non | | |

| `rappel.mode` | Méthodes | Rappel calculé |
|---|---|---|
| `quotidien` | pilule | Prise chaque jour à `heureRappel` ; plaquette à renouveler tous les `intervalleJours` |
| `intervalle` | injectable | Geste à refaire tous les `intervalleJours` |
| `echeance` | implant, DIU, MAMA | Fin de protection `dureeJours` après la pose |
| `aucun` | préservatif, collier du cycle, urgence | Pas de rappel |

#### 4.5.4 Conseil

**Collection `conseils` — Statut : Disponible.** Conseil santé publié dans l'app.

| Champ | Type | Oblig. | Règles | Description |
|---|---|---|---|---|
| `titre` | chaîne | oui | 200 car. max | |
| `contenu` | chaîne | oui | 10 000 car. max | |
| `categorie` | chaîne | oui, indexé | `grossesse`, `bebe`, `nutrition`, `planning_familial`, `hygiene`, `general` | |
| `langue` | chaîne | non | `fr` (défaut), `ha`, `dje` | Langue du texte |
| `semaineMin`, `semaineMax` | nombres | non | 0 à 45 | Fenêtre de grossesse où le conseil est pertinent |
| `icone` | chaîne | non | 60 car. max | Nom d'icône Material, ex. `water_drop` |
| `ordre` | nombre | non | | |
| `publie` | booléen | non | défaut `false` | Visible dans l'app |

Publier un conseil en français envoie **une seule fois** une notification `conseil` aux bénéficiaires concernées (clé de dédoublonnage `conseil:<id>`).

#### 4.5.5 NutritionFiche

**Collection `nutritionfiches` — Statut : Disponible.** Fiche de nutrition avec des aliments locaux.

| Champ | Type | Oblig. | Règles | Description |
|---|---|---|---|---|
| `code` | chaîne | oui | unique, `[a-z0-9-]`, 2 à 60 car. | Ex. `enfant-6-8-mois` |
| `titre` | chaîne | oui | 200 car. max | |
| `contenu` | chaîne | oui | 10 000 car. max | |
| `periode` | chaîne | oui, indexé | `grossesse`, `allaitement`, `enfant` | Pour qui |
| `semaineMin`, `semaineMax` | nombres | non | 0 à 45 | Fenêtre de grossesse |
| `ageMinMois`, `ageMaxMois` | nombres | non | 0 à 60 | Fenêtre d'âge de l'enfant |
| `aliments` | liste de chaînes | non | | Aliments conseillés (mil, niébé, moringa…) |
| `aEviter` | liste de chaînes | non | | À éviter ou limiter |
| `langue`, `icone`, `ordre`, `publie` | | non | comme `Conseil` | |

#### 4.5.6 FaqEntry

**Collection `faqentries` — Statut : Disponible.** Question-réponse **validée** de l'assistant santé. L'assistant ne rédige jamais : il renvoie l'entrée la plus proche de la question.

| Champ | Type | Oblig. | Règles | Description |
|---|---|---|---|---|
| `code` | chaîne | oui | unique, 2 à 60 car. | Ex. `cpn-combien` |
| `question` | chaîne | oui | 300 car. max | Formulation principale |
| `variantes` | liste de chaînes | non | 30 au plus | Autres formulations (améliorent la recherche) |
| `reponse` | chaîne | oui | 3 000 car. max | Réponse renvoyée telle quelle |
| `categorie` | chaîne | oui | `grossesse`, `accouchement`, `bebe`, `vaccination`, `nutrition`, `planning_familial`, `hygiene`, `general` | |
| `langue` | chaîne | non | défaut `fr` | Langue d'origine |
| `valideePar` | chaîne | non | 120 car. max | Professionnel de santé qui a validé ; vide = à valider |
| `ordre`, `publie` | | non | | |
| `embeddings` | liste de vecteurs | non | `select: false` | Un vecteur par formulation |
| `embeddingsCle` | chaîne | non | `select: false` | Modèle + empreinte du texte ; un changement déclenche le recalcul |
| `traductions` | dictionnaire langue → `{ question, variantes, reponse }` | non | clés `fr`, `ha`, `dje` | Traductions saisies dans l'admin web |
| `embeddingsTraductions` | dictionnaire | non | `select: false` | Vecteurs de chaque traduction |

Fonctionnement de la recherche (`services/assistant.service.ts`) :

```mermaid
flowchart LR
  Q["Question de la femme"] --> D{"Mot de danger ?"}
  D -- oui --> U["urgence: true<br/>message + bouton d'alerte"]
  Q --> E["Vecteur de la question<br/>multilingual-e5-small<br/>calculé sur le VPS"]
  E --> S["Similarité cosinus<br/>+ bonus de mots-clés"]
  S --> T{"Score au-dessus<br/>du seuil ?"}
  T -- oui --> R["statut: repondu<br/>réponse validée"]
  T -- non --> I["statut: inconnu<br/>orientation vers l'agent"]
```

Sans le modèle (tests, `ASSISTANT_SEMANTIC=off`, échec de chargement), la recherche se fait par mots-clés seulement.

#### 4.5.7 AssistantReglage

**Collection `assistantreglages` — Statut : Disponible.** Réglages de l'assistant pour une langue.

| Champ | Type | Oblig. | Règles | Description |
|---|---|---|---|---|
| `langue` | chaîne | oui | unique, `fr`, `ha`, `dje` | |
| `actif` | booléen | non | défaut `false` ; le français est toujours actif | Langue proposée dans l'app |
| `nom` | chaîne | non | 60 car. max | Nom de l'assistant dans cette langue |
| `intro` | chaîne | non | 600 car. max | Avertissement en haut de l'écran |
| `messageInconnu` | chaîne | non | 600 car. max | Réponse quand aucune question ne correspond |
| `messageUrgence` | chaîne | non | 600 car. max | Message en cas de signe de danger |
| `motsDanger` | liste de chaînes | non | 100 au plus, 80 car. chacun | Mots de danger propres à la langue |
| `voix` | chaîne | non | code BCP 47, ex. `ha-NG` | Voix de synthèse du téléphone |
| `vitesse` | nombre | non | 0,2 à 1 | Vitesse de lecture |

Les mots de danger sont comparés après normalisation : minuscules, sans accents, lettres hausa et zarma ramenées à leur forme simple (ɓ → b, ɗ → d, ƙ → k, ŋ → n).

#### 4.5.8 TabGuide

**Collection `tabguides` — Statut : Disponible.** Explication « Comment ça marche ? » d'un écran de l'app, dans une langue.

| Champ | Type | Oblig. | Règles | Description |
|---|---|---|---|---|
| `onglet` | chaîne | oui | `accueil`, `cpn`, `vaccins`, `contractions`, `plus`, `signalement` | Écran |
| `langue` | chaîne | oui | `fr`, `ha`, `dje` | |
| `texte` | chaîne | non | 3 000 car. max | Lu par la voix de synthèse |
| `audio` | `{ fichier, mime, taille, duree }` | non | fichier dans `VOICE_DIR/guides` | Vraie voix enregistrée |
| `publie` | booléen | non | défaut `false` | Une traduction n'est utilisée qu'une fois publiée |
| `modifiePar` | ObjectId → `User` | non | | Dernier admin qui l'a modifiée |

**Index** : unique sur `(onglet, langue)`. Le texte français par défaut est dans le code (`GUIDE_TABS`, `services/tabGuide.service.ts`) ; un document le remplace ou le traduit.

### 4.6 Communication et pilotage

#### 4.6.1 Notification

**Collection `notifications` — Statut : Disponible.** Notification destinée à une femme, produite par l'API et récupérée par l'app (sans Firebase).

| Champ | Type | Oblig. | Règles | Description |
|---|---|---|---|---|
| `user` | ObjectId → `User` | oui | | Destinataire (retiré des réponses) |
| `type` | chaîne | oui | `rappel`, `alerte`, `message`, `conseil` | |
| `titre` | chaîne | oui | 120 car. max | |
| `corps` | chaîne | oui | 500 car. max | |
| `lien.ecran`, `lien.ref` | chaînes | non | `enfant`, `planification`, `cpn`, `alertes`, `conseils` | Écran à ouvrir dans l'app |
| `cle` | chaîne | non | unique par femme | Dédoublonnage (retirée des réponses) |
| `lu` | booléen | non | défaut `false` | |
| `date` | date | non | défaut maintenant | |

**Index** : `(user, date)` ; `cle` ; `(user, cle)` unique quand `cle` existe ; `notification_ttl` sur `date` (**90 jours**).

#### 4.6.2 AssistantQuestion

**Collection `assistantquestions` — Statut : Disponible.** Question posée à l'assistant, gardée **sans aucun lien avec le compte** pour améliorer la base de questions-réponses.

| Champ | Type | Description |
|---|---|---|
| `question` | chaîne, 500 car. max | Texte de la question |
| `langue` | chaîne | Langue |
| `statut` | `repondu`, `inconnu` | Résultat |
| `urgence` | booléen | Un signe de danger a été détecté |
| `faq` | ObjectId → `FaqEntry` | Réponse trouvée |
| `score` | nombre | Score de similarité |
| `methode` | `semantique`, `lexicale` | Méthode de recherche utilisée |
| `utile` | booléen | Avis de la femme |
| `date` | date | |

**Index** : `(statut, date)` ; `assistant_ttl` sur `date` (**1 an**). Comme elle n'est reliée à personne, cette collection n'est pas touchée par la suppression de compte ; la politique de confidentialité le dit.

#### 4.6.3 Zone

**Collection `zones` — Statut : Disponible.** Arbre géré par les admins : région › département › commune › quartier, plus les structures de santé.

| Champ | Type | Oblig. | Règles | Description |
|---|---|---|---|---|
| `nom` | chaîne | oui | 120 car. max | |
| `type` | chaîne | oui | `region`, `departement`, `commune`, `quartier`, `structure` | `structure` = établissement de santé, feuille de l'arbre, sans compte rattaché |
| `parent` | ObjectId → `Zone` | non | indexé | Zone parente |
| `actif` | booléen | non | défaut `true` | Une zone sous une zone désactivée l'est aussi |
| `codeDhis2` | chaîne | non | unique si présent, 50 car. max | Unité d'organisation du DHIS2 national |

**Index** : `code_dhis2_unique` ; `(parent, nom)` unique, sans tenir compte des accents ni des majuscules (deux zones sœurs ne portent pas le même nom).

**Règles** : seule une zone vide (sans sous-zone ni compte) peut être supprimée. Renommer ou déplacer une zone réécrit le `secteur` des comptes rattachés. En FHIR, chaque zone est publiée comme `Location` + `Organization` (annuaire IHE mCSD).

### 4.7 Conservation et suppression

**Statut : Disponible.** Ces règles appliquent les promesses de la politique de confidentialité (`website/confidentialite.html`) et du registre des traitements (`docs/registre-traitements.md`).

| Donnée | Durée | Mécanisme |
|---|---|---|
| Code de connexion (`LoginChallenge`) | 10 min | Index TTL |
| Lien de mot de passe (`PasswordReset`) | 30 min ou 72 h | Index TTL |
| Notifications | 90 jours | Index TTL |
| Messages vocaux | 1 an | Tâche planifiée du matin et du soir |
| Questions de l'assistant (anonymes) | 1 an | Index TTL |
| Journal d'audit | 2 ans | Index TTL |
| Compte de bénéficiaire sans connexion | 3 ans, puis avertissement, puis suppression 30 jours après | Tâche planifiée (`services/inactivity.service.ts`) |
| Sauvegardes sur le VPS | 14 dernières | Script de sauvegarde |
| Copies chiffrées hors site | Règle de cycle de vie du stockage | Prévu |

**Suppression d'un compte.** `deleteUserAndData()` (`services/userData.service.ts`) sert à la suppression depuis l'app (`DELETE /auth/me`) comme depuis l'admin web (`DELETE /admin/users/:id`). Elle supprime :

- la grossesse, les enfants, les doses de vaccin, les séances de contractions, les alertes, les méthodes de PF ;
- les suivis dont la personne est la bénéficiaire ;
- les codes de connexion, les liens de mot de passe et les notifications ;
- les messages vocaux, **documents et fichiers audio**.

Si le compte est celui d'un agent, ses bénéficiaires, alertes, suivis et messages vocaux perdent seulement la référence à l'agent (`$unset relais`). Le compte `User` est supprimé en dernier.

**Règle pour les développeurs** : toute nouvelle collection qui contient des données d'une personne doit être ajoutée à cette fonction.

---

## 5. Référence de l'API

**Statut : Disponible**, sauf mention contraire. Cette section décrit chaque route : qui peut l'appeler, ce qu'elle reçoit, ce qu'elle renvoie et ses erreurs propres. Les erreurs communes (401 jeton absent ou invalide, 403 mauvais rôle, 422 champ invalide, 429 trop de requêtes, 500) ne sont pas répétées : voir [3.5](#35-contrat-derreur).

**Comment lire les fiches**

| Colonne ou mention | Signification |
|---|---|
| **Accès** | `public` (sans compte), `connectée` (tout compte, 🔒), `user`, `relais` ou `admin` (rôle exigé) |
| **Limite** | Limiteur de débit propre à la route (voir [3.7](#37-limitation-de-débit)) ; sinon seule la limite générale (300 requêtes / 15 min / IP) s'applique |
| **Journal** | Action enregistrée dans le journal d'audit |
| `champ?` | Champ facultatif |

Les routes sont écrites sans le préfixe `/api`.

#### Comment un écran appelle l'API

Chaque fiche de cette section se termine par les **écrans qui utilisent ces routes** : application mobile, admin web (équipe) et espace agent. Pour chaque écran : une capture, son rôle, son déroulement pas à pas, les routes appelées et, quand c'est utile, un extrait du code.

Les deux clients suivent toujours le même chemin pour parler à l'API.

**Application mobile (Flutter)** : l'écran ne parle qu'à son *provider*, qui appelle un *repository*, qui seul utilise `ApiClient` (jeton, erreurs typées). Exemple, le calendrier vaccinal d'un enfant :

```dart
// lib/features/enfant/providers/enfant_provider.dart
Future<void> loadCalendar(String childId) async {
  _loadingCalendars.add(childId);
  errorMessage = null;
  notifyListeners();                       // l'écran affiche le squelette de chargement
  try {
    _calendars[childId] = await _repository.fetchCalendar(childId);
  } on AppException catch (e) {
    errorMessage = e.message;              // message de l'API, affiché tel quel
  } finally {
    _loadingCalendars.remove(childId);
    notifyListeners();
  }
}

// lib/features/enfant/data/enfant_repository.dart
Future<List<VaccineEntryModel>> fetchCalendar(String childId) async {
  final response = await _apiClient.get(
    ApiEndpoints.vaccination.calendrier,   // GET /vaccinations/calendrier
    queryParameters: {'enfant': childId},
  );
  return (response.data as List)
      .map((e) => VaccineEntryModel.fromJson(e as Map<String, dynamic>))
      .toList();
}
```

**Admin web et espace agent (React)** : une page charge ses données avec `useApi()` et envoie ses modifications avec `api()` (`src/api/client.ts`), qui joint le jeton et transforme `{ message, errors }` en `ApiError` :

```tsx
// admin-web/src/pages/IndicatorsPage.tsx
const data = useApi((signal) => api<Indicators>('/admin/indicateurs', { query, signal }), key);
```

Les captures de l'admin web et de l'espace agent ont été prises sur la démo locale (`npm run dev:memory`), avec des comptes et des données fictifs. Celles de l'application viennent d'un téléphone, en mode débogage.

### 5.1 Compte et connexion — `/auth`

Fichiers : `routes/auth.routes.ts`, `controllers/auth.controller.ts`, `services/auth.service.ts`, `services/twoFactor.service.ts`, `services/passwordReset.service.ts`.

| Méthode | Route | Accès | Limite | Rôle de la route |
|---|---|---|---|---|
| POST | `/auth/register` | public | register | Inscription d'une bénéficiaire |
| POST | `/auth/login` | public | login | Connexion (étape 1) |
| POST | `/auth/login/verify` | public | loginCode | Code reçu par e-mail (étape 2) |
| POST | `/auth/login/resend` | public | loginCode | Nouveau code |
| POST | `/auth/password/forgot` | public | passwordReset | Demande de lien |
| POST | `/auth/password/reset` | public | login | Nouveau mot de passe depuis le lien |
| GET | `/auth/me` | connectée | | Profil |
| PATCH | `/auth/me` | connectée | login si `currentPassword` | Modifier le profil |
| POST | `/auth/me/consentement` | connectée | | Donner l'accord au traitement des données |
| GET | `/auth/me/agent` | connectée | | Agent qui suit la femme |
| POST | `/auth/me/password` | connectée | login | Changer de mot de passe |
| DELETE | `/auth/me` | connectée | login | Supprimer le compte et toutes ses données |

#### POST /auth/register

Crée un compte de bénéficiaire (rôle `user`) et la connecte.

| Champ | Type | Règle |
|---|---|---|
| `name` | chaîne | obligatoire, 100 car. max |
| `phone` | chaîne | obligatoire, numéro nigérien ; normalisé en `+227XXXXXXXX` (`91 00 00 01`, `+227 91000001` acceptés) |
| `password` | chaîne | 6 à 128 caractères |
| `consentement` | booléen | doit valoir exactement `true` |
| `email?` | chaîne | e-mail valide, mis en minuscules |
| `birthDate?` | date ISO | pas dans le futur |

```http
POST /api/auth/register
Content-Type: application/json

{ "name": "Fatouma Issa", "phone": "91 00 00 01", "password": "••••••", "consentement": true }
```

**Réponse 201** : `{ "token": "<JWT>", "user": { …PublicUser } }`. Un accord `inscription` (mode `application`) est ajouté au journal du compte.

**Erreurs** : 409 « Un compte existe déjà avec ce numéro de téléphone. » (ou avec cet e-mail) ; 422 sur `consentement` si l'accord manque.

#### POST /auth/login

| Champ | Règle |
|---|---|
| `phone` | obligatoire si `email` est absent (application mobile) |
| `email?` | connexion par e-mail (admin web) |
| `password` | obligatoire |

**Réponse 200**, deux formes :

- bénéficiaire, ou agent sans e-mail : `{ "token": "<JWT>", "user": { … } }` ;
- admin, ou agent avec e-mail (double authentification) : un code à 6 chiffres part par e-mail et la réponse est

```json
{ "mfaRequired": true, "challengeToken": "<jeton opaque>", "email": "a•••@exemple.ne",
  "expiresAt": "2026-12-24T10:10:00.000Z", "resendIn": 60 }
```

**Erreurs** : 401 « Identifiants invalides. » (même message que le compte existe ou non) ; 403 compte désactivé ; 503 si l'e-mail ne peut pas partir en production. Chaque échec de connexion d'un admin ou d'un agent est journalisé (`auth.login.failed`).

#### POST /auth/login/verify et /auth/login/resend

| Route | Corps | Réponse 200 |
|---|---|---|
| `/login/verify` | `{ challengeToken, code }` (6 chiffres ; les espaces sont retirés) | `{ token, user }` |
| `/login/resend` | `{ challengeToken }` | `{ email, expiresAt, resendIn }` |

**Erreurs** : 401 connexion expirée (10 min) ou annulée ; 422 « Code incorrect. » avec le nombre d'essais restants (5 au plus) ; 429 renvoi demandé trop tôt ; 401 « Trop de codes demandés. Reconnectez-vous. »

#### POST /auth/password/forgot et /auth/password/reset

| Route | Corps | Réponse 200 |
|---|---|---|
| `/password/forgot` | `{ email }` | `{ message }`, **toujours le même**, que le compte existe ou non |
| `/password/reset` | `{ token, newPassword }` | `{ message, role, invitation }` |

Le lien envoyé est `${WEB_APP_URL}/reinitialiser-mot-de-passe#<jeton>` (30 min) ; un seul lien par compte toutes les 2 minutes. Après le changement, `tokenVersion` augmente (toutes les sessions sont fermées) et les codes en attente sont effacés. La route ne connecte pas : `role` et `invitation` servent à la page web pour dire où se connecter (l'app pour `user`, l'admin web sinon).

**Erreur** : 400 « Ce lien n'est plus valable. Demandez-en un nouveau. »

#### GET et PATCH /auth/me

`GET` renvoie le `PublicUser` (voir [4.3.1](#431-user)).

`PATCH` accepte :

| Champ | Règle |
|---|---|
| `name?` | non vide, 100 car. max |
| `email?` | e-mail valide ; `null` ou `""` l'efface (impossible pour un agent ou un admin) |
| `birthDate?` | date ; `null` ou `""` l'efface |
| `partageRelais?` | booléen strict ; ajoute `partage` ou `retrait_partage` au journal des accords |
| `notificationsActives?` | booléen strict |
| `currentPassword?` | obligatoire si l'e-mail change |

**Erreurs** : 422 sur `currentPassword` (absent ou faux) ; 422 sur `email` pour un agent ou un admin ; 409 e-mail déjà pris.

#### Autres routes du compte

| Route | Corps | Réponse | Erreurs propres |
|---|---|---|---|
| POST `/auth/me/consentement` | `{ consentement: true }` | 200, `PublicUser` | 422 si l'accord manque |
| GET `/auth/me/agent` | — | 200, `{ name, phone }` ou `null` | |
| POST `/auth/me/password` | `{ currentPassword, newPassword }` | 200, `{ token, user }` : un **nouveau jeton**, l'ancien ne marche plus | 422 « Mot de passe actuel incorrect. » |
| DELETE `/auth/me` | `{ password }` | 204 | 422 mot de passe incorrect |

`DELETE /auth/me` appelle `deleteUserAndData()` (voir [4.7](#47-conservation-et-suppression)) : c'est la suppression promise par `website/suppression-compte.html`.

#### Écrans concernés

##### Écran « Connexion » — application mobile

![Écran « Connexion » de l'application](captures/mobile/mobile-connexion.png)

| | |
|---|---|
| **Fichier** | `lib/view/sign_in_page.dart` |
| **Accès** | Écran d'accueil hors connexion › « Se connecter » |
| **Routes** | `POST /auth/login` |

**À quoi il sert** : connecter une bénéficiaire avec son numéro de téléphone et son mot de passe.

**Déroulement**
1. Sous « Bienvenue — Connectez-vous à votre compte », la femme saisit son numéro de téléphone (indicatif +227 du Niger proposé par défaut, avec le drapeau) et son mot de passe ; l'œil affiche ou masque le mot de passe.
2. « Se connecter » appelle `AuthProvider.login()`. En cas de succès, le jeton est rangé dans le stockage sécurisé du téléphone et `main.dart` affiche l'écran suivant (DDR, mot de passe imposé, accord ou accueil).
3. Un mauvais mot de passe affiche « Identifiants invalides. » dans un bandeau ; un champ mal rempli affiche l'erreur sous le champ.
4. « Mot de passe oublié ? » explique que la réinitialisation se fait auprès de l'agent communautaire ou de l'équipe (le lien par e-mail est réservé aux comptes avec e-mail).
5. Un compte d'agent ou d'admin reçoit un message : ces comptes se connectent sur le site d'administration.
6. « Vous n'avez pas de compte ? S'inscrire » ouvre l'inscription.

```dart
// lib/features/auth/data/auth_repository.dart
Future<UserModel> login({required String phone, required String password}) async {
  final response = await _apiClient.post(
    ApiEndpoints.auth.login,
    data: {'phone': phone, 'password': password},
  );
  return _storeSession(response.data);   // jeton → flutter_secure_storage
}
```

##### Écran « Inscription » — application mobile

![Écran « Inscription » de l'application](captures/mobile/mobile-inscription.png)

| | |
|---|---|
| **Fichier** | `lib/view/sign_up_page.dart` |
| **Routes** | `POST /auth/register` |

**À quoi il sert** : créer son compte seule, sans agent.

**Déroulement**
1. Sous « Inscription — Créer votre compte » : nom au complet, date de naissance, numéro de téléphone (+227), mot de passe et confirmation ; l'application vérifie que les deux mots de passe correspondent.
2. La case d'accord est **obligatoire** : « J'accepte que mes informations de santé (grossesse, enfants, planification familiale, signes inquiétants) soient enregistrées pour mon suivi, comme expliqué dans la politique de confidentialité (lahiyarouwadayaro.com/confidentialite). Je peux supprimer mon compte et toutes mes données à tout moment. » Sans elle, l'API répond 422 sur `consentement`.
3. « S'inscrire » envoie le formulaire.
4. Un numéro déjà inscrit renvoie 409, affiché dans le bandeau.
5. Une fois inscrite, la femme est connectée et arrive sur l'écran de la date des dernières règles.

##### Écrans « Mot de passe » et « Accord » — application mobile

![Écran « Mot de passe » (le même écran sert au changement imposé)](captures/mobile/mobile-mot-de-passe.png)

![Écran « Vos données de santé » (accord)](captures/mobile/mobile-accord.png)

| | |
|---|---|
| **Fichiers** | `lib/features/auth/screens/change_password_page.dart` (`forced: true`), `lib/features/auth/screens/consent_page.dart` |
| **Routes** | `POST /auth/me/password`, `POST /auth/me/consentement` |

**Mot de passe** (Mon espace › Mot de passe) : mot de passe actuel, nouveau mot de passe (« Au moins 6 caractères. »), confirmation, puis « Changer le mot de passe ». L'API renvoie un **nouveau jeton**, enregistré aussitôt : les autres appareils sont déconnectés.

Le même écran et l'écran d'accord sont aussi deux « portes » que `main.dart` affiche à la place de tout le reste :

1. **Mot de passe imposé** (titre « Choisissez votre mot de passe », sans retour possible) quand `mustChangePassword` vaut `true` (compte créé par un agent ou un admin avec un mot de passe provisoire). La femme ne peut que changer son mot de passe ou se déconnecter.
2. **Accord** quand `consentementRequis` vaut `true` (compte créé avant que l'accord soit demandé, ou par un admin). Le texte explique quelles données sont traitées ; « J'accepte » enregistre l'accord, « Se déconnecter » ferme la session.

##### Écran « Mon espace » (onglet Plus) — application mobile

![Écran « Mon espace »](captures/mobile/mobile-mon-espace.png)

| | |
|---|---|
| **Fichier** | `lib/view/plus_page.dart` |
| **Accès** | 5ᵉ onglet (trois points) |
| **Routes** | `PATCH /auth/me` (interrupteur des rappels) ; les rubriques ouvrent les autres écrans |

**À quoi il sert** : regrouper tout ce qui n'est pas dans les quatre premiers onglets.

En haut : « Bonjour <prénom> 👋 — Mon espace », le haut-parleur d'explication, la cloche des notifications avec le nombre de non lues, puis la carte **Mon profil** (« Gérez vos informations personnelles »).

| Rubrique | Contenu |
|---|---|
| Mon compte | Mes informations, Mot de passe, interrupteur « Rappels sur le téléphone — CPN, vaccins et planification familiale » (`notificationsActives`) |
| Mon suivi | Assistant santé, Mes rappels (avec le décompte, par exemple « 10 en retard · 11 au total »), Mes enfants, Planification familiale, Nutrition |
| Santé & assistance | Centres de santé, numéros utiles, signes de danger |
| Paramètres | Langue de lecture, apparence (clair, sombre, système), confidentialité |
| À propos | Conditions d'utilisation, politique de confidentialité, déconnexion (avec confirmation) |

Le haut-parleur en haut de l'écran lit l'explication « Comment ça marche ? » (voir [5.7](#57-conseils-nutrition-et-explications-des-écrans)).

##### Menu latéral — application mobile

![Menu latéral, ouvert depuis le bouton ☰ de l'accueil](captures/mobile/mobile-menu.png)

| | |
|---|---|
| **Fichier** | `lib/widgets/drawer_widegt.dart` |
| **Accès** | Bouton ☰ en haut de l'accueil |
| **Routes** | aucune directement ; chaque entrée ouvre un écran ou une fenêtre |

**Contenu**
1. **Sécurité** : « Signes de danger — Situations nécessitant une attention » (écran de la section 5.6) et « Urgence / Besoin d'aide — Contacts et assistance rapide » (fenêtre des numéros d'urgence, `lib/widgets/emergency_sheet.dart`).
2. **Paramètres** : Paramètres, **Langue** (Français, Hausa, Zarma : langue de lecture des contenus, voir 5.7) et **Apparence** (clair, sombre ou système).
3. La carte « Prenez soin de vous », puis le nom de l'application, « Powered by SAHELCONNECT » et le numéro de version.

##### Écrans « Mes informations » et « Confidentialité » — application mobile

![Écran « Mes informations » (numéros masqués pour ce document)](captures/mobile/mobile-profil.png)

![Écran « Confidentialité »](captures/mobile/mobile-confidentialite.png)

| | |
|---|---|
| **Fichiers** | `lib/features/auth/screens/profile_page.dart`, `lib/features/auth/screens/privacy_page.dart` |
| **Routes** | `GET`, `PATCH`, `DELETE /auth/me` ; `GET /auth/me/agent` |

**Mes informations**
1. Nom complet, téléphone (l'identifiant, affiché mais non modifiable), e-mail (facultatif), date de naissance (facultative, effaçable avec la croix), puis « Enregistrer ». Le champ « Mot de passe actuel » n'apparaît que si l'e-mail change, parce que l'API l'exige alors.
2. **Mon agent communautaire** : son nom et son téléphone (`GET /auth/me/agent`), ou « Aucun agent ne vous suit pour l'instant. »
3. **Sécurité et confidentialité** : « Changer mon mot de passe » et « Partage avec mon agent, suppression du compte », qui ouvre l'écran Confidentialité.

**Confidentialité**
1. **Partage avec mon agent communautaire** : l'interrupteur « Partager mon suivi avec <nom de l'agent> » écrit `partageRelais` ; l'API ajoute `partage` ou `retrait_partage` au journal des accords. Le texte explique : « Avec votre accord, votre agent voit votre semaine de grossesse, votre méthode de planification familiale et vos rendez-vous (CPN, vaccins)… Il ne voit jamais vos notes ni vos contractions. Vous pouvez changer d'avis à tout moment. » Le retrait demande une confirmation qui explique ce que l'agent ne verra plus.
2. **Mes données** : le lien vers la politique de confidentialité.
3. « Supprimer mon compte et mes données » demande le mot de passe, puis une seconde confirmation (« J'ai compris, je veux tout supprimer ») ; l'API supprime tout (voir [4.7](#47-conservation-et-suppression)) et l'application revient à l'accueil hors connexion.

##### Écrans de connexion — admin web et espace agent

![Écran « Connexion » du site d'administration](captures/web/web-connexion.png)

![Écran « Code de vérification »](captures/web/web-code.png)

| | |
|---|---|
| **Fichier** | `admin-web/src/pages/LoginPage.tsx` |
| **Routes** | `POST /auth/login`, `/auth/login/verify`, `/auth/login/resend` |

**Déroulement**
1. L'admin ou l'agent saisit son e-mail (ou son téléphone) et son mot de passe.
2. L'API envoie un code à 6 chiffres par e-mail et renvoie un `challengeToken` ; l'écran « Code de vérification » affiche l'adresse masquée (`ad***@…`) et la durée de validité (10 minutes).
3. « Renvoyer le code » reste grisé 60 secondes (`resendIn`). « Retour » revient au mot de passe.
4. Le bon code donne le jeton, rangé dans `sessionStorage` (il disparaît à la fermeture de l'onglet). Le site affiche alors l'arbre de pages de l'admin ou celui de l'agent, selon le rôle.
5. Une connexion qui renvoie directement un jeton (compte de bénéficiaire) est refusée : ce site n'est pas pour elles.

##### Écrans « Mot de passe oublié » et « Mon compte » — admin web et espace agent

![Écran « Mot de passe oublié »](captures/web/web-mot-de-passe-oublie.png)

![Écran « Mon compte »](captures/web/admin-mon-compte.png)

| | |
|---|---|
| **Fichiers** | `admin-web/src/pages/PasswordResetPages.tsx`, `admin-web/src/pages/AccountPage.tsx` |
| **Routes** | `POST /auth/password/forgot`, `POST /auth/password/reset`, `POST /auth/me/password` |

1. **Mot de passe oublié** : l'e-mail saisi déclenche l'envoi d'un lien ; le message affiché est toujours le même, que le compte existe ou non.
2. **Choisir un mot de passe** (`/reinitialiser-mot-de-passe` et `/definir-mot-de-passe` pour une invitation) : la page lit le jeton dans `#…` puis l'efface de l'adresse (`history.replaceState`) avant d'envoyer le nouveau mot de passe ; elle indique ensuite où se connecter.
3. **Mon compte** : changement de son propre mot de passe ; le nouveau jeton renvoyé par l'API remplace l'ancien (`updateSession()`).

### 5.2 Grossesse et CPN — `/grossesse`

Accès : **connectée** (en pratique, la bénéficiaire). Toutes les données sont filtrées sur le compte appelant.

| Méthode | Route | Corps | Réponse |
|---|---|---|---|
| GET | `/grossesse` | — | 200, grossesse en cours ou `null` |
| PUT | `/grossesse` | `{ ddr }` | **201** si créée, **200** si la DDR est corrigée |
| POST | `/grossesse/terminer` | `{ dateAccouchement }` | 200, grossesse terminée |
| GET | `/grossesse/cpn` | — | 200, calendrier des CPN |
| PUT | `/grossesse/cpn/:numero` | `{ effectuee, date?, notes? }` | 200, la CPN mise à jour |

Règles : `ddr` pas dans le futur et au plus 44 semaines en arrière ; `numero` de 1 à 20 ; `effectuee` booléen strict ; `notes` 1 000 car. max.

Grossesse renvoyée :

```json
{ "id": "…", "ddr": "2026-06-01T00:00:00.000Z", "status": "en_cours", "dateAccouchement": null,
  "termePrevu": "2027-03-08T00:00:00.000Z", "semaine": 29, "jour": 3, "joursRestants": 74, "trimestre": 3 }
```

Une CPN : `{ numero, titre, periode, examens[], aApporter[], fenetre: { debut, fin } | null, statut, effectueeLe, notes }`.

**Erreurs** : 404 « Aucune grossesse en cours. » ; 404 « CPN n introuvable. »

#### Écrans concernés

##### Écran « Date des dernières règles » — application mobile

![Écran « Date des dernières règles »](captures/mobile/mobile-ddr.png)

| | |
|---|---|
| **Fichier** | `lib/view/ddr_page.dart` |
| **Accès** | Affiché après la connexion tant qu'aucune grossesse n'existe (sauf « Plus tard ») ; aussi depuis l'accueil (« Renseigner la date ») |
| **Routes** | `PUT /grossesse` |

**Déroulement**
1. « Indiquez le premier jour de vos dernières règles. » La femme choisit la date dans un calendrier (au plus 44 semaines en arrière, jamais dans le futur).
2. Un encadré affiche aussitôt l'âge de la grossesse (« 8 SA + 0 j ») et le terme estimé : « Avec cette date, le terme est estimé au 6 août 2027. Votre professionnel de santé pourra l'ajuster après l'échographie. »
3. « Plus tard », en haut à droite, permet d'aller à l'accueil sans grossesse ; l'accueil propose ensuite « Renseigner la date ».
4. « Enregistrer » envoie la date ; aujourd'hui est envoyé comme l'instant présent et non comme minuit UTC, sinon l'API croirait à une date future juste après minuit au Niger (`Dates.toApiDate`).

```dart
// lib/features/grossesse/data/grossesse_repository.dart
Future<PregnancyModel> setDdr(DateTime ddr) async {
  final response = await _apiClient.put(
    ApiEndpoints.grossesse.current,              // PUT /grossesse
    data: {'ddr': Dates.toApiDate(ddr)},
  );
  return PregnancyModel.fromJson(response.data as Map<String, dynamic>);
}
```

##### Écran « Accueil » — application mobile

![Écran « Accueil »](captures/mobile/mobile-accueil.png)

| | |
|---|---|
| **Fichier** | `lib/view/accueil_page.dart` (dans `lib/view/home_page.dart`) |
| **Accès** | 1ᵉʳ onglet (maison) |
| **Routes** | `GET /grossesse`, `GET /grossesse/cpn`, `GET /vaccinations/calendrier`, `GET /rappels?horizon=60`, `GET /conseils`, `GET /notifications` |

**À quoi il sert** : donner l'essentiel dès l'ouverture.

**Contenu, de haut en bas**
1. Le menu ☰, « Bonjour, <prénom> » et la date, le haut-parleur d'explication et la **cloche** des notifications (avec le nombre de non lues).
2. La carte de grossesse : « Vous êtes à 9 SA + 5 j », le trimestre, une barre de progression (« 23 % du parcours »), le terme (« Terme : 25/07/2027 — Encore 31 semaines ») et la taille du bébé (« 2,9 cm · 3 g »). Sans grossesse, un bouton « Renseigner la date ».
3. La carte « Une question sur votre santé ? — L'assistant répond avec des conseils validés, et peut vous les lire à voix haute », qui ouvre l'assistant.
4. **Suivi de grossesse** : trois cases **Bébé** (sa croissance), **Maman** (votre santé : progression de la grossesse et changements de la semaine), **Conseils** (pour vous).
5. **Prochaine CPN** (« CPN 2 — Dans 30 jours », avec la date) et **Prochain vaccin** de la maman (nom, dose et moment prévu).
6. **Mes rappels** : les rappels unifiés (CPN, PF, vaccins des enfants, par exemple « Pentavalent Dose 2 — Aliou », pastille « En retard »), avec « Tout voir (11) » vers l'écran des rappels.
7. Le conseil du jour (`ConseilProvider.conseilDuJour`).

Tirer vers le bas recharge toutes ces données.

##### Écran « Suivi de grossesse » (Bébé, Maman, Conseils) — application mobile

![Onglet « Bébé »](captures/mobile/mobile-suivi-bebe.png)

![Onglet « Maman »](captures/mobile/mobile-suivi-maman.png)

![Onglet « Conseils »](captures/mobile/mobile-suivi-conseils.png)

| | |
|---|---|
| **Fichier** | `lib/view/tab_bar_page.dart` (`MatherInfoPage`), `lib/widgets/tab_conseils_widget.dart` |
| **Accès** | Accueil › cases Bébé, Maman ou Conseils |
| **Routes** | `GET /grossesse` (semaine), `GET /conseils?langue=` |

**À quoi il sert** : expliquer, semaine après semaine, ce qui se passe pour le bébé et pour la maman. Le sélecteur de langue (« FR ») est en haut à droite.

1. **Bébé** : la semaine (« 9 SA + 5 j »), une illustration et une comparaison (« De la taille d'une cerise »), le poids et la taille moyens, « Développement cette semaine » et « À savoir » (chaque bébé grandit à son rythme). Ces textes sont dans l'application, choisis d'après la semaine calculée par l'API.
2. **Maman** : « Votre progression » en anneau (trimestre, semaine, pourcentage du parcours), puis « Les changements cette semaine ».
3. **Conseils** : « Conseils de la semaine », les conseils publiés par l'équipe pour cette semaine de grossesse (`GET /conseils`), dans la langue choisie, avec leur icône.

Chaque bloc a un bouton **Écouter** qui lit le texte à voix haute.

##### Écran « Calendrier des CPN » — application mobile

![Écran « Calendrier des CPN »](captures/mobile/mobile-cpn.png)

| | |
|---|---|
| **Fichier** | `lib/view/cpn_page.dart` |
| **Accès** | 2ᵉ onglet (calendrier) |
| **Routes** | `GET /grossesse/cpn`, `PUT /grossesse/cpn/:numero` |

**Déroulement**
1. En haut, le bilan (« 8 consultations recommandées · 1 effectuée ») et « Voir les détails ».
2. Une frise avec une carte par consultation : CPN 1 (avant 12 semaines) à CPN 7 (38 – 40 semaines), puis CPN 8 après l'accouchement. Chaque carte donne sa période en semaines et son état : **✓ Effectuée** (vert), **Prochaine** (mise en avant, « Touchez pour le détail »), **en retard** (rouge), ou « À partir du 04/04/2027 » pour celles à venir.
3. Toucher une carte ouvre le détail : « Examens et soins », « À apporter », bouton d'écoute.
4. « Marquer comme effectuée » envoie `{ effectuee: true, date }` ; le statut et les rappels se mettent à jour.
5. Sans date des dernières règles, l'écran propose « Renseigner la date ».

### 5.3 Enfants — `/enfants`

Accès : **connectée**. Un enfant d'un autre compte donne 404.

| Méthode | Route | Corps | Réponse |
|---|---|---|---|
| GET | `/enfants` | — | 200, enfants du plus jeune au plus âgé |
| POST | `/enfants` | `{ prenom, dateNaissance, sexe?, poidsNaissanceGrammes? }` | 201, l'enfant |
| GET | `/enfants/:id` | — | 200 |
| PATCH | `/enfants/:id` | mêmes champs, tous facultatifs | 200 |
| DELETE | `/enfants/:id` | — | 204 ; ses doses de vaccin sont supprimées aussi |

Règles : `prenom` 100 car. max ; `dateNaissance` pas dans le futur ; `sexe` `F` ou `M` ; poids de 300 à 7 000 g. **Erreur** : 404 « Enfant introuvable. »

#### Écrans concernés

##### Écrans « Mes enfants », « Ajouter un enfant » et fiche de l'enfant — application mobile

![Écran « Mes enfants » sans enfant](captures/mobile/mobile-enfants-vide.png)

![Écran « Mes enfants »](captures/mobile/mobile-enfants.png)

![Fiche d'un enfant avec son calendrier vaccinal](captures/mobile/mobile-fiche-enfant.png)

![Formulaire « Ajouter un enfant »](captures/mobile/mobile-ajout-enfant.png)

| | |
|---|---|
| **Fichiers** | `lib/features/enfant/screens/enfants_page.dart`, `child_form_page.dart`, `enfant_detail_page.dart` |
| **Accès** | Plus › Mon suivi › Mes enfants |
| **Routes** | `GET`, `POST /enfants` ; `PATCH`, `DELETE /enfants/:id` ; `GET /vaccinations/calendrier?enfant=` ; `POST /vaccinations` ; `DELETE /vaccinations/:id` |

**Déroulement**
1. **Mes enfants** : un enfant par carte (prénom, « 4 mois · né le 1 août 2026 ») et le bouton **+ Ajouter**. Sans enfant : « Aucun enfant enregistré — Ajoutez votre enfant pour suivre son calendrier de vaccination et recevoir des rappels » et le bouton « Ajouter un enfant ».
2. **Formulaire « Ajouter un enfant »** : prénom (100 caractères au plus), date de naissance (« Choisir une date »), sexe facultatif (Fille ou Garçon), poids de naissance en grammes facultatif (300 à 7 000), puis « Ajouter ». Le même formulaire sert à « Modifier ».
3. **Fiche** : une carte avec l'âge, la date de naissance et le poids (« Né le 1 août 2026 · 2,50 kg ») et une barre de progression (« 6 vaccins reçus sur 20 · 10 en retard »), puis le **Carnet de vaccination**, calculé par l'API d'après la date de naissance : chaque vaccin avec son moment (« À la naissance », « 6 semaines ») et son état (**Reçu** le…, en retard, à venir).
4. Toucher un vaccin non reçu enregistre la dose à la date choisie ; « Annuler » retire une dose saisie par erreur (« Annuler ce vaccin ? ») et le vaccin redevient « non reçu ».
5. Le menu ⋮ propose **Modifier** et **Supprimer** ; la suppression (avec confirmation) efface l'enfant et ses doses, et les rappels de l'accueil sont rechargés.

```dart
// lib/features/enfant/data/enfant_repository.dart
Future<void> recordDose({required String childId, required String vaccinId, required DateTime date}) async {
  await _apiClient.post(
    ApiEndpoints.vaccination.records,        // POST /vaccinations
    data: {'vaccin': vaccinId, 'enfant': childId, 'date': Dates.toApiDate(date)},
  );
}
```

### 5.4 Vaccins et vaccinations — `/vaccins`, `/vaccinations`

Accès : **connectée**.

| Méthode | Route | Paramètres ou corps | Réponse |
|---|---|---|---|
| GET | `/vaccins` | `?cible=maman\|enfant` | 200, catalogue des vaccins actifs |
| GET | `/vaccinations` | `?enfant=<id>` | 200, doses enregistrées (maman sans paramètre) |
| GET | `/vaccinations/calendrier` | `?enfant=<id>` | 200, calendrier |
| POST | `/vaccinations` | `{ vaccin, date, enfant?, lieu?, notes? }` | 201, la dose |
| DELETE | `/vaccinations/:id` | — | 204 (dose saisie par erreur) |

Une ligne du calendrier :

```json
{ "vaccin": { "id": "…", "nom": "Pentavalent", "dose": "Dose 1", "moment": "6 semaines", "description": "…" },
  "datePrevue": "2026-10-26T00:00:00.000Z", "statut": "en_retard", "doseRecue": null }
```

`statut` vaut `fait`, `en_retard` ou `a_venir`. `datePrevue` est calculée d'après la naissance de l'enfant et `ageSemaines` ; elle vaut `null` pour la maman.

**Erreurs** : 422 « Vaccin inconnu. » ; 422 vaccin de maman saisi pour un enfant (ou l'inverse) ; 404 enfant ou dose introuvable.

#### Écrans concernés

##### Écran « Mes vaccins » — application mobile

![Écran « Mes vaccins »](captures/mobile/mobile-vaccins.png)

| | |
|---|---|
| **Fichier** | `lib/view/vaccin_page.dart` |
| **Accès** | 3ᵉ onglet, couleur verte |
| **Routes** | `GET /vaccinations/calendrier` (sans `enfant` : vaccins de la maman), `POST /vaccinations` |

**Déroulement**
1. Un en-tête vert (« Votre santé, notre priorité — Gardez un œil sur vos vaccins et rappels »), puis deux compteurs : **Effectué** et **À suivre**.
2. **Mon calendrier vaccinal** : les doses du vaccin antitétanique (Td) de la maman, chacune avec son moment (« Au moins 4 semaines après la dose 1 ») et son état (**Effectué**, reçu le…, ou **À venir**).
3. Toucher une dose à venir (« Touchez pour enregistrer la dose ») ouvre un calendrier pour choisir la date où elle a été reçue, puis l'enregistre.
4. En cas d'erreur réseau, « Réessayer ». Les vaccins des enfants sont sur la fiche de chaque enfant (5.3).

### 5.5 Contractions — `/contractions`

Accès : **connectée**.

| Méthode | Route | Corps | Réponse | Statut |
|---|---|---|---|---|
| POST | `/contractions` | `{ debut, fin, contractions: [{ debut, fin }] }` | 201, la séance | Disponible |
| GET | `/contractions` | — | 200, séances | Disponible (non affiché dans l'app) |
| DELETE | `/contractions/:id` | — | 204 | Disponible (non utilisé par l'app) |

Règles : 300 contractions au plus. **Erreurs** : 422 « La fin doit être après le début. » ; 404 « Séance introuvable. »

#### Écrans concernés

##### Écran « Contractions » — application mobile

![Écran « Contractions »](captures/mobile/mobile-contractions.png)

| | |
|---|---|
| **Fichier** | `lib/view/contraction_page.dart` |
| **Accès** | 4ᵉ onglet |
| **Routes** | `POST /contractions` (à la fin de la séance) |

**Déroulement**
1. En haut, « Contractions — Suivez vos contractions simplement », le haut-parleur d'explication et un bouton ⓘ d'aide ; puis l'état (« Prêt à commencer »).
2. Deux chronomètres : **durée de la contraction** en cours et temps **depuis le début du suivi** ; deux moyennes : **intervalle moyen** entre deux contractions et **durée moyenne**.
3. Le grand bouton « Commencer une contraction » démarre le chronomètre ; il devient « Terminer la contraction ».
4. Une fois la séance commencée, « Terminer » enregistre la séance (`debut`, `fin`, liste des contractions) et « Réinitialiser » repart de zéro.
5. « Signaler un signe inquiétant » ouvre l'écran de signalement (5.6). Une mention rappelle que « les mesures sont indicatives et ne remplacent pas l'avis d'un professionnel de santé ».

Le compteur fonctionne sans réseau ; seul l'enregistrement final appelle l'API.

### 5.6 Alertes — `/alertes`

Accès : **connectée**.

| Méthode | Route | Corps | Réponse |
|---|---|---|---|
| POST | `/alertes` | `{ signe, details? }` | 201, l'alerte, transmise à l'agent de la femme |
| GET | `/alertes` | — | 200, alertes de la femme (non affichées dans l'app : prévu) |
| POST | `/alertes/:id/vocal` | corps = l'audio ; `?duree=&langue=` | 201, `{ id, duree, date }` |

`signe` doit appartenir à `ALERT_SIGNS` (voir [4.4.6](#446-alert)) ; `details` 1 000 car. max. Une alerte renvoyée : `{ id, signe, details, statut, noteSuivi, createdAt }`.

Le vocal : limite `voice` (20 par heure et par compte), corps binaire de 2 Mo au plus, `Content-Type` audio de la liste autorisée et vérification des premiers octets du fichier (voir [6.1](#61-messages-vocaux)).

**Erreurs du vocal** : 404 alerte introuvable ; 409 « Un message vocal est déjà joint à cette alerte. » ; 413 fichier trop lourd ; 415 « Format audio non pris en charge. » ; 422 message vide.

#### Écrans concernés

##### Écrans « Signes de danger » et « Signaler un signe » — application mobile

![Écran « Signes de danger »](captures/mobile/mobile-signes-danger.png)

![Écran « Signaler un signe »](captures/mobile/mobile-signaler.png)

| | |
|---|---|
| **Fichiers** | `lib/features/alertes/screens/danger_signs_page.dart`, `SignalerSignePage` dans `lib/view/contraction_page.dart` |
| **Accès** | Plus › Santé & assistance › Signes de danger ; onglet Contractions ; assistant (en cas d'urgence) |
| **Routes** | `POST /alertes`, puis `POST /alertes/:id/vocal` |

**Déroulement**
1. **Signes de danger** : un encadré rouge « Un de ces signes ? N'attendez pas. Allez tout de suite au centre de santé le plus proche… l'équipe et votre agent communautaire seront prévenus pour vous rappeler », le bouton « Signaler un signe à mon agent » et « Écouter ». Puis deux listes illustrées : **Pendant la grossesse** (saignement par le vagin, convulsions ou perte de connaissance, forts maux de tête ou vision trouble, forte fièvre, douleur forte au ventre, perte de liquide, le bébé bouge moins ou ne bouge plus, respiration difficile, visage, mains ou pieds très gonflés) et **Chez le nouveau-né** (ne tète plus ou refuse le sein, convulsions…).
2. **Signaler un signe** : « Quel signe ressentez-vous ? » avec une liste à choix unique (saignement vaginal, forte fièvre, maux de tête sévères, vision trouble, douleur abdominale intense, absence de mouvements du bébé, perte de liquide, convulsions, autre signe), des « Précisions écrites (facultatif) » (1 000 caractères), puis « Ou expliquez de vive voix, dans votre langue : Enregistrer un message vocal » (AAC mono 16 kHz). Le bouton **Signaler** reste grisé tant qu'aucun signe n'est choisi ; le haut-parleur en haut explique l'écran.
3. L'envoi crée d'abord l'alerte, puis envoie l'audio. Si l'audio échoue, l'alerte est quand même partie et l'écran le dit (`SignalResult.sentWithoutVoice`).
4. L'agent est prévenu ; chaque changement de statut de l'alerte crée une notification pour la femme.

```dart
// lib/features/alertes/data/alerte_repository.dart
Future<String> signal({required String signe, String? details}) async {
  final response = await _apiClient.post(
    ApiEndpoints.alertes.list,                     // POST /alertes
    data: {
      'signe': signe,
      if (details != null && details.trim().isNotEmpty) 'details': details.trim(),
    },
  );
  return (response.data as Map<String, dynamic>)['id'].toString();   // sert à joindre le vocal
}
```

Côté équipe, les alertes sont traitées dans l'espace agent (5.11) et dans l'admin web (5.12.2).

### 5.7 Conseils, nutrition et explications des écrans

Ces routes sont **publiques** (contenu éditorial, sans donnée personnelle), sauf `/nutrition/pour-moi`.

| Méthode | Route | Paramètres | Réponse |
|---|---|---|---|
| GET | `/conseils` | `?semaine=0..45`, `?categorie=`, `?langue=fr\|ha\|dje` | 200, conseils publiés ; à défaut de traduction, ceux en français |
| GET | `/nutrition` | `?periode=`, `?semaine=`, `?ageMois=0..60`, `?langue=` | 200, fiches publiées |
| GET 🔒 | `/nutrition/pour-moi` | `?langue=` | 200, fiches choisies pour la femme (ci-dessous) |
| GET | `/guides` | `?langue=` | 200, `[{ onglet, langue, texte, audio }]` |
| GET | `/guides/:onglet/:langue/audio` | — | 200, fichier audio d'une explication publiée |

Réponse de `/nutrition/pour-moi` :

```json
{ "grossesse": { "semaine": 29, "fiches": [ … ] },
  "allaitement": [ … ],
  "enfants": [ { "enfant": { "id": "…", "prenom": "Awa", "ageMois": 7 }, "fiches": [ … ] } ] }
```

Les fiches « allaitement » sont incluses si un enfant a moins de 2 ans.

Pour `/guides`, `audio` vaut `{ url, langue, duree }` quand une vraie voix est publiée, sinon `null` ; l'app joue l'audio et lit `texte` par synthèse vocale seulement en secours. L'adresse de l'audio porte `?v=` (change à chaque nouvel enregistrement), ce qui permet de le mettre en cache longtemps.

#### Écrans concernés

##### Écran « Nutrition » — application mobile

![Écran « Nutrition »](captures/mobile/mobile-nutrition.png)

| | |
|---|---|
| **Fichier** | `lib/features/nutrition/screens/nutrition_page.dart` |
| **Accès** | Plus › Mon suivi › Nutrition |
| **Routes** | `GET /nutrition/pour-moi?langue=`, `GET /nutrition?periode=&langue=` |

**Déroulement**
1. Onglet **Pour moi** : des groupes de fiches selon la situation, par exemple « Grossesse · 9 semaines », « Allaitement » (enfant de moins de 2 ans) et « Aliou · 4 mois » (une rubrique par enfant). Sans grossesse ni enfant : « Rien de personnalisé pour l'instant ». En bas, un rappel : « en cas de doute, de perte de poids ou de refus de manger, consultez le centre de santé ».
2. Onglet **Toutes les fiches** : par période (grossesse, allaitement, enfant).
3. Chaque fiche se déplie pour montrer les aliments conseillés et ceux à éviter, avec un bouton d'écoute dans la langue de la fiche. Le sélecteur « FR » en haut change la langue des fiches.

##### Haut-parleur « Comment ça marche ? » — application mobile

| | |
|---|---|
| **Fichiers** | `lib/widgets/tab_guide_button.dart`, `lib/features/lecture/` |
| **Routes** | `GET /guides?langue=`, `GET /guides/:onglet/:langue/audio` |

Chaque onglet (et l'écran de signalement) a un haut-parleur dans son en-tête. Il joue la **vraie voix** enregistrée dans l'admin web quand elle existe (téléchargée une fois puis gardée sur le téléphone), sinon il lit le texte avec la voix de synthèse du téléphone. Les textes français de secours sont dans l'application (`tab_guides.dart`), identiques à ceux du serveur. Les conseils santé de l'accueil utilisent `GET /conseils`.

### 5.8 Planification familiale et rappels — `/planification`, `/rappels`

| Méthode | Route | Accès | Corps ou paramètres | Réponse |
|---|---|---|---|---|
| GET | `/planification/methodes` | public | — | 200, catalogue des méthodes actives |
| GET | `/planification/methodes/:code` | public | — | 200, une méthode ; 404 sinon |
| GET | `/planification/ma-methode` | connectée | — | 200, méthode en cours ou `null` |
| POST | `/planification/ma-methode` | connectée | `{ methode, dateDebut, heureRappel?, dureeJours?, notes? }` | 201 ; la méthode précédente est arrêtée |
| PATCH | `/planification/ma-methode` | connectée | `{ heureRappel?, dureeJours?, notes? }` (`null` efface) | 200 |
| POST | `/planification/ma-methode/renouvellement` | connectée | `{ date }` | 200 |
| POST | `/planification/ma-methode/arret` | connectée | `{ date, raison? }` | 200, méthode arrêtée |
| GET | `/planification/historique` | connectée | — | 200, méthodes suivies, de la plus récente à la plus ancienne |
| GET | `/rappels` | connectée | `?horizon=1..365` (30 par défaut) | 200, rappels triés par urgence |

Règles : `methode` est un code (`[a-z0-9-]`, 2 à 40 car.) ; `heureRappel` au format `HH:MM` ; `dureeJours` de 1 à 5 000 ; `raison` 300 car. max.

Un rappel unifié :

```json
{ "type": "vaccin", "titre": "Pentavalent Dose 1 — Awa", "date": "2026-10-26T00:00:00.000Z",
  "enRetard": true, "ref": "<id de l'enfant>" }
```

| `type` | Source | `ref` |
|---|---|---|
| `pf` | méthode de PF en cours | id de la méthode suivie |
| `cpn` | CPN de la grossesse en cours | numéro de la CPN |
| `vaccin` | vaccin d'un enfant | id de l'enfant |

**Erreurs** : 422 « Méthode inconnue. » ; 404 « Aucune méthode en cours. » ; 422 « Cette méthode ne se renouvelle pas. »

#### Écrans concernés

##### Écrans « Planification familiale » et fiche d'une méthode — application mobile

![Écran « Planification familiale »](captures/mobile/mobile-planification.png)

![Fiche d'une méthode](captures/mobile/mobile-methode.png)

| | |
|---|---|
| **Fichiers** | `lib/features/planning_familial/screens/planning_familial_page.dart`, `pf_method_page.dart` |
| **Accès** | Plus › Mon suivi › Planification familiale |
| **Routes** | `GET /planification/methodes`, `GET`, `POST`, `PATCH /planification/ma-methode`, `POST …/renouvellement`, `POST …/arret`, `GET /planification/historique` |

**Déroulement**
1. Sans méthode suivie, un encadré invite à découvrir les méthodes (« Si vous en utilisez déjà une, ouvrez-la et touchez « J'utilise cette méthode » pour recevoir vos rappels »), puis le catalogue par catégorie : **Longue durée** (implant, DIU au cuivre…), **Courte durée** (injectable, pilule, préservatif, allaitement MAMA…). Chaque méthode a une phrase de description et une pastille d'efficacité (« Très efficace », « Efficace », « Dépend de l'utilisation »). Avec une méthode suivie, la carte **Ma méthode** montre la prochaine échéance (renouvellement, fin de protection) ou l'heure de la pilule.
2. La **fiche d'une méthode** (par exemple « Implant ») reprend sa description, des pastilles (efficacité, durée, hormonale ou non), la durée de protection (« Protection : 3 à 5 ans selon le modèle »), puis les **Avantages** et les **Effets possibles**, et rappelle : « Demandez conseil à un agent de santé avant de commencer ou d'arrêter une méthode. » Le bouton « J'utilise cette méthode » enregistre la date de début ; pour la pilule, l'écran demande l'heure du rappel quotidien.
3. Sur la carte : « Changer l'heure », renouvellement (injection faite, nouvelle plaquette), « J'arrête » puis « Confirmer l'arrêt » avec la date et la raison.
4. Commencer une autre méthode arrête la précédente (« Changement de méthode ») ; « Méthodes précédentes » liste l'historique.
5. Un avertissement rappelle que ces informations ne remplacent pas une consultation.

##### Écran « Mes rappels » — application mobile

![Écran « Mes rappels »](captures/mobile/mobile-rappels.png)

| | |
|---|---|
| **Fichier** | `lib/features/rappels/screens/rappels_page.dart` |
| **Accès** | Accueil › « Tout voir », ou Plus › Mon suivi |
| **Routes** | `GET /rappels?horizon=60` |

Les rappels CPN, PF et vaccins des enfants, regroupés (**En retard** d'abord) et triés du plus urgent au moins urgent : une carte par rappel avec son icône, son libellé (« Rotavirus Dose 1 — Aliou »), son type et sa date (« Vaccin · 12 septembre 2026 ») et la pastille rouge « En retard ». Toucher un rappel ouvre l'écran concerné (fiche de l'enfant, planification familiale). Sans rappel : « Rien à prévoir ».

### 5.9 Notifications — `/notifications`

Accès : **connectée**.

| Méthode | Route | Corps ou paramètres | Réponse |
|---|---|---|---|
| GET | `/notifications` | `?limit=1..100` (50 par défaut), `?depuis=<date>` | 200, `{ items: [{ id, type, titre, corps, date, lu, lien? }], nonLues }` |
| POST | `/notifications/lues` | `{ ids?: [id] }` (100 au plus ; sans `ids` : toutes) | 200, `{ marquees }` |

Les notifications sont les plus récentes d'abord ; `user` et `cle` ne sont jamais renvoyés. Leur origine est décrite en [7.2](#72-rappels-et-notifications).

#### Écrans concernés

##### Écran « Notifications » — application mobile

![Écran « Notifications »](captures/mobile/mobile-notifications.png)

| | |
|---|---|
| **Fichier** | `lib/features/notifications/screens/notifications_page.dart` |
| **Accès** | Cloche de l'accueil |
| **Routes** | `GET /notifications`, `POST /notifications/lues` |

**Déroulement**
1. La liste des notifications, les plus récentes d'abord, chacune avec une icône selon son type : alerte traitée (« Votre alerte a été traitée — Votre signalement (Forte fièvre) a été traité… »), message de l'équipe (porte-voix), rappel (« Vaccins en retard — 10 vaccins en retard pour Aliou… »), conseil. Les non lues sont sur fond rose avec un point rose.
2. Chaque notification a sa date et un **haut-parleur** qui la lit à voix haute.
3. Toucher une notification la marque comme lue et ouvre l'écran indiqué par `lien` (fiche de l'enfant, planification, CPN, conseils).
4. « Tout lire » (en haut à droite) marque tout comme lu ; tirer vers le bas synchronise.
4. Les mêmes notifications s'affichent dans la barre du téléphone : synchronisation à l'ouverture, toutes les 5 minutes quand l'application est ouverte, et environ toutes les 15 minutes en arrière-plan sur Android.

### 5.10 Assistant santé — `/assistant`

| Méthode | Route | Accès | Limite | Corps ou paramètres | Réponse |
|---|---|---|---|---|---|
| GET | `/assistant/langues` | public | | — | 200, `[{ langue, libelle, nom, intro, voix, vitesse }]` (langues actives) |
| POST | `/assistant/question` | connectée | assistant | `{ question, langue? }` | 200 (ci-dessous) |
| POST | `/assistant/avis` | connectée | | `{ id, utile }` | 204 ; un seul avis par question |
| GET | `/assistant/suggestions` | connectée | | `?langue=` | 200, `[{ id, question }]` (6 questions fréquentes) |
| GET | `/assistant/faq/:id` | connectée | | `?langue=` | 200, `{ id, question, reponse, categorie }` |
| POST | `/assistant/vocal` | connectée | voice | corps = l'audio ; `?duree=&langue=` | 201, `{ id, duree, date, message }` |

`question` : 3 à 500 caractères. Réponse de `/assistant/question` :

```json
{ "id": "<id de la question, pour l'avis>", "statut": "repondu",
  "urgence": false, "messageUrgence": null,
  "reponse": { "id": "…", "question": "J'ai oublié ma pilule, que faire ?", "reponse": "…", "categorie": "planning_familial" },
  "message": null, "suggestions": [ { "id": "…", "question": "…" } ] }
```

- `urgence: true` : un mot de danger est présent ; l'app affiche `messageUrgence` et un bouton vers le signalement, quelle que soit la réponse.
- `statut: "inconnu"` : aucune réponse validée assez proche ; `message` oriente vers l'agent ou le centre de santé.
- La question est enregistrée **sans lien avec le compte** (voir [4.6.2](#462-assistantquestion)).

Le vocal de l'assistant n'est pas écouté par l'assistant : il est transmis à l'agent de la femme, ou à l'équipe si elle n'a pas d'agent.

**Erreurs** : 404 « Question introuvable. » (avis, fiche) ; erreurs audio comme en [5.6](#56-alertes--alertes).

#### Écrans concernés

##### Écran « Assistant santé » — application mobile

![Écran « Assistant santé »](captures/mobile/mobile-assistant.png)

| | |
|---|---|
| **Fichier** | `lib/features/assistant_ia/screens/assistant_page.dart` |
| **Accès** | Carte de l'accueil, ou Plus › Mon suivi |
| **Routes** | `GET /assistant/langues`, `GET /assistant/suggestions`, `POST /assistant/question`, `POST /assistant/avis`, `GET /assistant/faq/:id`, `POST /assistant/vocal` |

**Déroulement**
1. Dans la barre du haut : le choix de la langue (« FR ») et le bouton de **lecture automatique** des réponses (haut-parleur barré quand elle est coupée).
2. L'avertissement de l'assistant (« Je réponds avec des conseils validés par des professionnels de santé. Je ne remplace pas une consultation : en cas de signe inquiétant, allez au centre de santé »), puis des **Questions fréquentes** à toucher (« Combien de consultations prénatales (CPN) faut-il faire ? », « Quels sont les signes de danger pendant la grossesse ? »…).
3. En bas, le champ « Posez votre question… », le **micro** et le bouton d'envoi. La réponse validée s'affiche comme un message, avec un pouce pour dire si elle était utile, et peut être **lue à voix haute** avec la voix et la vitesse de la langue choisie.
4. Si la question évoque un signe de danger, un encadré rouge s'affiche avec « Signaler ce signe à mon agent ».
5. Sans réponse, l'assistant oriente vers l'agent ; le micro permet d'enregistrer un **message vocal pour l'agent** (« Envoyer à mon agent »), que l'assistant ne lit pas.

```dart
// lib/features/assistant_ia/data/assistant_repository.dart
Future<String> sendVoice(RecordedVoice voice, {String langue = 'fr'}) async {
  final response = await _apiClient.postBytes(
    ApiEndpoints.assistant.vocal,              // POST /assistant/vocal, corps = l'audio
    voice.bytes,
    contentType: voice.mimeType,
    queryParameters: {'duree': voice.seconds, 'langue': langue},
  );
  return (response.data as Map<String, dynamic>)['message'] as String;
}
```

### 5.11 Espace de l'agent — `/relais`

Accès : **`relais`** sur tout le routeur. Deux règles s'appliquent à chaque route (`services/relais.service.ts`) :

1. l'agent ne voit que les femmes dont `User.relais` est son propre compte (sinon 404) ;
2. il ne voit leur suivi de santé (grossesse, méthode de PF, rappels) que si elles ont donné leur accord (`partageRelais: true`) ; sinon `suivi` et `rappels` valent `null`.

| Méthode | Route | Journal | Corps ou paramètres | Réponse |
|---|---|---|---|---|
| GET | `/relais/tableau-de-bord` | | — | 200, `{ beneficiaires, consentantes, alertesNouvelles, alertesEnCours, rappels[] }` (rappels des 7 prochains jours) |
| GET | `/relais/beneficiaires` | | `?search=` (100 car. max) | 200, liste de `BeneficiarySummary` |
| POST | `/relais/beneficiaires` | `beneficiaire.inscription` | voir ci-dessous | 201, `{ beneficiaire, temporaryPassword }` |
| GET | `/relais/beneficiaires/:id` | `beneficiaire.consultation` | — | 200, `BeneficiaryDetail` (alertes, suivis, rappels) |
| GET | `/relais/beneficiaires/:id/suivis` | | — | 200, suivis de la femme |
| POST | `/relais/beneficiaires/:id/suivis` | `suivi.create` | `{ type, date?, note?, orienteVers?, alerte? }` | 201, le suivi |
| GET | `/relais/a-relancer` | | — | 200, `[{ beneficiaire, retards[], alertesOuvertes, dernierContact }]` |
| GET | `/relais/alertes` | | `?statut=` | 200, alertes reçues |
| PATCH | `/relais/alertes/:id` | `alerte.update` | `{ statut?, noteSuivi? }` | 200, l'alerte |
| GET | `/relais/vocaux` | | — | 200, messages vocaux reçus |
| GET | `/relais/zones` | | — | 200, zones actives (pour l'inscription) |

Une fiche résumée (`BeneficiarySummary`) :

```json
{ "id": "…", "name": "Aïchatou M.", "phone": "+22796000002", "secteur": "Niamey › Commune V",
  "partageRelais": true, "alertesOuvertes": 1,
  "suivi": { "grossesse": { "semaine": 22, "termePrevu": "2027-04-30T00:00:00.000Z" },
             "planification": null } }
```

**Inscription sur le terrain** (`POST /relais/beneficiaires`) :

| Champ | Règle |
|---|---|
| `name`, `phone` | obligatoires ; un numéro déjà inscrit est refusé (l'agent ne reprend jamais un compte, l'admin réaffecte) |
| `birthDate?`, `secteur?` (120 car.), `zone?` | facultatifs |
| `accordInscription` | doit valoir `true` |
| `modeConsentement` | `oral` ou `ecrit` |
| `referenceConsentement?` | numéro de la fiche papier, 60 car. max |
| `partageRelais` | booléen strict |
| `ddr?` | acceptée **seulement** si `partageRelais` vaut `true` |

Le compte est rattaché à l'agent avec un mot de passe provisoire de 8 chiffres, renvoyé une seule fois (`mustChangePassword: true`). Les accords sont ajoutés au journal `consentements` avec le mode et l'agent qui les a recueillis.

`/a-relancer` ne liste que les femmes consentantes ayant un rendez-vous en retard, et toutes celles qui ont une alerte ouverte. Les types de suivi sont `appel`, `visite`, `orientation` et `autre`.

**Erreurs** : 404 « Bénéficiaire introuvable. » (pas assignée à l'agent) ; 422 numéro déjà inscrit ; 422 DDR sans accord de partage ; 404 alerte introuvable.

#### Écrans concernés (espace agent)

L'espace agent est la partie du site d'administration réservée au rôle `relais`. Il est pensé pour le **téléphone** : des listes en cartes, un bouton « Appeler » (`tel:`) sur chaque femme, et un menu qui s'ouvre avec le bouton ☰. Les captures sont au format d'un téléphone. Toutes les pages passent uniquement par `/api/relais/*`, qui vérifie l'affectation et le partage du suivi (`partageRelais`).

##### Menu de l'espace agent

![Menu de l'espace agent](captures/web/agent-menu.png)

| | |
|---|---|
| **Fichier** | `admin-web/src/components/Layout.tsx` (`AGENT_NAV`) |

Le menu « Mon suivi » donne accès à : Accueil, À relancer, Mes bénéficiaires, Inscrire une femme, Mes alertes, Messages vocaux. En bas : le thème (clair, sombre, système), le nom de l'agent, qui ouvre « Mon compte », et « Se déconnecter ».

##### Écran « Accueil » — espace agent

![Accueil de l'espace agent](captures/web/agent-accueil.png)

| | |
|---|---|
| **Fichier** | `admin-web/src/pages/agent/AgentHomePage.tsx` |
| **Routes** | `GET /relais/tableau-de-bord` |

**Contenu**
1. Un bandeau rouge quand des alertes attendent (« 1 nouvelle alerte à traiter »), qui mène aux alertes.
2. Quatre cartes : **Bénéficiaires**, **Partage du suivi** (femmes qui ont donné leur accord), **Alertes nouvelles**, **Alertes en cours**.
3. **À faire cette semaine** : les rendez-vous des sept prochains jours (CPN, renouvellement PF, vaccins des enfants) des femmes qui partagent leur suivi, chacun avec le nom de la femme et un bouton « Appeler ».

##### Écran « À relancer » — espace agent

![Écran « À relancer »](captures/web/agent-a-relancer.png)

| | |
|---|---|
| **Fichier** | `admin-web/src/pages/agent/ToFollowUpPage.tsx` |
| **Routes** | `GET /relais/a-relancer` |

La liste des femmes à recontacter, une carte par femme : « 1 alerte à traiter » le cas échéant, puis ses rendez-vous **en retard** (« Vaccin · BCG — Awa — en retard de 75 jours »), les trois premiers affichés et « + 8 autres rendez-vous en retard » pour le reste. En bas de la carte : son secteur et la date du dernier suivi noté, ou « Jamais contactée ». Seules les femmes qui ont donné leur accord au partage apparaissent pour les retards. « Appeler » ouvre le téléphone, le nom ouvre la fiche ; « Actualiser » recharge la liste.

##### Écran « Mes bénéficiaires » — espace agent

![Écran « Mes bénéficiaires »](captures/web/agent-beneficiaires.png)

| | |
|---|---|
| **Fichier** | `admin-web/src/pages/agent/BeneficiariesPage.tsx` |
| **Routes** | `GET /relais/beneficiaires?q=&page=` |

**Contenu**
1. Une recherche par nom ou téléphone (gardée dans l'adresse de la page) et le bouton **Inscrire une femme**.
2. Une carte par femme : nom, téléphone, secteur, bouton « Appeler », et des pastilles : « 1 alerte », « Injectable · prochain le 04 janv. 2027 » (méthode PF et prochaine échéance), « Enceinte · 21 SA », ou « Suivi non partagé » quand elle n'a pas donné son accord (l'agent ne voit alors que son identité).

##### Écran « Fiche bénéficiaire » — espace agent

![Fiche d'une bénéficiaire dans l'espace agent](captures/web/agent-fiche.png)

| | |
|---|---|
| **Fichier** | `admin-web/src/pages/agent/BeneficiaryPage.tsx` |
| **Routes** | `GET /relais/beneficiaires/:id`, `POST /relais/beneficiaires/:id/suivis`, `PATCH /relais/alertes/:id` |

**Contenu, de haut en bas**
1. Nom, téléphone et secteur, boutons **Appeler** et **+ Noter un suivi**. Ce dernier ouvre un formulaire : type (Appel, Visite à domicile, Orientation vers un centre, Autre), date, note libre et, pour une orientation, le lieu.
2. **Son suivi**, seulement si elle partage : grossesse (« Aucune en cours » ou semaine et terme), méthode PF et prochaine échéance.
3. **Prochains rendez-vous** : CPN, PF et vaccins de ses enfants (« BCG (tuberculose) — Awa · 10 oct. 2026 »), avec la pastille « En retard ».
4. Ses **alertes**, chacune avec un bouton **Traiter** (même formulaire que l'écran des alertes).
5. L'**historique des suivis** notés par les agents.

Chaque ouverture de la fiche est inscrite au journal d'audit (`beneficiaire.consultation`).

```tsx
// admin-web/src/pages/agent/BeneficiaryPage.tsx — « Noter un suivi »
await api(`/relais/beneficiaires/${beneficiary.id}/suivis`, {
  method: 'POST',
  body: {
    type,                                   // appel | visite | orientation | autre
    // Aujourd'hui : l'instant présent (l'API refuse une date future, et
    // minuit UTC peut l'être juste après minuit au Niger).
    date: date === todayInput() ? new Date().toISOString() : date,
    ...(note.trim() && { note: note.trim() }),
    ...(type === 'orientation' && orienteVers.trim() && { orienteVers: orienteVers.trim() }),
  },
});
```

##### Écran « Inscrire une femme » — espace agent

![Écran « Inscrire une femme »](captures/web/agent-inscrire.png)

| | |
|---|---|
| **Fichier** | `admin-web/src/pages/agent/RegisterBeneficiaryPage.tsx` |
| **Routes** | `POST /relais/beneficiaires`, `GET /relais/zones` |

**À quoi il sert** : inscrire sur le terrain une femme qui n'a pas de smartphone ou ne sait pas s'inscrire seule.

**Déroulement**
1. **Identité** : nom, téléphone, date de naissance, zone (ou secteur en texte libre).
2. **Son accord** : la case « Elle accepte d'être inscrite » est obligatoire. L'agent indique comment l'accord a été recueilli : **oral** ou **écrit**, avec dans ce cas la référence de la fiche signée.
3. **Partage** : une seconde case, facultative, pour qu'elle accepte que l'agent voie son suivi. La date des dernières règles n'est demandée que si elle est enceinte **et** accepte le partage.
4. À l'envoi, l'écran affiche un **mot de passe provisoire** à lui remettre ; elle devra le changer à sa première connexion dans l'application.
5. Un numéro déjà inscrit est refusé : l'agent ne reprend jamais un compte existant, c'est l'admin qui réaffecte.

```tsx
// admin-web/src/pages/agent/RegisterBeneficiaryPage.tsx
const result = await api<RegisteredBeneficiary>('/relais/beneficiaires', {
  method: 'POST',
  body: {
    name: name.trim(),
    phone: phone.trim(),
    ...(birthDate && { birthDate }),
    ...(zone && zone !== FREE_TEXT && { zone }),
    ...(zone === FREE_TEXT && secteur.trim() && { secteur: secteur.trim() }),
    accordInscription: accord,                 // obligatoire
    modeConsentement: mode,                    // 'oral' | 'ecrit'
    ...(mode === 'ecrit' && reference.trim() && { referenceConsentement: reference.trim() }),
    partageRelais: partage,
    ...(partage && enceinte && ddr && { ddr }), // DDR seulement avec le partage
  },
});
```

##### Écran « Mes alertes » — espace agent

![Écran « Mes alertes » de l'espace agent](captures/web/agent-alertes.png)

| | |
|---|---|
| **Fichier** | `admin-web/src/pages/agent/AgentAlertsPage.tsx` |
| **Routes** | `GET /relais/alertes?statut=`, `PATCH /relais/alertes/:id` |

Les alertes des femmes suivies par l'agent, en onglets **Nouvelles**, **En cours**, **Traitées** et **Toutes**. Chaque carte montre le signe, la date, les détails, le message vocal s'il existe, et les boutons **Appeler** et **Traiter**. Le formulaire est le même composant que dans l'admin web (`AlertForm`, voir 5.12.2), avec l'adresse `/relais/alertes`.

##### Écran « Messages vocaux » — espace agent

![Écran « Messages vocaux » de l'espace agent](captures/web/agent-vocaux.png)

| | |
|---|---|
| **Fichier** | `admin-web/src/pages/VoiceMessagesPage.tsx` (`scope="relais"`) |
| **Routes** | `GET /relais/vocaux`, `GET /vocaux/:id/lien` |

« Les messages enregistrés par vos bénéficiaires, dans leur langue. Écoutez-les puis rappelez-les. » Chaque message porte une pastille d'origine (« Alerte : <signe> » ou assistant) et d'état (**Nouveau** ou **Écouté**) ; le bouton « Écouter » est décrit en 5.13. Sans message : « Aucun message vocal pour l'instant ».

### 5.12 Back-office — `/admin`

Accès : **`admin`** sur tout le routeur (`requireAuth()` + `requireRole('admin')`). Les pages de l'admin web appellent uniquement ces routes. Règle forte : **aucune route admin ne renvoie le suivi de santé d'une femme** ; la fiche d'un compte n'en donne qu'un résumé chiffré.

#### 5.12.1 Comptes

| Méthode | Route | Journal | Corps ou paramètres | Réponse |
|---|---|---|---|---|
| GET | `/admin/stats` | | — | 200, chiffres globaux (`Stats`) |
| GET | `/admin/users` | | `?page&limit&search&role&isActive&relais&sansAgent` | 200, pagination de `AdminUser` |
| POST | `/admin/users` | `user.create` | `{ name, phone, role, email?, secteur?, relais?, zone? }` | 201, `{ user, invitation?, temporaryPassword?, invitationFailed? }` |
| GET | `/admin/relais` | | — | 200, agents avec `beneficiaires` et `alertesOuvertes` |
| GET | `/admin/users/:id` | `user.view` | — | 200, `AdminUserDetail` |
| PATCH | `/admin/users/:id` | `user.update` | `{ role?, email?, isActive?, relais?, secteur?, zone? }` | 200, le compte |
| DELETE | `/admin/users/:id` | `user.delete` | — | 204 |
| POST | `/admin/users/:id/password-link` | `user.password_link` | — | 200, `{ email, expiresAt }` |
| POST | `/admin/users/:id/reset-password` | `user.reset_password` | — | 200, `{ temporaryPassword }` |

Création d'un compte :

- `role` vaut `user`, `relais` ou `admin` ; l'e-mail est obligatoire pour les deux derniers (il sert à la double authentification).
- Avec un e-mail, le compte reçoit un mot de passe aléatoire inconnu et un **lien d'invitation** valable 72 h (`/definir-mot-de-passe#<jeton>`) ; la réponse contient `invitation` et aucun mot de passe.
- Sans e-mail (bénéficiaire), ou si l'e-mail ne part pas (`invitationFailed: true`), un mot de passe provisoire de 8 chiffres est renvoyé une seule fois.

`AdminUserDetail` ajoute au compte `inscritPar`, le journal `consentements` et `resume: { grossesseEnCours, enfants, vaccinations, alertes }` (des nombres, pas de données de santé).

Règles de modification : réaffecter une femme (`relais`) déplace aussi ses alertes ouvertes ; passer `isActive` à `false` ou donner un mot de passe provisoire augmente `tokenVersion` (toutes les sessions du compte sont fermées) ; un admin ne peut pas modifier `partageRelais`.

**Erreurs** : 404 « Utilisateur introuvable. » ; 403 « Vous ne pouvez pas retirer vos propres droits administrateur. » ; 403 sur son propre compte pour le mot de passe et la suppression ; 422 numéro ou e-mail déjà pris, e-mail manquant pour un agent ou un admin, agent ou zone invalide.

**Écrans concernés**

##### Écran « Tableau de bord » — admin web

![Tableau de bord de l'admin web](captures/web/admin-tableau-de-bord.png)

| | |
|---|---|
| **Fichier** | `admin-web/src/pages/DashboardPage.tsx` |
| **Routes** | `GET /admin/stats` |

**Contenu**
1. Des bandeaux d'attention : « 2 alertes à traiter », « 1 utilisatrice sans agent communautaire », chacun avec un lien vers la page concernée ; « Actualiser » recharge les chiffres.
2. **Comptes** : Utilisatrices, Agents communautaires, Nouvelles inscriptions (30 derniers jours), Comptes actifs (connectés ces 30 jours).
3. **Suivi de santé** : Grossesses en cours, Enfants suivis, Vaccinations enregistrées, Séances de contractions.
4. **Alertes** (nouvelles, en cours, traitées, avec « Voir les alertes ») et **Planification familiale** (nombre de femmes qui suivent une méthode, répartition par méthode en barres).

Ce ne sont que des totaux : aucune donnée d'une femme précise n'est affichée.

##### Écran « Utilisatrices » — admin web

![Écran « Utilisatrices »](captures/web/admin-utilisatrices.png)

| | |
|---|---|
| **Fichier** | `admin-web/src/pages/UsersPage.tsx` |
| **Routes** | `GET /admin/users?q=&role=&actif=&relais=&page=`, `GET /admin/relais` |

**Contenu**
1. Une recherche par nom, téléphone ou e-mail, et des filtres **rôle**, **état** (actif ou désactivé) et **agent** ; ils sont gardés dans l'adresse de la page, qu'on peut donc partager.
2. Un tableau paginé : nom (et e-mail), téléphone, rôle (Utilisatrice, Agent communautaire, Administrateur), agent ou secteur, date d'inscription, état. Une ligne ouvre la fiche.
3. Le bouton **Nouveau compte**.

##### Fenêtre « Nouveau compte » — admin web

![Fenêtre « Nouveau compte »](captures/web/admin-creer-compte.png)

| | |
|---|---|
| **Fichier** | `admin-web/src/components/accounts.tsx` (`CreateUserModal`, `PasswordLinkSent`, `TemporaryPassword`) |
| **Routes** | `POST /admin/users`, `POST /admin/relais` |

**Déroulement**
1. **Type de compte** : « Bénéficiaire (femme suivie) », agent communautaire ou administrateur ; puis nom complet, téléphone (identifiant de connexion dans l'application), e-mail, lieu de résidence et, pour une bénéficiaire, son agent, avec le rappel « L'agent ne verra son suivi de santé que si elle donne son accord dans l'application ».
2. L'e-mail est **obligatoire** pour un agent ou un admin (il sert au code de connexion).
3. Avec un e-mail, le compte reçoit une **invitation** valable 72 heures et la fenêtre affiche « Lien envoyé à … » ; aucun mot de passe n'est montré.
4. Sans e-mail (bénéficiaire), ou si l'envoi échoue, la fenêtre affiche **une seule fois** un mot de passe provisoire de 8 chiffres, que la personne devra changer à sa première connexion.

##### Écran « Fiche utilisatrice » — admin web

![Fiche d'une utilisatrice dans l'admin web](captures/web/admin-fiche-utilisatrice.png)

| | |
|---|---|
| **Fichier** | `admin-web/src/pages/UserDetailPage.tsx` |
| **Routes** | `GET`, `PATCH`, `DELETE /admin/users/:id` ; `POST /admin/users/:id/password-link` ; `POST /admin/users/:id/reset-password` |

**Contenu**
1. **Profil** : téléphone, e-mail, date de naissance, dernière connexion, mot de passe (« Personnel » ou provisoire), partage avec l'agent (« Autorisé » ou « Non autorisé »).
2. **Consentements** : le journal des accords (inscription, partage, retrait), avec la date et le mode (« Dans l'application », oral, écrit) ; le lien « Voir l'historique de ce compte (journal) » ouvre le journal d'audit filtré sur ce compte.
3. **Données dans l'app** : seulement un résumé (grossesse en cours oui ou non, nombre d'enfants, de vaccinations enregistrées, d'alertes signalées), jamais le suivi de santé lui-même, qui reste réservé à l'agent avec l'accord de la femme.
4. **Gestion du compte** : rôle, agent communautaire (« Ses alertes ouvertes suivront la bénéficiaire chez le nouvel agent »), e-mail, zone de résidence, case « Compte actif » (« Désactiver un compte le déconnecte immédiatement de tous ses appareils »), puis « Enregistrer ».
5. En haut : « Envoyer un lien » pour un compte avec e-mail, sinon **Réinitialiser le mot de passe** (mot de passe provisoire), et **Supprimer le compte**, après confirmation : même suppression complète que depuis l'application.
6. Pour un agent, la liste de ses **bénéficiaires suivies**.

Ouvrir la fiche et chaque modification sont inscrits au journal d'audit.

##### Écran « Agents » — admin web

![Écran « Agents »](captures/web/admin-agents.png)

| | |
|---|---|
| **Fichier** | `admin-web/src/pages/AgentsPage.tsx` |
| **Routes** | `GET /admin/relais`, `GET /admin/users?role=user&sansAgent=true`, `PATCH /admin/users/:id`, `POST /admin/relais` |

**Contenu**
1. Le tableau des agents : nom (et e-mail), téléphone, secteur, nombre de bénéficiaires, alertes ouvertes, état.
2. **Utilisatrices sans agent** : nom, téléphone, date d'inscription et un menu « Affecter à » pour choisir son agent. Le choix est enregistré tout de suite, et ses alertes ouvertes passent au nouvel agent.
3. Le bouton **Nouvel agent** (même fenêtre que « Nouveau compte », rôle agent).

```tsx
// admin-web/src/pages/AgentsPage.tsx — affecter une femme à un agent
await api(`/admin/users/${userId}`, { method: 'PATCH', body: { relais } });
users.reload();          // la liste « sans agent » se met à jour
```

#### 5.12.2 Alertes et messages vocaux

| Méthode | Route | Journal | Corps ou paramètres | Réponse |
|---|---|---|---|---|
| GET | `/admin/alertes` | | `?page&limit&statut` | 200, pagination d'alertes, avec la femme, l'agent et le vocal éventuel |
| PATCH | `/admin/alertes/:id` | `alerte.update` | `{ statut?, noteSuivi? }` | 200, l'alerte |
| GET | `/admin/vocaux` | | — | 200, vocaux de l'assistant envoyés par des femmes sans agent |

Chaque changement de statut d'une alerte notifie la femme (`type: alerte`).

**Écrans concernés**

##### Écran « Alertes » — admin web

![Écran « Alertes » de l'admin web](captures/web/admin-alertes.png)

| | |
|---|---|
| **Fichier** | `admin-web/src/pages/AlertsPage.tsx` |
| **Routes** | `GET /admin/alertes?statut=&page=`, `PATCH /admin/alertes/:id` |

**À quoi il sert** : suivre toutes les alertes, en particulier celles des femmes sans agent, que seule l'équipe peut prendre en charge.

**Déroulement**
1. Des onglets **Nouvelles** (rouge), **En cours** (orange), **Traitées** (vert) et **Toutes** ; l'onglet choisi est gardé dans l'adresse.
2. Un tableau paginé : signalée le, femme (et téléphone), signe (et détails écrits), agent (« Aucun » pour une femme sans agent), statut.
3. Toucher une ligne ouvre le détail de l'alerte, avec le message vocal s'il y en a un, et le formulaire de traitement : nouveau statut et note de suivi. À l'enregistrement, la femme reçoit une notification sur son téléphone et le délai de prise en charge est calculé pour les indicateurs.

Le même formulaire sert dans l'espace agent ; seule l'adresse change :

```tsx
// admin-web/src/pages/AlertsPage.tsx — AlertForm, partagé avec l'espace agent
export function AlertForm({ alert, endpoint = '/admin/alertes', onDone }: { … }) {
  …
  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await api(`${endpoint}/${alert.id}`, { method: 'PATCH', body: { statut, noteSuivi: note.trim() } });
      onDone();
    } catch (err) {
      setError(errorMessage(err));   // message de l'API
      setSaving(false);
    }
  }
}
// pages/agent/AgentAlertsPage.tsx : <AlertForm endpoint="/relais/alertes" … />
```

#### 5.12.3 Contenus éditables

Six contenus partagent le même jeu de cinq routes, créé par `mountContent()` :

| Méthode | Route | Journal | Réponse |
|---|---|---|---|
| GET | `/admin/<contenu>` | | 200, pagination (`?page&limit` + filtres propres) |
| POST | `/admin/<contenu>` | `contenu.<contenu>.create` | 201 |
| GET | `/admin/<contenu>/:id` | | 200 |
| PATCH | `/admin/<contenu>/:id` | `contenu.<contenu>.update` | 200 |
| DELETE | `/admin/<contenu>/:id` | `contenu.<contenu>.delete` | 204 |

| `<contenu>` | Modèle | Filtres de liste | Champs (voir section 4) |
|---|---|---|---|
| `conseils` | `Conseil` | `categorie`, `langue` | [4.5.4](#454-conseil) |
| `vaccins` | `Vaccine` | `cible` | [4.5.2](#452-vaccine) |
| `cpn-etapes` | `CpnStep` | — | [4.5.1](#451-cpnstep) |
| `methodes-pf` | `ContraceptiveMethod` | `categorie` | [4.5.3](#453-contraceptivemethod) |
| `nutrition` | `NutritionFiche` | `periode`, `langue` | [4.5.5](#455-nutritionfiche) |
| `assistant-faq` | `FaqEntry` | `categorie`, `langue` | [4.5.6](#456-faqentry) |

En création, les champs obligatoires du modèle sont exigés ; en modification, tous deviennent facultatifs. Un `code` ou un `numero` déjà utilisé donne 422 « Cette valeur est déjà utilisée. »

```ts
// routes/admin.routes.ts : un nouveau contenu = une ligne
mountContent('conseils', conseilAdmin, { list: conseilListValidator, body: conseilValidator });
mountContent('vaccins', vaccinAdmin, { list: vaccinListValidator, body: vaccinValidator });
mountContent('assistant-faq', faqAdmin, { list: faqListValidator, body: faqValidator });
```

**Écrans concernés**

##### Écrans des contenus — admin web

![Écran « Conseils »](captures/web/admin-conseils.png)

![Écran « Méthodes de planification familiale »](captures/web/admin-methodes-pf.png)

![Écran « Fiches nutrition »](captures/web/admin-nutrition.png)

![Écran « Calendrier vaccinal »](captures/web/admin-vaccins.png)

![Écran « Étapes CPN »](captures/web/admin-cpn-etapes.png)

| | |
|---|---|
| **Fichiers** | `admin-web/src/content/ContentPage.tsx` (une seule page), `admin-web/src/content/configs.tsx` (les champs de chaque type) |
| **Accès** | Menu « Contenus », adresse `/contenus/:type` |
| **Routes** | `GET`, `POST /admin/<type>` ; `PATCH`, `DELETE /admin/<type>/:id` |

**À quoi ils servent** : modifier le contenu affiché dans l'application sans nouvelle version.

**Une seule page pour les cinq types.** Chaque type est une déclaration de champs dans `configs.tsx`, qui reprend les validateurs de l'API. La page en tire les colonnes, les filtres et le formulaire :

| Type | Colonnes et filtres propres |
|---|---|
| Conseils | Catégorie, semaines de grossesse, langue, publié |
| Méthodes PF | Catégorie, efficacité, type de rappel |
| Nutrition | Pour qui (grossesse, allaitement, enfant), fenêtre, langue |
| Calendrier vaccinal | Dose, pour qui (mère, enfant), moment |
| Étapes CPN | Numéro, période en semaines, examens |

**Déroulement**
1. Filtrer et rechercher ; « Ajouter » ouvre le formulaire vide, une ligne ouvre le formulaire rempli.
2. Les erreurs de l'API (422) s'affichent sous les champs concernés.
3. **Traduire** (conseils et nutrition) crée la version Hausa ou Zarma d'un contenu ; l'application affiche le français quand la traduction manque.
4. **Supprimer** demande une confirmation.
5. Publier un conseil l'envoie une fois en notification aux bénéficiaires concernées (voir 5.9).

```tsx
// admin-web/src/content/ContentPage.tsx
const list = useApi(
  (signal) => api<Paginated<ContentItem>>(`/admin/${config.path}`, { query, signal }),
  key,
);
…
if (editing.mode === 'create') await api(`/admin/${config.path}`, { method: 'POST', body });
else await api(`/admin/${config.path}/${editing.item.id}`, { method: 'PATCH', body });
```

Ajouter un type de contenu, c'est donc une route `mountContent(...)` côté API, une entrée dans `configs.tsx` et un lien de menu : pas de nouvelle page.

> Le calendrier vaccinal et les étapes CPN sont des décisions médicales : on ne les modifie que sur décision de la DSRSE.

#### 5.12.4 Assistant et explications des écrans

| Méthode | Route | Journal | Corps ou paramètres | Réponse |
|---|---|---|---|---|
| GET | `/admin/assistant/stats` | | `?jours=1..365` | 200, statistiques des questions |
| GET | `/admin/assistant/questions` | | `?page&limit&statut&utile` | 200, questions posées (anonymes) |
| GET | `/admin/assistant/reglages` | | — | 200, réglages des trois langues, avec le nombre de questions traduites |
| PATCH | `/admin/assistant/reglages/:langue` | `assistant.reglages` | champs de [4.5.7](#457-assistantreglage) | 200 |
| GET | `/admin/guides` | | — | 200, `{ langues, guides[] }` : texte français, indications pour les traducteurs, traductions, audios |
| PATCH | `/admin/guides/:onglet/:langue` | `guide.update` | `{ texte, publie? }` (texte vide : retour au français par défaut) | 200, liste à jour |
| GET | `/admin/guides/:onglet/:langue/audio` | | — | 200, écoute de l'audio (même non publié) |
| PUT | `/admin/guides/:onglet/:langue/audio` | `guide.audio` | corps = l'audio, 5 Mo max ; `?duree=` | 200, liste à jour |
| DELETE | `/admin/guides/:onglet/:langue/audio` | `guide.audio_suppression` | — | 200, liste à jour |

L'admin web convertit les enregistrements du navigateur en WAV 16 kHz mono avant l'envoi (Chrome enregistre en Opus, que le lecteur d'Android ne lit pas dans un conteneur MP4).

**Écrans concernés**

##### Écran « Assistant » — admin web

![Écran « Assistant »](captures/web/admin-assistant.png)

| | |
|---|---|
| **Fichiers** | `admin-web/src/pages/AssistantPage.tsx`, `admin-web/src/pages/AssistantLanguages.tsx` |
| **Routes** | `GET /admin/assistant/stats`, `GET /admin/assistant/questions`, `GET`, `PATCH /admin/assistant/reglages[/:langue]`, `POST /assistant/question`, `/admin/assistant-faq` |

**Contenu**
1. **Statistiques** sur 30 jours : questions posées, part avec une réponse (et nombre sans réponse), signes de danger détectés (orientés vers le centre de santé), avis 👍 et 👎.
2. Les **questions récentes**, avec la réponse choisie et son score de similarité ; celles restées sans réponse indiquent quelles entrées ajouter. Elles sont enregistrées « sans le nom des femmes », sans aucun lien avec la personne.
3. **Essayer l'assistant** : pose une question comme le ferait une femme et montre la réponse choisie, pour vérifier une entrée. « Les essais sont comptés dans les statistiques comme des questions anonymes. »
4. **Langues et voix**, un onglet par langue (Français, Hausa, Zarma, « inactive » tant qu'elle n'est pas activée), avec le nombre de questions-réponses disponibles dans la langue : activation (le français est toujours actif), nom de l'assistant, messages d'accueil, de réponse inconnue et de danger, mots de danger en plus, voix et vitesse de lecture sur le téléphone.
5. **Questions-réponses validées** ouvre la liste des entrées (page de contenus, avec leurs sections « Traduction »).

##### Écran « Explications des écrans » — admin web

![Écran « Explications des écrans »](captures/web/admin-explications.png)

| | |
|---|---|
| **Fichiers** | `admin-web/src/pages/TabGuidesPage.tsx`, `admin-web/src/components/AudioRecorder.tsx`, `admin-web/src/utils/wav.ts` |
| **Routes** | `GET /admin/guides`, `PATCH /admin/guides/:onglet/:langue`, `PUT`, `GET`, `DELETE /admin/guides/:onglet/:langue/audio` |

**À quoi il sert** : enregistrer, en Hausa et en Zarma, l'explication parlée de chaque onglet de l'application. Les téléphones n'ont souvent pas de voix de synthèse dans ces langues ; une vraie voix est la seule façon d'être comprise.

**Déroulement**
1. Des onglets par langue (Hausa, Zarma, et « Français (texte de référence) »), avec l'avancement (« 0 écran sur 6 traduit et publié en hausa, dont 0 avec la voix enregistrée »). Pour chaque écran : « Ce que montre l'écran » (indications pour la personne qui traduit) et « Texte français (ce qu'il faut dire) ».
2. **Enregistrer la voix** avec le micro de l'ordinateur, ou **choisir un fichier** (audio ou MP4 venant d'un téléphone). L'enregistrement est limité à environ 2 min 40.
3. Le navigateur convertit l'audio en **WAV PCM 16 kHz mono** sauf s'il est déjà en MP3, AAC ou WAV : Chrome enregistre en Opus, que le lecteur d'Android ne sait pas lire dans un MP4.
4. Un texte facultatif sert de secours (lecture par la voix de synthèse).
5. Les pastilles indiquent l'état : **À traduire**, **Brouillon**, **Publiée · voix enregistrée**, **Publiée · texte seul**. On coche « Publier » une fois l'enregistrement écouté par une personne qui parle la langue ; avant, l'application utilise le français.

```tsx
// admin-web/src/pages/TabGuidesPage.tsx — envoi de l'enregistrement (corps brut, ≤ 5 Mo)
await api(`${base}/audio`, {
  method: 'PUT',
  body: blob,                                         // WAV, MP3 ou AAC
  query: { duree: duree ? Math.round(duree) : null },
});
```

#### 5.12.5 Messages, zones, supervision

| Méthode | Route | Journal | Corps ou paramètres | Réponse |
|---|---|---|---|---|
| GET | `/admin/messages` | | — | 200, `[{ titre, corps, date, destinataires, lus }]` |
| POST | `/admin/messages` | `message.envoi` | `{ titre (120), corps (500), zone?, relais? }` | 201, `{ destinataires }` |
| GET | `/admin/zones` | | — | 200, arbre avec `chemin`, `niveau`, nombre de bénéficiaires et d'agents |
| POST | `/admin/zones` | `zone.create` | `{ nom, type, parent?, actif?, codeDhis2? }` | 201 |
| PATCH | `/admin/zones/:id` | `zone.update` | mêmes champs, facultatifs | 200 |
| DELETE | `/admin/zones/:id` | `zone.delete` | — | 204 |
| GET | `/admin/journal` | | `?page&limit&acteur&cible&action&du&au` | 200, pagination du journal d'audit |
| GET | `/admin/systeme` | | — | 200, état du système |

Un message part à toutes les bénéficiaires, à celles d'une zone (sous-zones comprises) ou à celles d'un agent. Il devient une notification `message`.

Zones : `codeDhis2` accepte lettres, chiffres, `_`, `.` et `-` (50 car. max ; vide l'efface). **Erreurs** : 422 « Cette zone existe déjà à cet endroit. », parent introuvable ou boucle ; 409 zone contenant des sous-zones ou des comptes.

`/admin/systeme` renvoie, sans aucune donnée personnelle : version et date de déploiement, Node, mémoire, charge ; état de la base (latence, taille, part du quota Atlas M0 de 512 Mo) ; dernière sauvegarde, retard éventuel, place sur le disque, état de la copie hors site ; configuration de l'e-mail ; nombre d'échecs de connexion et d'exports sur 24 h.

**Écrans concernés**

##### Écran « Messages » — admin web

![Écran « Messages »](captures/web/admin-messages.png)

| | |
|---|---|
| **Fichier** | `admin-web/src/pages/MessagesPage.tsx` |
| **Routes** | `GET`, `POST /admin/messages`, `GET /admin/relais`, `GET /admin/zones` |

**Déroulement**
1. Titre et message (500 caractères au plus). L'écran rappelle : « Pas d'information personnelle ni médicale : le message est le même pour toutes. »
2. Destinataires : toutes les bénéficiaires, celles d'une **zone** (sous-zones comprises) ou celles d'un **agent**.
3. Une confirmation rappelle qui recevra le message ; l'écran indique ensuite le nombre de destinataires.
4. « **Derniers messages (90 jours)** » montre l'historique (durée de conservation des notifications).

```tsx
// admin-web/src/pages/MessagesPage.tsx
const result = await api<{ destinataires: number }>('/admin/messages', {
  method: 'POST',
  body: { titre: titre.trim(), corps: corps.trim(), ...(zone && { zone }), ...(relais && { relais }) },
});
setSent(`Message envoyé à ${result.destinataires} bénéficiaire${result.destinataires > 1 ? 's' : ''}.`);
```

##### Écran « Zones » — admin web

![Écran « Zones »](captures/web/admin-zones.png)

| | |
|---|---|
| **Fichier** | `admin-web/src/pages/ZonesPage.tsx` |
| **Routes** | `GET`, `POST /admin/zones` ; `PATCH`, `DELETE /admin/zones/:id` |

**Contenu**
1. L'arbre région › département › commune › quartier (et structures de santé), en tableau : zone, type, **code DHIS2**, nombre de femmes et d'agents, état. « + Nouvelle région » crée une zone de premier niveau.
2. Actions : **+ Sous-zone**, **Modifier** (nom, type, code DHIS2, parent), **Désactiver** (les sous-zones le sont aussi), **Supprimer** (seulement une zone vide).
3. Renommer ou déplacer une zone réécrit le secteur affiché de tous les comptes qui en dépendent.

##### Écran « Journal » — admin web

![Écran « Journal »](captures/web/admin-journal.png)

| | |
|---|---|
| **Fichier** | `admin-web/src/pages/SupervisionPages.tsx` (`JournalPage`) |
| **Routes** | `GET /admin/journal?action=&acteur=&cible=&page=` |

Le journal d'audit : date, action, personne (avec son adresse IP), cible, et les **noms** des champs modifiés (jamais leur contenu, sauf une courte liste comme le rôle ou le statut). Colonnes : date, action, par (avec l'adresse IP), concerne, détails. Un filtre par type d'action ; le lien « Voir l'historique » d'une fiche ouvre le journal filtré sur ce compte. Les entrées sont gardées 2 ans.

##### Écran « État du système » — admin web

![Écran « État du système »](captures/web/admin-systeme.png)

| | |
|---|---|
| **Fichier** | `admin-web/src/pages/SupervisionPages.tsx` (`SystemPage`) |
| **Routes** | `GET /admin/systeme` |

**Contenu**
1. Quatre cartes : **Base de données** (en ligne, temps de réponse, taille), **Quota Atlas gratuit** (part utilisée sur 512 Mo), **Dernière sauvegarde** (« Non configurée » sur la démo), **En ligne depuis**.
2. **Serveur** : version de l'API, release déployée, Node.js et environnement, mémoire du processus, mémoire libre du serveur, charge (1, 5, 15 min), envoi d'e-mails (configuré ou non).
3. **Sauvegardes et sécurité** : échecs de connexion et exports de données des dernières 24 heures, chacun lié au journal filtré, et l'état de la copie hors du VPS quand elle est configurée.

#### 5.12.6 Indicateurs et exports

| Méthode | Route | Journal | Réponse |
|---|---|---|---|
| GET | `/admin/indicateurs` | | 200, `Indicators` |
| GET | `/admin/indicateurs/agents` | | 200, activité de chaque agent |
| GET | `/admin/exports/indicateurs.csv` | `export.indicateurs` | fichier CSV |
| GET | `/admin/exports/indicateurs-mensuels.csv` | `export.indicateurs_mensuels` | fichier CSV |
| GET | `/admin/exports/agents.csv` | `export.agents` | fichier CSV |
| GET | `/admin/exports/beneficiaires.csv` | `export.beneficiaires` | fichier CSV (identité et rattachement, **jamais** de données de santé) |
| GET | `/admin/dhis2/configuration` | | 200, `{ dataSet, idScheme, elements[], elementsRelies, zonesAvecCode, pret, manque[] }` |
| GET | `/admin/exports/dhis2.adx` | `export.dhis2` | fichier XML IHE ADX du mois |

Filtres des indicateurs et des CSV : `?du=AAAA-MM-JJ&au=AAAA-MM-JJ` (3 ans au plus, jours entiers à l'heure du Niger), `?relais=<id>`, `?secteur=<texte>`, `?zone=<id>` (sous-zones comprises). L'export DHIS2 exige `?mois=AAAA-MM`, sans dépasser le mois en cours.

`Indicators` regroupe, par blocs : `beneficiaires` (total, nouvelles, inscrites par un agent, taux de consentement…), `grossesse` (CPN1, CPN1 précoce, CPN4+ et leurs taux), `vaccination` (Penta3, RR1, enfants complètement vaccinés parmi les 12–23 mois, Td2+ des mamans), `planification` (utilisatrices, répartition par méthode, arrêts, renouvellements en retard), `alertes` (par statut, par signe, taux traitées, délai médian), `agents` et une série `parMois`. Un taux vaut `null` quand son dénominateur est nul.

Les CSV passent par `utils/csv.ts` : séparateur `;`, marque UTF-8 pour Excel, protection contre l'injection de formules, `Cache-Control: no-store`.

**Erreur** : 503 sur l'export DHIS2 tant que les codes du ministère manquent ; le message liste ce qui manque. **Statut DHIS2 : Partiel** (export prêt, codes nationaux et envoi automatique à venir).

**Écrans concernés**

##### Écran « Indicateurs » — admin web

![Écran « Indicateurs »](captures/web/admin-indicateurs.png)

| | |
|---|---|
| **Fichier** | `admin-web/src/pages/IndicatorsPage.tsx` |
| **Routes** | `GET /admin/indicateurs`, `GET /admin/indicateurs/agents`, `GET /admin/exports/*.csv`, `GET /admin/dhis2/configuration`, `GET /admin/exports/dhis2.adx` |

**Déroulement**
1. Des raccourcis de période (30 derniers jours, 3 derniers mois, 12 derniers mois, depuis le 1ᵉʳ janvier) et des filtres **Du / Au**, **Agent**, **Zone** (sous-zones comprises) et **Secteur**, tous gardés dans l'adresse de la page.
2. Quatre cartes de synthèse : Bénéficiaires, Grossesses suivies (avec CPN4+), Couverture Penta 3 (enfants de 12 à 23 mois), Utilisatrices PF.
3. Le détail par rubrique (tableau ci-dessous).
4. **Évolution par mois** : un graphique en barres, une série à la fois (« Nouvelles bénéficiaires »…), avec sa vue en tableau pour le lecteur d'écran.
5. **Activité des agents**.
6. Les **exports CSV** (Indicateurs, Par mois, Activité des agents, Liste des bénéficiaires) et, en bas de page, l'**Export DHIS2 (format ADX)** : le nombre de zones et d'indicateurs reliés, le choix du mois et « Télécharger le fichier ADX ». Le bouton reste grisé, avec « Pas encore prêt. Il manque : … », tant que le Ministère n'a pas fourni les codes.

**Indicateurs affichés par rubrique**

| Rubrique | Indicateurs affichés |
|---|---|
| Bénéficiaires | Inscrites (comptes actifs), nouvelles sur la période, rattachées à un agent, partage du suivi accepté, connectées à l'app |
| Grossesse et CPN | Grossesses suivies, avec au moins une CPN, CPN 1 avant 12 semaines, 4 CPN ou plus, visites CPN notées |
| Vaccination | Enfants de 12 à 23 mois, Penta 3, RR 1 (rougeole-rubéole), complètement vaccinés, mamans avec Td 2 ou plus, doses enregistrées |
| Planification familiale | Utilisatrices actives, nouvelles utilisatrices, arrêts, renouvellements en retard ; méthodes utilisées et raisons d'arrêt |
| Alertes | Alertes reçues, traitées, délai médian de traitement ; signes signalés |

Un export ne peut pas être un simple lien : le lien ne porterait pas le jeton. Il passe par `download()`, qui fait la requête avec le jeton puis enregistre le fichier :

```tsx
// admin-web/src/pages/IndicatorsPage.tsx
const data = useApi((signal) => api<Indicators>('/admin/indicateurs', { query, signal }), key);
…
async function exportCsv(path: string) {   // ex. '/admin/exports/indicateurs.csv'
  setExporting(path);
  try {
    await download(path, query);            // même filtres que l'écran
  } catch (err) {
    setExportError(errorMessage(err));
  } finally {
    setExporting(null);
  }
}
```

### 5.13 Messages vocaux — `/vocaux`

| Méthode | Route | Accès | Journal | Réponse |
|---|---|---|---|---|
| GET | `/vocaux/:id/lien` | `relais`, `admin` | `vocal.ecoute` | 200, `{ url, expiresIn: 300 }` |
| GET | `/vocaux/:id/audio` | lien signé | | 200, le fichier audio |

La balise `<audio>` du navigateur ne peut pas envoyer le jeton de connexion. L'admin web demande donc un **lien signé** (HMAC, valable 5 minutes) puis le donne au lecteur :

```text
/api/vocaux/<id>/audio?exp=<horodatage>&sig=<signature>
```

Droits d'écoute : l'agent destinataire ; un admin seulement pour les vocaux joints à une alerte et ceux de femmes sans agent. Sinon 404. La première écoute remplit `ecouteLe` et `ecoutePar`.

#### Écrans concernés

##### Écran « Messages vocaux » et bouton « Écouter » — admin web et espace agent

![Écran « Messages vocaux » de l'admin web](captures/web/admin-vocaux.png)

| | |
|---|---|
| **Fichiers** | `admin-web/src/pages/VoiceMessagesPage.tsx`, `admin-web/src/components/VoicePlayer.tsx` |
| **Routes** | `GET /admin/vocaux` ou `GET /relais/vocaux`, puis `GET /vocaux/:id/lien` et `GET /vocaux/:id/audio` |

**Contenu** : les messages vocaux avec la femme, la date, la durée, l'origine (« Alerte : <signe> » ou assistant) et l'état (**Nouveau** ou **Écouté**). Côté admin, la page ne liste que les messages envoyés depuis l'assistant par des femmes qui n'ont pas encore d'agent ; les vocaux joints aux alertes s'écoutent depuis le détail de l'alerte (5.12.2). Côté agent, elle liste tous les vocaux de ses bénéficiaires.

**Comment l'écoute fonctionne** : la balise `<audio>` ne peut pas envoyer le jeton de connexion. Le bouton demande donc d'abord un **lien signé valable 5 minutes** sur la même origine, ce qui garde la politique de sécurité (CSP) de l'admin web inchangée. Chaque demande de lien est inscrite au journal (`vocal.ecoute`) et marque le message comme écouté.

```tsx
// admin-web/src/components/VoicePlayer.tsx
async function listen() {
  setLoading(true);
  setError(null);
  try {
    const link = await api<{ url: string }>(`/vocaux/${id}/lien`);   // lien signé, 5 min
    setUrl(link.url);                                                 // → <audio src={url} autoPlay>
    onListened?.();
  } catch (err) {
    setError(errorMessage(err));
  } finally {
    setLoading(false);
  }
}
```

### 5.14 Façade FHIR R4 — `/fhir`

**Statut : Partiel** (lecture seule ; l'écriture et l'identifiant national sont prévus). Fichiers : `routes/fhir.routes.ts`, `services/fhir.service.ts`, `services/fhir/`. Réponses en `application/fhir+json` ; erreurs au format `OperationOutcome` (gestionnaire d'erreurs propre, qui ne touche pas au contrat `{ message, errors }` du reste de l'API).

| Méthode | Route | Accès | Journal (agent) | Réponse |
|---|---|---|---|---|
| GET | `/fhir/metadata` | public | | `CapabilityStatement` |
| GET | `/fhir/CodeSystem` | public | | `Bundle` des codes locaux |
| GET | `/fhir/CodeSystem/:id` | public | | `CodeSystem` |
| GET | `/fhir/Location`, `/fhir/Organization` | connectée | | `Bundle` (annuaire mCSD, paramètres ITI-90) |
| POST | `/fhir/Location/_search`, `/fhir/Organization/_search` | connectée | | idem, paramètres en formulaire |
| GET | `/fhir/Location/:id`, `/fhir/Organization/:id` | connectée | | la zone |
| GET | `/fhir/Patient/:id` | `user`, `relais` | `fhir.lecture` | `Patient` |
| GET | `/fhir/Patient/:id/$everything` | `user`, `relais` | `fhir.dossier` | `Bundle` du dossier complet |
| GET | `/fhir/{type}?patient=<id>` | `user`, `relais` | `fhir.recherche` | `Bundle` de recherche |

`{type}` vaut `RelatedPerson`, `EpisodeOfCare`, `Encounter`, `Observation` ou `Immunization` ; `patient` accepte `<id>` comme `Patient/<id>`.

Règles d'accès, les mêmes que le reste de l'API :

- une femme lit son dossier et celui de ses enfants ;
- un agent lit seulement les femmes qui lui sont assignées **et** consentantes, et chaque lecture est journalisée ;
- un admin ne lit que l'annuaire (403 sur les données de santé) ;
- tout autre cas : 404.

Exemple :

```http
GET /api/fhir/Immunization?patient=Patient/6650c0ffee0000000000abcd
Authorization: Bearer <JWT>
Accept: application/fhir+json
```

La correspondance entre collections et ressources (codes LOINC, CVX, ATC, types de vaccins SMART de l'OMS, profils mCSD) et l'avancement de chaque norme sont détaillés dans `NORMES.md`.

---

## 6. Fichiers hors de la base

**Statut : Disponible.** Trois types de fichiers vivent sur le disque du VPS, dans le dossier `shared/` qui survit aux déploiements, et jamais dans MongoDB Atlas (quota M0 de 512 Mo).

| Dossier (variable) | Contenu | Données personnelles | Sauvegardé |
|---|---|---|---|
| `shared/vocaux` (`VOICE_DIR`) | Messages vocaux des femmes | **Oui** (données de santé) | Non |
| `shared/vocaux/guides` | Voix enregistrées des explications d'écrans | Non | Non |
| `shared/models` (`ASSISTANT_MODEL_DIR`) | Modèle `multilingual-e5-small` de l'assistant (~120 Mo) | Non | Non (re-téléchargeable) |
| `shared/backups` (`BACKUP_DIR`) | Sauvegardes de la base | **Oui** | Ce sont les sauvegardes |

### 6.1 Messages vocaux

Le corps de la requête est l'audio brut, lu par `middlewares/audioBody.middleware.ts` (`express.raw`). Avant écriture, `voice.service.checkAudio()` vérifie :

| Contrôle | Règle |
|---|---|
| Taille | 2 Mo au plus (413 sinon) ; 5 Mo pour les explications d'écrans |
| Type annoncé | `audio/mp4`, `audio/m4a`, `audio/x-m4a`, `audio/aac`, `audio/mpeg`, `audio/ogg`, `audio/webm`, `audio/wav` (415 sinon) |
| Contenu réel | les premiers octets doivent correspondre au format annoncé (signature du fichier) |
| Contenu vide | 422 |

Le fichier est rangé par mois sous le nom `AAAA-MM/<id du document>.<extension>` ; le document `VoiceMessage` ne garde que son chemin relatif (`fichier`, `select: false`). À la lecture, le chemin est résolu puis contrôlé pour rester dans `VOICE_DIR`.

**nginx** : le corps des requêtes est limité à 100 Ko, sauf pour les routes `…/vocal` (bloc `location` dédié dans `backend/deploy/nginx-api.conf`) et pour l'envoi d'une explication d'écran dans l'admin web (6 Mo, `admin-web/deploy/nginx-admin.conf`).

**Cycle de vie** : écouté par l'agent (ou l'équipe), supprimé après 1 an par la tâche planifiée, ou avec le compte de la femme.

### 6.2 Explications des écrans

Les voix enregistrées dans l'admin web sont rangées sous `VOICE_DIR/guides/`. Une version publiée est servie publiquement par `GET /guides/:onglet/:langue/audio?v=<version>`, avec un cache long ; l'application télécharge chaque version une seule fois et la garde pour l'écoute hors connexion.

### 6.3 Modèle de l'assistant

Au premier démarrage, `@huggingface/transformers` télécharge le modèle dans `ASSISTANT_MODEL_DIR`, puis `warmUp()` le charge en mémoire au lancement de l'API. Si le chargement échoue, l'assistant passe en recherche par mots-clés et l'API continue de fonctionner.

---

## 7. Tâches planifiées

**Statut : Disponible.** Pas de `cron` système : les tâches sont des applications PM2 relancées à heure fixe (`cron_restart`, `autorestart: false`), déclarées dans `backend/ecosystem.config.cjs`. Rien n'est à installer en root.

| Application PM2 | Script | Horaire (heure du serveur) | Rôle |
|---|---|---|---|
| `lahiyarouwa-api` | `dist/server.js` | permanent, 2 instances en cluster, redémarrage au-delà de 1,2 Go | L'API |
| `lahiyarouwa-backup` | `dist/scripts/backup.js` | `30 2 * * *` (02:30) et après chaque déploiement | Sauvegarde de la base |
| `lahiyarouwa-notifications` | `dist/scripts/notifications.js` | `0 7,17 * * *` (07:00 et 17:00) | Rappels, purge, comptes inactifs |

### 7.1 Déroulement de la tâche de notifications

```ts
// src/scripts/notifications.ts (simplifié)
await connectDatabase();
const result = await generateReminderNotifications();   // 7.2
const purges = await purgeOld();                         // vocaux de plus d'un an
const inactifs = await processInactiveAccounts();        // 7.3
await disconnectDatabase();
```

Chaque étape écrit un résumé chiffré dans le journal PM2, sans donnée personnelle.

### 7.2 Rappels et notifications

Pour chaque femme qui accepte les rappels (`notificationsActives`), la tâche calcule les rappels unifiés (CPN, PF, vaccins des enfants) et crée une notification à trois moments au plus : **la veille**, **le jour J** et **une fois en cas de retard**. La clé `cle` (unique par femme) empêche de créer deux fois la même notification, même si la tâche tourne deux fois par jour. Les vaccins d'un même enfant prévus le même jour, ou en retard, sont regroupés en une seule notification.

Les autres notifications naissent au fil de l'eau, dans l'API :

| Type | Déclencheur |
|---|---|
| `alerte` | Un agent ou un admin change le statut d'une alerte |
| `message` | Un admin envoie un message (`POST /admin/messages`) |
| `conseil` | Un admin publie un conseil en français (une seule fois par conseil) |

L'application récupère les notifications (`GET /notifications`) à l'ouverture, toutes les 5 minutes quand elle est ouverte, et environ toutes les 15 minutes en arrière-plan sur Android (`workmanager`), puis les affiche avec `flutter_local_notifications`. Il n'y a pas de Firebase.

### 7.3 Comptes inactifs

`services/inactivity.service.ts` applique la règle de conservation de la politique de confidentialité :

```mermaid
flowchart LR
  A["Dernière connexion<br/>(ou création)"] -->|3 ans sans connexion| B["Notification d'avertissement<br/>inactiviteAvertieLe = maintenant<br/>journal : compte.avertissement_inactivite"]
  B -->|connexion| A
  B -->|30 jours de plus| C["deleteUserAndData()<br/>journal : compte.suppression_inactivite"]
```

Seuls les comptes de bénéficiaires sont concernés ; toute connexion efface l'avertissement.

---

## 8. Sauvegardes et restauration

Atlas M0 ne fournit aucune sauvegarde : l'API fait les siennes.

### 8.1 Sauvegarde locale

**Statut : Disponible.** `src/scripts/backup.ts` (`npm run backup`) :

1. lit **toutes** les collections (une nouvelle collection est donc couverte sans rien déclarer) ;
2. les écrit en EJSON compressé (gzip), sans outil externe (pas de `mongodump`) : `lahiyarouwa-AAAAMMJJ-HHMMSS.ejson.gz` (heure UTC) ;
3. garde les `BACKUP_KEEP` dernières (14 par défaut) dans `shared/backups/` et supprime les plus anciennes.

L'écran « État du système » de l'admin web affiche la dernière sauvegarde et signale un retard.

### 8.2 Copie chiffrée hors du VPS

**Statut : Prévu (code Disponible, non activé).** Le code est en production ; il s'active dès que `BACKUP_S3_BUCKET` est défini. Le choix du fournisseur de stockage reste à faire.

```mermaid
sequenceDiagram
  participant B as backup.ts (VPS)
  participant C as crypto.ts
  participant S as Stockage S3
  B->>C: fichier .ejson.gz
  C->>C: clé AES-256 aléatoire, chiffrement GCM
  C->>C: clé AES chiffrée avec la clé publique RSA-4096 de l'équipe
  C-->>B: fichier .lhyb (en-tête LHYB)
  B->>S: PUT signé (SigV4, sans SDK)
  S-->>B: 200 ou code d'erreur
  B->>B: hors-site.json (date, taille, ou erreur)
```

Points clés :

- le VPS ne détient **que la clé publique** (`BACKUP_PUBLIC_KEY_FILE`) : un attaquant qui prend le serveur ne peut pas lire les copies ;
- aucune donnée en clair ne quitte le VPS ;
- seul le code d'erreur S3 est conservé, jamais la réponse complète.

Commandes, à lancer sur un poste de l'équipe :

| Commande | Rôle |
|---|---|
| `npm run backup:keygen` | Crée la paire de clés RSA-4096 ; la clé privée est protégée par une phrase secrète et reste hors du VPS |
| `npm run backup:decrypt -- <fichier.lhyb>` | Déchiffre une copie avec la clé privée |

### 8.3 Restauration

`npm run restore -- <fichier> [--confirm]` (`src/scripts/restore.ts`) :

- sans `--confirm`, inspecte le fichier (collections, nombre de documents) sans rien écrire et sans avoir besoin du `.env` ;
- avec `--confirm`, remplace le contenu des collections par celui de la sauvegarde.

La procédure complète, y compris en cas d'incident, est dans `backend/README.md` et `docs/procedure-incident.md`.

---

## 9. État et évolutions prévues

| Élément | Statut | Ce qui reste |
|---|---|---|
| Comptes, double authentification, mots de passe | Disponible | |
| Grossesse, CPN, enfants, vaccins, PF, rappels | Disponible | |
| Alertes et messages vocaux | Disponible | Liste des alertes dans l'app mobile (la route existe) |
| Contractions | Disponible | Historique dans l'app mobile (la route existe) |
| Notifications sans Firebase | Disponible | Synchronisation de fond sur iOS |
| Assistant santé (FAQ, 3 langues) | Disponible | Traductions hausa et zarma à compléter par l'équipe |
| Espace agent, zones, indicateurs, exports | Disponible | |
| Journal d'audit, supervision | Disponible | |
| Façade FHIR R4 (lecture), annuaire mCSD | Partiel | Écriture FHIR et identifiant national : besoin d'un partenaire et du ministère |
| Export DHIS2 (ADX) | Partiel | Codes des éléments de données du ministère ; envoi automatique |
| Sauvegarde locale | Disponible | |
| Copie chiffrée hors site | Prévu | Choisir le fournisseur, renseigner les variables `BACKUP_S3_*` |
| Serveur vocal interactif (SVI) | Prévu | Accès par téléphone simple, en langues locales |
| Épinglage de certificat dans l'app | Prévu | Voir la liste de sécurité de `CLAUDE.md` |

Le détail de l'alignement sur les normes (FHIR, DHIS2/ADX, mCSD, SMART de l'OMS, OWASP ASVS, protection des données, WCAG) est suivi dans `NORMES.md` ; la revue ASVS niveau 2 et ses écarts dans `docs/securite-asvs.md`.

---

## 10. Annexes

### Annexe A — Liste des routes

| Domaine | Méthode et route | Accès |
|---|---|---|
| Santé du service | GET `/health` | public |
| Compte | POST `/auth/register`, `/auth/login`, `/auth/login/verify`, `/auth/login/resend`, `/auth/password/forgot`, `/auth/password/reset` | public |
| Compte | GET, PATCH, DELETE `/auth/me` ; POST `/auth/me/consentement`, `/auth/me/password` ; GET `/auth/me/agent` | connectée |
| Grossesse | GET, PUT `/grossesse` ; POST `/grossesse/terminer` ; GET `/grossesse/cpn` ; PUT `/grossesse/cpn/:numero` | connectée |
| Enfants | GET, POST `/enfants` ; GET, PATCH, DELETE `/enfants/:id` | connectée |
| Vaccins | GET `/vaccins` ; GET, POST `/vaccinations` ; GET `/vaccinations/calendrier` ; DELETE `/vaccinations/:id` | connectée |
| Contractions | GET, POST `/contractions` ; DELETE `/contractions/:id` | connectée |
| Alertes | GET, POST `/alertes` ; POST `/alertes/:id/vocal` | connectée |
| Contenus publics | GET `/conseils`, `/nutrition`, `/guides`, `/guides/:onglet/:langue/audio`, `/planification/methodes`, `/planification/methodes/:code`, `/assistant/langues` | public |
| Nutrition | GET `/nutrition/pour-moi` | connectée |
| Planification | GET, POST, PATCH `/planification/ma-methode` ; POST `…/renouvellement`, `…/arret` ; GET `/planification/historique` | connectée |
| Rappels | GET `/rappels` | connectée |
| Notifications | GET `/notifications` ; POST `/notifications/lues` | connectée |
| Assistant | POST `/assistant/question`, `/assistant/avis`, `/assistant/vocal` ; GET `/assistant/suggestions`, `/assistant/faq/:id` | connectée |
| Agent | GET `/relais/tableau-de-bord`, `/relais/beneficiaires`, `/relais/beneficiaires/:id`, `…/:id/suivis`, `/relais/a-relancer`, `/relais/alertes`, `/relais/vocaux`, `/relais/zones` ; POST `/relais/beneficiaires`, `…/:id/suivis` ; PATCH `/relais/alertes/:id` | relais |
| Vocaux | GET `/vocaux/:id/lien` | relais, admin |
| Vocaux | GET `/vocaux/:id/audio` | lien signé |
| Admin, comptes | GET `/admin/stats`, `/admin/relais` ; GET, POST `/admin/users` ; GET, PATCH, DELETE `/admin/users/:id` ; POST `…/:id/password-link`, `…/:id/reset-password` | admin |
| Admin, alertes | GET `/admin/alertes`, `/admin/vocaux` ; PATCH `/admin/alertes/:id` | admin |
| Admin, contenus | GET, POST `/admin/{conseils,vaccins,cpn-etapes,methodes-pf,nutrition,assistant-faq}` ; GET, PATCH, DELETE `…/:id` | admin |
| Admin, assistant | GET `/admin/assistant/stats`, `/admin/assistant/questions`, `/admin/assistant/reglages` ; PATCH `/admin/assistant/reglages/:langue` | admin |
| Admin, explications | GET `/admin/guides` ; PATCH `/admin/guides/:onglet/:langue` ; GET, PUT, DELETE `…/audio` | admin |
| Admin, pilotage | GET, POST `/admin/messages` ; GET, POST `/admin/zones` ; PATCH, DELETE `/admin/zones/:id` ; GET `/admin/journal`, `/admin/systeme` | admin |
| Admin, indicateurs | GET `/admin/indicateurs`, `/admin/indicateurs/agents`, `/admin/dhis2/configuration`, `/admin/exports/{indicateurs,indicateurs-mensuels,agents,beneficiaires}.csv`, `/admin/exports/dhis2.adx` | admin |
| FHIR | GET `/fhir/metadata`, `/fhir/CodeSystem`, `/fhir/CodeSystem/:id` | public |
| FHIR | GET `/fhir/{Location,Organization}`, `…/:id` ; POST `…/_search` | connectée |
| FHIR | GET `/fhir/Patient/:id`, `/fhir/Patient/:id/$everything`, `/fhir/{type}?patient=` | user, relais |

### Annexe B — Variables d'environnement

Les valeurs sont dans `shared/.env` sur le VPS (jamais dans le dépôt) ; `backend/.env.example` liste les noms avec des valeurs d'exemple. Aucune valeur réelle n'est donnée ici.

| Variable | Obligatoire | Défaut | Rôle |
|---|---|---|---|
| `NODE_ENV` | non | `development` | `production` sur le VPS |
| `PORT` | non | 3000 | Port d'écoute (derrière nginx) |
| `MONGODB_URI` | **oui** | | Connexion à MongoDB Atlas |
| `JWT_SECRET` | **oui** | | Secret de signature des jetons |
| `JWT_EXPIRES_IN` | non | `7d` | Durée des sessions des bénéficiaires |
| `JWT_STAFF_EXPIRES_IN` | non | `12h` | Durée des sessions des agents et admins |
| `CORS_ORIGIN` | non | | Origine autorisée (l'admin web en production, jamais `*`) |
| `TRUST_PROXY` | non | 0 | Nombre de proxys devant l'API (1 avec nginx) |
| `WEB_APP_URL` | non | adresse de l'admin web | Base des liens envoyés par e-mail |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | en production | | Envoi des e-mails (relais SMTP Brevo) |
| `BACKUP_DIR` | non | | Dossier des sauvegardes |
| `BACKUP_KEEP` | non | 14 | Sauvegardes gardées |
| `BACKUP_PUBLIC_KEY_FILE` | pour la copie hors site | | Clé publique RSA de l'équipe |
| `BACKUP_S3_ENDPOINT`, `BACKUP_S3_REGION`, `BACKUP_S3_BUCKET`, `BACKUP_S3_PREFIX`, `BACKUP_S3_ACCESS_KEY_ID`, `BACKUP_S3_SECRET_ACCESS_KEY` | pour la copie hors site | | Stockage compatible S3 ; `BACKUP_S3_BUCKET` active la copie |
| `VOICE_DIR` | non | | Dossier des messages vocaux |
| `ASSISTANT_MODEL`, `ASSISTANT_MODEL_DIR` | non | `Xenova/multilingual-e5-small` | Modèle de l'assistant et son dossier |
| `ASSISTANT_SEMANTIC` | non | activé | `off` : recherche par mots-clés seulement |
| `ADMIN_PASSWORD` | non | | Uniquement pour `create-admin` non interactif |

### Annexe C — Glossaire

| Terme | Définition |
|---|---|
| ADX | Format XML d'échange de données agrégées (profil IHE), accepté par DHIS2 |
| Agent, relais | Agent de santé communautaire qui suit des femmes sur le terrain |
| ASVS | Norme de vérification de la sécurité des applications de l'OWASP |
| CPN | Consultation prénatale |
| DDR | Date des dernières règles |
| DHIS2 | Logiciel du système national d'information sanitaire |
| DSRSE | Direction du ministère de la Santé qui valide les contenus médicaux (calendriers, messages) |
| EJSON | JSON étendu de MongoDB, qui garde les types (dates, identifiants) |
| FHIR | Norme HL7 d'échange de données de santé (version R4 ici) |
| HMAC | Empreinte calculée avec une clé secrète ; sert aux codes, liens et URL signées |
| IHE mCSD | Profil d'annuaire des structures et zones de santé |
| JWT | Jeton signé qui prouve la connexion |
| PF | Planification familiale |
| PM2 | Gestionnaire de processus Node.js sur le VPS |
| SA | Semaines d'aménorrhée (depuis la DDR) |
| SigV4 | Méthode de signature des requêtes vers un stockage compatible S3 |
| SVI | Serveur vocal interactif |
| TTL | Durée de vie : MongoDB supprime le document quand elle est dépassée |
