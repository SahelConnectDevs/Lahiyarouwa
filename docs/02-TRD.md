# TRD — Document des exigences techniques

**Plateforme Lahiyar Ouwa Da Yaro** — suivi de la santé maternelle et infantile et de la planification familiale

| | |
|---|---|
| **Document** | TRD (Technical Requirements Document), 2ᵉ des six documents techniques : PRD, TRD, APF, DBD, BSD, IPD |
| **Version** | 1.0 |
| **Date** | 25 décembre 2026 |
| **Code décrit** | dépôt `SahelConnectDevs/Lahiyarouwa`, branche `main` : application mobile (racine), `backend/`, `admin-web/`, `website/` |
| **Public** | développeurs qui maintiennent ou reprennent la plateforme ; responsables techniques de l'ONG ; jury et partenaires techniques |
| **Langue** | français |

> Ce document fixe **les exigences techniques** de la plateforme et dit, pour chacune, si elle est tenue aujourd'hui. Chaque exigence porte un statut :
> - **Disponible** : en production, vérifié dans le code ou par un test ;
> - **Partiel** : en place, mais une partie reste à faire (précisée) ;
> - **Prévu** : pas encore construit.
>
> Tout ce qui est écrit ici a été relu contre le code et les fichiers de configuration du dépôt. Le document ne contient aucun secret (mot de passe, clé) ni l'adresse IP des serveurs.

## Sommaire

1. [Introduction](#1-introduction)
2. [Contexte et contraintes](#2-contexte-et-contraintes)
3. [Architecture d'ensemble](#3-architecture-densemble)
4. [Choix techniques](#4-choix-techniques)
5. [Exigences par composant](#5-exigences-par-composant)
6. [Sécurité](#6-sécurité)
7. [Protection des données personnelles](#7-protection-des-données-personnelles)
8. [Performance et capacité](#8-performance-et-capacité)
9. [Disponibilité, sauvegarde et reprise](#9-disponibilité-sauvegarde-et-reprise)
10. [Accessibilité et langues](#10-accessibilité-et-langues)
11. [Interopérabilité](#11-interopérabilité)
12. [Qualité, tests et intégration continue](#12-qualité-tests-et-intégration-continue)
13. [Environnements et déploiement](#13-environnements-et-déploiement)
14. [Exploitation et supervision](#14-exploitation-et-supervision)
15. [Services externes](#15-services-externes)
16. [Écarts connus et évolutions prévues](#16-écarts-connus-et-évolutions-prévues)
17. [Annexes](#17-annexes)

---

## 1. Introduction

### 1.1 Objet

Lahiyar Ouwa Da Yaro (« la santé de la mère et de l'enfant » en haoussa) est une plateforme numérique qui accompagne les femmes du Niger pendant la grossesse, après l'accouchement et pour la planification familiale. Elle comprend quatre parties, toutes dans le même dépôt :

| Partie | Technologie | Utilisateurs | Adresse |
|---|---|---|---|
| Application mobile | Flutter (Dart) | les femmes (bénéficiaires) | Google Play (paquet `com.sahelconnect.lahiyarouwa`) |
| API | Node.js, Express, TypeScript, MongoDB | les trois clients ci-dessous | `api.lahiyarouwadayaro.com` |
| Admin web et espace agent | React, TypeScript, Vite | l'équipe du projet (administrateurs) et les agents de santé communautaires (« relais ») | `admin.lahiyarouwadayaro.com` |
| Site vitrine | HTML, CSS et JavaScript statiques | le public, Google Play | `lahiyarouwadayaro.com` |

Ce document répond à trois questions :
- **quelles exigences techniques** la plateforme doit tenir : sécurité, protection des données, performance, disponibilité, accessibilité, interopérabilité, qualité ;
- **pourquoi** chaque technologie a été choisie, et quelles solutions ont été écartées ;
- **où en est** chaque exigence : ce qui est en place, ce qui est partiel, ce qui reste à faire.

### 1.2 Ce qui n'est pas dans ce document

| Sujet | Document |
|---|---|
| Besoins des utilisatrices, objectifs du projet, fonctionnalités attendues | PRD |
| Parcours des utilisatrices écran par écran | APF |
| Charte graphique, composants d'interface, règles de mise en page | DBD |
| Détail des routes de l'API, des collections et de leurs champs | BSD |
| Planning, lots de travail, mise en service | IPD |

Quand une exigence dépend d'un détail décrit ailleurs, le document renvoie à la section concernée au lieu de la répéter.

### 1.3 Comment lire ce document

- Chaque exigence porte un **identifiant** de la forme `EX-<DOMAINE>-<numéro>`, par exemple `EX-SEC-04`. Les domaines sont : `ARC` (architecture), `MOB` (application mobile), `API`, `WEB` (admin web), `SIT` (site vitrine), `SEC` (sécurité), `DON` (données personnelles), `PERF` (performance), `DISP` (disponibilité), `ACC` (accessibilité), `INT` (interopérabilité), `QUA` (qualité), `ENV` (environnements), `EXP` (exploitation).
- Chaque exigence est suivie de son **statut** et de **l'endroit du code** qui la tient.
- L'[annexe A](#annexe-a--matrice-des-exigences) rassemble toutes les exigences dans un seul tableau.

### 1.4 Vocabulaire

| Terme | Sens |
|---|---|
| Bénéficiaire | femme qui utilise l'application mobile (rôle `user`) |
| Agent, relais | agent de santé communautaire qui accompagne des bénéficiaires (rôle `relais`) |
| Administrateur | membre de l'équipe du projet qui gère la plateforme (rôle `admin`) |
| CPN | consultation prénatale |
| PF | planification familiale |
| DDR | date des dernières règles |
| VPS | serveur privé virtuel qui héberge l'API et l'admin web |
| Atlas | MongoDB Atlas, service de base de données hébergée |
| JWT | jeton de session signé (JSON Web Token) |
| 2FA | double authentification (ici : mot de passe puis code reçu par e-mail) |
| TTL | durée de vie d'un document, au-delà de laquelle MongoDB l'efface seul |
| DSRSE | Direction de la santé de la reproduction et de la survie de l'enfant (ministère de la Santé), qui valide le contenu médical |
| HAPDP | Haute Autorité de protection des données à caractère personnel du Niger |

---

## 2. Contexte et contraintes

Les choix techniques découlent du terrain. Cette section liste les contraintes qui ont pesé sur eux.

### 2.1 Les utilisatrices

| Contrainte | Conséquence technique |
|---|---|
| Beaucoup de femmes lisent peu ou pas le français | Lecture à voix haute de chaque texte, voix enregistrées en haoussa et en zarma, messages vocaux au lieu de texte, icônes, gros boutons (§10) |
| Langues locales (haoussa, zarma) peu présentes dans les synthèses vocales des téléphones | Enregistrement de vraies voix depuis l'admin web, joué par l'application ; la synthèse vocale n'est qu'un repli (§10.2) |
| Téléphones Android d'entrée de gamme, souvent partagés | Application légère, aucune donnée de santé lisible hors de l'application, jeton dans le stockage sécurisé du système (§6.4) |
| Connexion mobile lente ou intermittente, données payantes | Réponses JSON compactes, délais réseau bornés, audio des explications téléchargé une seule fois puis gardé (§8) |
| Numéro de téléphone plus répandu que l'e-mail | Le compte d'une bénéficiaire est identifié par son téléphone ; l'e-mail est facultatif (§6.2) |

### 2.2 Les données

Les données traitées sont des **données de santé** : grossesse, consultations, vaccinations, méthode de contraception, signes de danger, messages vocaux. Elles imposent :
- un consentement explicite et enregistré ;
- un partage avec l'agent seulement si la femme l'accepte ;
- aucun accès des administrateurs au suivi de santé ;
- la suppression complète du compte à la demande ;
- des durées de conservation tenues par le code.

Le détail est au §7.

### 2.3 Les moyens

| Contrainte | Conséquence technique |
|---|---|
| Projet porté par une ONG, budget limité | Base de données Atlas en offre gratuite (M0, 512 Mo), un seul VPS, aucun service payant à l'usage ; sauvegardes faites par la plateforme elle-même, car l'offre M0 n'en fait pas (§9) |
| Petite équipe de développement | Un seul langage côté serveur et côté web (TypeScript), un seul dépôt, des conventions écrites (`CLAUDE.md`), une intégration continue par partie (§12) |
| Pas de dépendance à un grand fournisseur souhaitée | Notifications sans Firebase, assistant santé calculé sur le VPS sans service d'IA externe, aucune ressource tierce dans les pages web (§4) |

### 2.4 Les obligations extérieures

| Source | Exigence |
|---|---|
| Google Play | Politique de confidentialité publiée, page de suppression de compte, suppression effective depuis l'application, déclaration des autorisations |
| Loi n° 2017-28 modifiée (protection des données, Niger) | Registre des traitements, analyse d'impact, consentement, droits des personnes, formalités auprès de la HAPDP (§7) |
| Ministère de la Santé | Remontée d'indicateurs agrégés vers le DHIS2 national, contenu médical validé par la DSRSE (§11) |

---

## 3. Architecture d'ensemble

### 3.1 Vue générale

```mermaid
flowchart TB
  subgraph Utilisateurs
    direction LR
    F["Bénéficiaire<br/>téléphone Android"]
    AG["Agent communautaire<br/>téléphone ou PC"]
    AD["Administrateur<br/>PC"]
    PUB["Public, Google Play"]
  end
  subgraph Clients
    direction LR
    APP["Application mobile<br/>Flutter"]
    WEB["Admin web + espace agent<br/>React (fichiers statiques)"]
  end
  subgraph VPS["VPS (Ubuntu)"]
    NG["nginx<br/>HTTPS, en-têtes, tailles"]
    API["API Node.js / Express<br/>PM2, 2 instances"]
    T["Tâches PM2<br/>notifications 07:00 et 17:00<br/>sauvegarde 02:30"]
    FS["Disque<br/>audios, sauvegardes,<br/>modèle de l'assistant"]
  end
  SITE["Site vitrine<br/>Hostinger"]
  DB[("MongoDB Atlas")]
  MAIL["Brevo<br/>relais SMTP"]
  HF["Hugging Face<br/>modèle, une fois"]
  S3["Stockage S3<br/>copie chiffrée (prévu)"]
  SIS["Systèmes de santé<br/>FHIR, DHIS2"]

  F --> APP
  AG --> WEB
  AD --> WEB
  PUB --> SITE
  APP -- "HTTPS /api" --> NG
  WEB -- "HTTPS, même origine" --> NG
  SIS -- "HTTPS /api/fhir" --> NG
  NG --> API
  API --> DB
  T --> DB
  API --> FS
  T --> FS
  API --> MAIL
  API -.-> HF
  T -.-> S3
```

**Statut : Disponible.** La copie chiffrée vers un stockage S3 est **Prévue** : le code est prêt, le fournisseur reste à choisir (§9.3).

### 3.2 Composants

| Composant | Rôle | Où il tourne | Code |
|---|---|---|---|
| Application mobile | Suivi de la grossesse, des CPN, des enfants et de leurs vaccins, PF, signes de danger, assistant, notifications | téléphone de la bénéficiaire | `lib/` |
| API | Règles métier, contrôle d'accès, stockage, calcul des rappels et des indicateurs, façade FHIR, export ADX | VPS, PM2 (`lahiyarouwa-api`) | `backend/src/` |
| Tâche des notifications | Rappels de la veille, du jour et en retard ; comptes inactifs ; purge des audios d'un an | VPS, PM2 (`lahiyarouwa-notifications`) | `backend/src/scripts/notifications.ts` |
| Tâche de sauvegarde | Sauvegarde complète de la base chaque nuit, copie chiffrée hors site | VPS, PM2 (`lahiyarouwa-backup`) | `backend/src/scripts/backup.ts` |
| Admin web | Comptes, contenus, alertes, indicateurs, zones, assistant, supervision | navigateur ; fichiers servis par nginx | `admin-web/src/` |
| Espace agent | Bénéficiaires suivies, rendez-vous à relancer, alertes, inscription sur le terrain | navigateur (même site, autre menu) | `admin-web/src/pages/agent/` |
| Site vitrine | Présentation, politique de confidentialité, page de suppression de compte | Hostinger | `website/` |
| Base de données | Toutes les données, sauf les fichiers audio | MongoDB Atlas | modèles dans `backend/src/models/` |

### 3.3 Domaines

| Adresse | Sert | Remarque |
|---|---|---|
| `api.lahiyarouwadayaro.com` | l'API sous `/api`, la sonde `/health` | utilisée par l'application mobile et les systèmes de santé |
| `admin.lahiyarouwadayaro.com` | l'admin web, et `/api/` relayé vers l'API | même origine : ni CORS ni jeton dans un cookie (§6.5) |
| `lahiyarouwadayaro.com` | le site vitrine | redirige aussi les adresses canoniques des codes FHIR locaux vers l'API (§11) |

### 3.4 Exigences d'architecture

**EX-ARC-01 — Un seul serveur de données.** Toutes les données passent par l'API. Ni l'application mobile ni l'admin web n'accèdent directement à la base. **Statut : Disponible.**

**EX-ARC-02 — Une couche par responsabilité.** Le serveur suit `routes → controllers → services → models` : le contrôleur lit la requête et écrit la réponse, le service porte les règles métier. L'application mobile suit `écran → Provider → Repository → ApiClient`. Un écran n'appelle jamais le réseau lui-même. **Statut : Disponible.** Voir BSD §2.2 pour le serveur.

**EX-ARC-03 — Un contrat d'erreur commun.** Toute erreur de l'API a la forme `{ message, errors? }`, où `errors` (`{ champ: raison }`) n'existe que pour une erreur de validation (422). L'application (`lib/core/network/api_client.dart`) et l'admin web (`admin-web/src/api/client.ts`) traduisent ce format de la même façon et déconnectent l'utilisateur sur toute réponse 401. **Statut : Disponible.** La façade FHIR répond en `OperationOutcome`, avec son propre gestionnaire d'erreurs, sans toucher à ce contrat.

**EX-ARC-04 — Un dépôt, des parties indépendantes.** Chaque partie garde ses dépendances, son fichier de verrouillage et sa chaîne de vérification. Un changement dans une partie ne déclenche pas les vérifications des autres. **Statut : Disponible.**

**EX-ARC-05 — Aucune ressource tierce dans les pages web.** Ni police, ni CDN, ni outil de mesure d'audience, dans l'admin web comme dans le site vitrine. Une politique de sécurité du contenu (CSP) stricte l'impose. **Statut : Disponible.** Voir §6.5.

---

## 4. Choix techniques

Pour chaque brique : la technologie retenue, sa version dans le dépôt, la raison du choix et ce qui a été écarté.

### 4.1 Application mobile

| Brique | Choix | Version | Pourquoi | Écarté |
|---|---|---|---|---|
| Cadre | Flutter | SDK Dart `^3.11.4`, Flutter 3.47.8 en CI | Un seul code pour Android (cible principale) et iOS ; rendu identique sur les téléphones d'entrée de gamme ; bonne prise en charge de l'accessibilité | Deux applications natives (coût doublé), React Native |
| État | Provider | `^6.1.2` | Simple, officiellement recommandé, suffisant pour des écrans qui lisent des données et envoient des formulaires | Bloc, Riverpod (plus de concepts pour une petite équipe) |
| Réseau | Dio | `^5.7.0` | Intercepteurs (jeton, erreurs), délais, envoi de fichiers audio | `http` (pas d'intercepteurs) |
| Stockage du jeton | flutter_secure_storage | `^9.2.2` | Keystore Android, Keychain iOS : le jeton n'est jamais lisible en clair | SharedPreferences (en clair) |
| Notifications | flutter_local_notifications + workmanager | `^22.3.3`, `^0.10.10` | Notifications affichées par le téléphone, récupérées sur l'API toutes les 15 minutes environ en arrière-plan (Android) | Firebase Cloud Messaging (dépendance à Google, données transmises à un tiers) |
| Voix | flutter_tts, record, audioplayers | `^4.2.5`, `^7.2.0`, `^6.8.1` | Lecture à voix haute, enregistrement des messages vocaux, lecture des voix enregistrées | — |
| Graphiques | fl_chart | `^1.2.0` | Courbes de suivi | — |
| Chargements | shimmer, loading_animation_widget | `^4.0.0`, `^1.3.0` | Squelettes de liste et animation de chargement à la charte | Indicateur circulaire standard |
| Langue de l'interface | flutter_localizations | SDK | Calendriers et sélecteurs de date en français | — |

Version 22.x de `flutter_local_notifications` gardée volontairement : la 23 exige le SDK Android 37.

### 4.2 API

| Brique | Choix | Version | Pourquoi | Écarté |
|---|---|---|---|---|
| Langage | TypeScript | `^6.0.3` | Types vérifiés à la compilation, même langage que l'admin web | JavaScript seul |
| Exécution | Node.js | 24 LTS (VPS et CI), `>=22` déclaré | Version à support long ; écosystème large | — |
| Cadre HTTP | Express | `^5.2.1` | Simple, connu, gestion native des erreurs asynchrones en version 5 | NestJS (plus lourd), Fastify |
| Base de données | MongoDB (Atlas) + Mongoose | Mongoose 9.11.4 | Documents proches des écrans (grossesse et ses CPN, enfant et ses vaccins) ; offre gratuite hébergée ; index TTL pour la conservation | PostgreSQL (aurait demandé un hébergement ou une offre payante) |
| Validation | express-validator | `^7.3.2` | Chaînes déclaratives par route ; seules les données déclarées atteignent un service | — |
| Sécurité HTTP | helmet, cors, express-rate-limit | `^8.3.0`, `^2.8.6`, `^8.6.2` | En-têtes, origine autorisée, limitation de débit par IP | — |
| Mots de passe | bcryptjs | `^3.0.3` | bcrypt, coût 12, sans module natif à compiler sur le VPS | Argon2 (module natif) |
| Jetons | jsonwebtoken | `^9.0.3` | JWT HS256 avec émetteur et destinataire vérifiés | Sessions en base (plus de requêtes) |
| E-mails | nodemailer | `^10.4.0` | SMTP standard vers Brevo, remplaçable par tout autre relais | SDK propre à un fournisseur |
| Assistant santé | @huggingface/transformers | `^4.3.2` | Calcule sur le VPS la proximité entre la question et les réponses validées (modèle `Xenova/multilingual-e5-small`) ; aucune question ne quitte le serveur | Modèle génératif ou API d'IA externe (§4.4) |
| Tests | Jest, Supertest, mongodb-memory-server | `^30.4.2`, `^7.2.2`, `^11.2.0` | Base MongoDB en mémoire : aucune base à installer, même comportement en local et en CI | Base de test partagée |

Mongoose est figé en 9.11.4 : cette version corrige les failles des versions 9.0 à 9.11.3 avec le pilote MongoDB 7.7.

### 4.3 Admin web

| Brique | Choix | Version | Pourquoi |
|---|---|---|---|
| Interface | React | `^19.3.1` | Composants, large communauté |
| Routage | React Router | `^7.18.5` | Arbre de routes par rôle (administrateur, agent) |
| Construction | Vite | `^8.3.6` | Construction rapide, fichiers statiques servis par nginx |
| Langage | TypeScript | `~7.0.2` | Types partagés avec les réponses de l'API (`src/api/types.ts`) |
| Tests, analyse | Vitest, oxlint | `^5.1.0`, `^1.90.0` | Rapides, sans configuration lourde |

Il n'y a que trois dépendances d'exécution : `react`, `react-dom`, `react-router`. Pas de bibliothèque de composants ni de graphiques : moins de code tiers à surveiller, et rien à charger depuis un autre domaine.

### 4.4 Choix d'architecture

**Un assistant qui choisit, sans écrire.** L'assistant santé ne rédige jamais de texte. Il renvoie la réponse validée la plus proche de la question, parmi les fiches saisies par l'équipe (`FaqEntry`). Raisons :
- un modèle génératif pourrait inventer un conseil médical faux ;
- les questions sont des données sensibles : elles ne quittent pas le serveur ;
- aucun coût à l'usage.

Le modèle d'environ 120 Mo est téléchargé une fois, puis gardé sur le VPS. Si un signe de danger est mentionné, la réponse propose toujours d'aller au centre de santé et de signaler une alerte. Sans modèle, l'assistant compare les mots-clés. **Statut : Disponible.**

**Des notifications sans Firebase.** L'API enregistre les notifications de chaque femme. L'application les récupère et les affiche elle-même. Raisons : pas de compte Google obligatoire, pas de donnée transmise à un tiers, rien à configurer chez un fournisseur. Contrepartie : sur iOS, la récupération en arrière-plan n'est pas faite. **Statut : Partiel** (Android complet, iOS à l'ouverture de l'application seulement).

**PM2 plutôt que des conteneurs.** Un seul VPS, une seule application Node : PM2 suffit pour garder l'API en vie, la redémarrer, la recharger sans coupure et lancer les tâches planifiées (`cron_restart`). Aucun accès root n'est nécessaire pour planifier une tâche. **Statut : Disponible.**

**Des sauvegardes écrites dans le projet.** L'offre M0 d'Atlas ne sauvegarde rien, et l'outil `mongodump` n'est pas installé sur le VPS. Un script Node exporte chaque collection en EJSON compressé, sans outil externe. Une nouvelle collection est sauvegardée sans rien déclarer. **Statut : Disponible.**

**Les fichiers audio hors de la base.** Les messages vocaux et les voix enregistrées sont sur le disque du VPS. La base ne garde que leur chemin. Raison : 512 Mo de base dans l'offre M0. **Statut : Disponible.**

---

## 5. Exigences par composant

### 5.1 Application mobile

**EX-MOB-01 — Plateformes.** Android est la cible publiée (Google Play). Les dossiers iOS, web, Windows, Linux et macOS existent, mais aucune version n'est publiée sur ces plateformes. **Statut : Partiel** (Android seulement).

**EX-MOB-02 — Autorisations au strict nécessaire.** Le manifeste Android déclare trois autorisations, chacune liée à une fonction :

| Autorisation | Pourquoi |
|---|---|
| `INTERNET` | appeler l'API |
| `POST_NOTIFICATIONS` | afficher les rappels |
| `RECORD_AUDIO` | enregistrer un message vocal (alerte, assistant) |

**Statut : Disponible.** Toute nouvelle autorisation doit être justifiée par une fonction et accompagnée de son texte d'explication.

**EX-MOB-03 — Adresse de l'API.** L'application vise l'API de production en HTTPS (`https://api.lahiyarouwadayaro.com/api`), en debug comme en release. Une autre adresse se donne au lancement (`--dart-define=API_BASE_URL=…`), jamais dans le code. **Statut : Disponible.** Attention : une version de debug écrit donc dans la base de production, sauf si l'adresse est changée.

**EX-MOB-04 — Délais réseau.** Connexion et réception limitées à 15 secondes (`lib/core/constants/api_constants.dart`), envoi d'un audio à 1 minute. Un délai dépassé devient une `NetworkException`, affichée comme un problème de connexion. **Statut : Disponible.**

**EX-MOB-05 — Fin de session.** Toute réponse 401 déconnecte l'utilisatrice (`ApiClient.onUnauthorized` → `AuthProvider.forceLogout`), et chaque Provider vide ses données (`reset()`) pour que rien ne passe à la session suivante. **Statut : Disponible.**

**EX-MOB-06 — Écrans imposés.** Tant que le compte a un mot de passe provisoire, l'application impose son changement. Tant que le consentement aux données de santé manque, elle affiche l'écran d'accord. **Statut : Disponible.**

**EX-MOB-07 — Dates envoyées à l'API.** Un jour passé est envoyé comme une date ; aujourd'hui, comme l'instant présent (`Dates.toApiDate`). Sinon, juste après minuit au Niger (UTC+1), « aujourd'hui à minuit UTC » serait pris pour une date future et refusé. **Statut : Disponible.**

**EX-MOB-08 — Thème clair, sombre ou système.** Toutes les couleurs passent par `core/theme/palette.dart`, qui les adapte au thème sombre. **Statut : Disponible.**

**EX-MOB-09 — Usage hors connexion.** L'application a besoin du réseau pour lire et enregistrer le suivi. Fonctionnent sans réseau : les explications des écrans en français (copie dans l'application), les voix enregistrées déjà écoutées (gardées en cache) et les notifications déjà reçues. **Statut : Partiel.** Il n'y a pas de saisie hors connexion avec envoi différé.

### 5.2 API

**EX-API-01 — Préfixe et format.** Toutes les routes sont sous `/api`, en JSON (UTF-8). Exceptions : `application/fhir+json` pour la façade FHIR, CSV et XML pour les exports, audio pour les messages vocaux. **Statut : Disponible.**

**EX-API-02 — Sonde d'état.** `GET /health` répond 200 `{ status: 'ok', db: 'up' }`, ou 503 si la base est injoignable. Le déploiement s'en sert pour décider d'un retour arrière. **Statut : Disponible.**

**EX-API-03 — Entrées déclarées.** Un contrôleur ne lit les données reçues que par `bodyData(req)` ou `queryData(req)`, qui ne gardent que les champs déclarés dans les validateurs de la route. Un champ en trop, comme `role: 'admin'` à l'inscription, est ignoré. **Statut : Disponible.**

**EX-API-04 — Ressource d'autrui.** Un service filtre toujours par l'utilisateur connecté. Une ressource qui appartient à quelqu'un d'autre répond 404, pas 403, pour ne pas révéler qu'elle existe. **Statut : Disponible.**

**EX-API-05 — Taille des corps.** 100 Ko pour le JSON. Seules les routes audio acceptent plus : 2 Mo par l'API, 3 Mo par nginx pour les messages vocaux ; 5 Mo par l'API, 6 Mo par nginx pour les voix des explications. **Statut : Disponible.**

**EX-API-06 — Démarrage sans serveur.** `createApp()` construit l'application sans se connecter à la base ni écouter un port. Les tests l'importent directement ; seul `server.ts` se connecte et écoute. **Statut : Disponible.**

**EX-API-07 — Écoute locale.** L'API n'écoute que sur `127.0.0.1:3000`. Le pare-feu du VPS n'ouvre que SSH, HTTP et HTTPS ; tout passe par nginx. **Statut : Disponible.**

### 5.3 Admin web et espace agent

**EX-WEB-01 — Même origine que l'API.** nginx sert les fichiers construits et relaie `/api/` vers l'API. Le site appelle des adresses relatives (`/api/...`) : pas de CORS, et `connect-src 'self'` suffit dans la CSP. **Statut : Disponible.**

**EX-WEB-02 — Un seul client HTTP.** Toutes les requêtes passent par `api<T>()` (`src/api/client.ts`), qui ajoute le jeton, traduit les erreurs et déconnecte sur 401. Les téléchargements de CSV passent par `download()`, car un simple lien n'enverrait pas le jeton. **Statut : Disponible.**

**EX-WEB-03 — Jeton dans l'onglet.** Le jeton est gardé en `sessionStorage` : il disparaît à la fermeture de l'onglet. **Statut : Disponible.**

**EX-WEB-04 — Un espace par rôle.** Après connexion, un administrateur voit le back-office, un agent l'espace agent (`App.tsx`, deux arbres de routes). Ce tri est une commodité d'affichage : le vrai contrôle est fait par l'API (`requireRole`). **Statut : Disponible.**

**EX-WEB-05 — Pas de suivi de santé dans le back-office.** Les pages des administrateurs n'affichent jamais le suivi de santé d'une femme. L'API le refuse de toute façon. **Statut : Disponible.**

**EX-WEB-06 — Espace agent utilisable au téléphone.** Listes en cartes, bouton d'appel (`tel:`), pas de tableaux larges. **Statut : Disponible.**

**EX-WEB-07 — Liens partageables.** Les filtres et la pagination sont dans l'adresse de la page. **Statut : Disponible.**

### 5.4 Site vitrine

**EX-SIT-01 — Pages exigées par Google Play.** Politique de confidentialité (`/confidentialite`) et page de suppression de compte (`/suppression-compte`), à des adresses stables. **Statut : Disponible.**

**EX-SIT-02 — Aucun service tiers.** Pas de police externe, de CDN ni de mesure d'audience. Le site reste ainsi conforme à sa propre politique de confidentialité. **Statut : Disponible.**

**EX-SIT-03 — Politique à jour.** Toute nouvelle donnée collectée, autorisation ou bibliothèque qui touche aux données met à jour `confidentialite.html` (et sa date) dans la même modification. **Statut : Disponible** (règle de travail).

**EX-SIT-04 — Hébergement.** Le site est hébergé chez Hostinger ; la redirection des adresses canoniques FHIR y est faite par `website/.htaccess`. Une configuration nginx équivalente existe dans `website/deploy/` pour un hébergement sur VPS. **Statut : Partiel** : `.htaccess` est à téléverser sur Hostinger. Tant que ce n'est pas fait, les adresses canoniques des codes FHIR locaux répondent 404.

---

## 6. Sécurité

La sécurité a été vérifiée exigence par exigence contre l'**OWASP ASVS 5.0.0, niveaux 1 et 2**, le 24 décembre 2026. Le détail est dans `docs/securite-asvs.md` ; cette section en donne les règles et le résultat.

### 6.1 Résultat de la vérification ASVS

| Résultat | Nombre d'exigences |
|---|---|
| Conformes | 136 |
| Partielles | 29 |
| Non conformes | 12 |
| Sans objet (OAuth, WebRTC…) | 76 |
| **Total** | **253** |

**EX-SEC-01 — Viser l'ASVS niveau 2.** **Statut : Partiel.** Les écarts restants sont au §16.

### 6.2 Authentification

| Qui | Identifiant | Facteurs | Durée de session |
|---|---|---|---|
| Bénéficiaire (application) | téléphone, normalisé en `+227XXXXXXXX` | mot de passe | 7 jours (`JWT_EXPIRES_IN`) |
| Agent avec e-mail (admin web) | e-mail ou téléphone | mot de passe + code à 6 chiffres reçu par e-mail | 12 heures (`JWT_STAFF_EXPIRES_IN`) |
| Agent ancien, sans e-mail | téléphone | mot de passe | 12 heures |
| Administrateur (admin web) | e-mail | mot de passe + code à 6 chiffres reçu par e-mail | 12 heures |

**EX-SEC-02 — Double authentification du personnel.** Les administrateurs et les agents qui ont un e-mail se connectent en deux étapes. Le code est valable 10 minutes, admet 5 erreurs, et seule son empreinte HMAC est stockée. Un e-mail est obligatoire pour créer un agent ou promouvoir un compte, et ne peut pas être retiré à ces comptes. **Statut : Partiel** : les anciens agents sans e-mail se connectent encore sans code ; il faut leur ajouter un e-mail.

**EX-SEC-03 — Mots de passe.** Hachés avec bcrypt (coût 12), jamais stockés en clair ni renvoyés (`passwordHash` non sélectionné par défaut). **Statut : Partiel** : la longueur minimale est de 6 caractères, choisie pour des femmes peu alphabétisées, et aucune liste de mots de passe interdits n'est appliquée. La règle est à décider par l'équipe, au moins pour les administrateurs et les agents.

**EX-SEC-04 — Révocation des sessions.** Chaque jeton porte la version du compte (`tokenVersion`). Un changement ou une réinitialisation de mot de passe, une désactivation ou une suppression la font changer : tous les anciens jetons sont alors refusés. **Statut : Disponible.**

**EX-SEC-05 — Jetons vérifiés strictement.** Algorithme imposé (`HS256`), émetteur et destinataire vérifiés. **Statut : Disponible.** Les jetons émis avant cette règle restent acceptés jusqu'au 1er janvier 2027, pour ne pas déconnecter les téléphones ; ce passage est à retirer ensuite.

**EX-SEC-06 — Mot de passe oublié et invitation.** Lien à usage unique, valable 30 minutes (72 heures pour une invitation), avec le jeton dans le fragment de l'adresse (`#…`) pour qu'il n'atteigne jamais les journaux du serveur. La réponse est identique, qu'un compte existe ou non. **Statut : Disponible.**

**EX-SEC-07 — Changement d'e-mail.** Une bénéficiaire doit redonner son mot de passe. Un agent ou un administrateur ne peut pas changer son e-mail seul : c'est l'adresse de sa double authentification, un administrateur le fait pour lui. **Statut : Disponible.**

**EX-SEC-08 — Pas de verrouillage de compte.** Volontaire : un tiers qui connaît le numéro d'une femme pourrait sinon bloquer son compte exprès. La protection repose sur la limitation de débit par IP (§6.3). **Statut : Disponible.**

### 6.3 Limitation de débit

Limites par adresse IP (`backend/src/middlewares/rateLimit.middleware.ts`) :

| Action | Limite |
|---|---|
| Toute l'API | 300 requêtes par 15 minutes |
| Connexion, et confirmations par mot de passe | 10 par 15 minutes |
| Codes de double authentification | 20 par 15 minutes |
| Mot de passe oublié | 5 par heure |
| Inscription | 10 par heure |
| Messages vocaux | 20 par heure |
| Questions à l'assistant | 30 par 10 minutes |

**EX-SEC-09 — Limiter les essais.** **Statut : Disponible.** Derrière nginx, l'API lit la vraie adresse du client (`TRUST_PROXY`).

### 6.4 Autorisation

**EX-SEC-10 — Contrôle par rôle sur chaque route.** `requireAuth()` puis `requireRole(...)` : tout le routeur `/admin` est réservé au rôle `admin`, tout `/relais` au rôle `relais`. **Statut : Disponible.**

**EX-SEC-11 — Règle de l'agent.** Un agent ne voit que les bénéficiaires rattachées à lui, et leur suivi de santé seulement si elles ont accepté le partage (`partageRelais`). Ces deux contrôles sont dans `relais.service.ts` ; toute nouvelle donnée visible par un agent doit passer par eux. **Statut : Disponible.**

**EX-SEC-12 — Règle de l'administrateur.** Un administrateur gère les comptes, les contenus et les indicateurs agrégés, mais ne lit jamais le suivi de santé d'une femme, ni dans l'API, ni dans la façade FHIR (403). **Statut : Disponible.**

### 6.5 Navigateur et transport

**EX-SEC-13 — HTTPS partout.** Certificats Let's Encrypt (certbot), TLS 1.2 et 1.3, HSTS sur l'admin web. **Statut : Partiel** : sur `api.`, nginx redirige HTTP vers HTTPS (301) au lieu de refuser ; l'ASVS demande qu'une API refuse (403).

**EX-SEC-14 — En-têtes de l'API.** CSP `default-src 'none'`, `frame-ancestors 'none'`, `base-uri 'none'`, `form-action 'none'`, et `Cache-Control: no-store` sur toute réponse `/api`, sauf l'audio public des explications. **Statut : Disponible.**

**EX-SEC-15 — En-têtes de l'admin web** (`admin-web/deploy/nginx-admin.conf`) :

| En-tête | Valeur |
|---|---|
| `Content-Security-Policy` | `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; media-src 'self' blob:; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'` |
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains` |
| `X-Frame-Options` | `DENY` |
| `X-Content-Type-Options` | `nosniff` |
| `Referrer-Policy` | `no-referrer` |
| `Permissions-Policy` | `camera=(), microphone=(self), geolocation=(), payment=()` |
| `X-Robots-Tag` | `noindex, nofollow` |

Pas de script en ligne, pas de ressource d'un autre domaine. Le micro n'est autorisé que pour enregistrer les voix des explications. **Statut : Disponible.**

**EX-SEC-16 — Lecture des audios sans jeton dans l'adresse.** Une balise `<audio>` ne peut pas envoyer d'en-tête `Authorization`. L'API délivre donc une adresse signée (HMAC), valable 5 minutes et de même origine, et chaque demande d'adresse est journalisée. **Statut : Disponible.**

### 6.6 Fichiers reçus

**EX-SEC-17 — Contrôle des audios.** Liste fermée de types, vérification de la signature binaire du fichier (et pas seulement du type annoncé), taille bornée, stockage hors de la base, nom généré par le serveur. Les fichiers ne sont jamais exécutés. **Statut : Partiel** : pas d'analyse antivirus (risque faible, mais exigence ASVS non remplie).

### 6.7 Cryptographie

| Usage | Algorithme | Où |
|---|---|---|
| Mots de passe | bcrypt, coût 12 | `auth.service.ts`, `utils/password.ts` |
| Jetons de session | HMAC-SHA-256 (JWT HS256) | `utils/jwt.ts` |
| Codes de connexion, liens de réinitialisation et d'invitation | HMAC-SHA-256, seule l'empreinte est stockée | `twoFactor.service.ts`, `passwordReset.service.ts` |
| Adresses signées des audios | HMAC-SHA-256, 5 minutes | `voice.service.ts` |
| Aléa | `crypto.randomBytes`, `randomInt` (256 bits pour les jetons) | services ci-dessus |
| Copie des sauvegardes | AES-256-GCM par fichier, clé protégée par RSA-OAEP 4096 | `services/backup/crypto.ts` |
| Transport | TLS 1.2 / 1.3 | nginx, Atlas, SMTP (STARTTLS) |

**EX-SEC-18 — Clés hors du dépôt.** Tous les secrets sont dans le fichier `.env` du VPS (droits 600), jamais dans le dépôt ; `.env.example` ne liste que les noms. **Statut : Partiel** : pas de politique écrite de rotation, et `JWT_SECRET` sert aussi de clé HMAC aux codes, aux liens et aux adresses audio (une clé par usage est prévue).

### 6.8 Journal d'audit

**EX-SEC-19 — Tracer les actions sensibles.** Modifications et consultations de comptes par un administrateur, modifications de contenus, exports, inscriptions faites par un agent, consultations de fiches, suivis, alertes, connexions (et échecs) du personnel, réinitialisations de mot de passe, lectures FHIR par un agent. Le journal ne garde que le **nom** des champs modifiés, plus la valeur de quelques champs non sensibles (`role`, `isActive`, `statut`…), jamais de texte libre ni de donnée de santé. Une requête refusée n'est pas journalisée, et un échec du journal ne bloque jamais la requête. Conservation : 2 ans, y compris après la suppression d'un compte. **Statut : Partiel** : les refus d'accès (403, 404) et les dépassements de débit ne sont pas journalisés, et le journal reste sur le même système.

### 6.9 Application mobile

| Mesure | Statut |
|---|---|
| Jeton dans le stockage sécurisé du système | Disponible |
| Aucun secret dans le code de l'application | Disponible |
| Aucune journalisation des requêtes ni des jetons dans une version publiée | Disponible (aucun intercepteur de journalisation) |
| Version publiée obscurcie (`--obfuscate --split-debug-info`) et réduite par R8 | Prévu à chaque publication (liste avant mise en production de `CLAUDE.md`) |
| Épinglage du certificat de l'API | Prévu |

**EX-SEC-20 — Durcir l'application publiée.** **Statut : Partiel.**

---

## 7. Protection des données personnelles

La plateforme applique dans son code les promesses de sa politique de confidentialité (`website/confidentialite.html`). Le registre des traitements (`docs/registre-traitements.md`, 13 traitements) et l'analyse d'impact (`docs/analyse-impact.md`, 11 risques) ont été rédigés le 24 décembre 2026, et restent à valider avec l'ONG et un juriste.

### 7.1 Niveaux de sensibilité

| Niveau | Données | Règles |
|---|---|---|
| Très sensible | suivi de santé (grossesse, CPN, vaccins, PF, alertes), messages vocaux | visible par la femme, et par son agent si elle l'accepte ; jamais par un administrateur ; jamais dans un journal ; supprimé avec le compte |
| Sensible | identité (nom, téléphone, e-mail, date de naissance), zone | accès selon le rôle ; export nominatif journalisé, sans donnée de santé |
| Secret | mots de passe, codes, jetons | jamais en clair, jamais journalisés, jamais renvoyés |
| Public | conseils, catalogues, codes FHIR | aucune restriction |

### 7.2 Exigences

**EX-DON-01 — Consentement enregistré.** L'inscription exige `consentement: true`. Un compte qui n'a pas d'accord enregistré (créé par un administrateur, par exemple) voit l'écran d'accord à sa connexion. Chaque accord, partage ou retrait est ajouté à un journal qui ne se modifie pas (`User.consentements`), avec son mode de recueil (`application`, `oral`, `ecrit`) et la personne qui l'a recueilli. **Statut : Disponible.**

**EX-DON-02 — Partage avec l'agent sur accord.** Sans `partageRelais`, l'agent ne voit que le nom, le téléphone, le secteur et les alertes. Un agent qui inscrit une femme ne peut saisir sa DDR qu'avec son accord de partage. **Statut : Disponible.**

**EX-DON-03 — Suppression complète.** `deleteUserAndData` efface le compte et toutes ses données, fichiers audio compris. Il sert à la suppression depuis l'application (`DELETE /auth/me`) et depuis l'admin web. Toute nouvelle collection de données personnelles doit y être ajoutée. **Statut : Disponible.**

**EX-DON-04 — Durées de conservation tenues par le code.**

| Donnée | Durée | Mécanisme |
|---|---|---|
| Codes de connexion | 10 minutes | index TTL |
| Liens de réinitialisation | 30 minutes (72 heures pour une invitation) | index TTL |
| Notifications | 90 jours | index TTL |
| Questions à l'assistant (sans lien avec un compte) | 1 an | index TTL |
| Messages vocaux | 1 an | purge par la tâche des notifications |
| Journal d'audit | 2 ans | index TTL |
| Compte sans connexion | 3 ans, puis avertissement et suppression 30 jours plus tard | `inactivity.service.ts` |
| Sauvegardes locales | 14 dernières | rotation par le script de sauvegarde |
| Copies hors site | 30 jours | règle du stockage (à configurer chez le fournisseur) |
| Journaux de l'API (PM2) | 26 semaines | logrotate posé par `setup-vps.sh` |

**Statut : Partiel** : la rotation des journaux PM2 doit encore être installée une fois sur le VPS actuel, en root.

**EX-DON-05 — Minimisation.**
- Les questions à l'assistant sont enregistrées sans aucune référence au compte.
- Les exports CSV de bénéficiaires ne contiennent que l'identité et le rattachement, jamais de donnée de santé.
- Seuls des agrégats partent vers DHIS2.
- La façade FHIR n'expose pas les contractions, les notes des agents, les messages vocaux ni les questions à l'assistant.

**Statut : Disponible.**

**EX-DON-06 — Droits des personnes.** Rectification depuis l'application (profil), retrait du partage, suppression du compte. **Statut : Partiel** : le téléchargement de ses propres données (droit d'accès et portabilité) n'est pas encore proposé dans l'application ; la façade FHIR (`Patient/:id/$everything`) en fournit déjà la base.

**EX-DON-07 — Formalités.** Déclaration ou autorisation auprès de la HAPDP, cadre des transferts hors du Niger (Atlas, hébergeur du VPS, Brevo). **Statut : Prévu**, avec l'ONG et un juriste.

---

## 8. Performance et capacité

### 8.1 Chiffres de référence

| Élément | Valeur | Source |
|---|---|---|
| Instances de l'API | 2, en mode cluster PM2 | `backend/ecosystem.config.cjs` |
| Mémoire maximale par instance | 1 200 Mo, au-delà PM2 la redémarre | idem |
| Mémoire d'une instance avec le modèle de l'assistant | environ 700 Mo | idem (commentaire de configuration) |
| Mémoire du VPS | 8 Go | idem |
| Réponse de l'assistant (mode sémantique) | environ 80 ms par question | mesure faite lors du calibrage |
| Délai de lecture nginx | 30 s (60 s pour les routes vocales) | `backend/deploy/nginx-api.conf` |
| Délais de l'application | 15 s connexion, 15 s réception, 1 min pour l'envoi d'un audio | `lib/core/constants/api_constants.dart`, `api_client.dart` |
| Espace de la base | 512 Mo (offre M0) | `ATLAS_M0_BYTES`, `system.service.ts` |

### 8.2 Exigences

**EX-PERF-01 — Rester dans l'offre gratuite d'Atlas.** Aucun fichier dans la base, purges automatiques (§7.2), suivi de la place occupée dans « Supervision › État du système », en pourcentage du quota M0. **Statut : Disponible.** Quand ce pourcentage approche 100 %, il faudra passer à une offre payante d'Atlas.

**EX-PERF-02 — Recharger sans coupure.** Deux instances permettent à `pm2 reload` de remplacer l'une puis l'autre. **Statut : Disponible.**

**EX-PERF-03 — Économiser les données mobiles.** Réponses JSON sans contenu superflu. Chaque version d'une voix enregistrée n'est téléchargée qu'une fois : l'adresse change (`?v=`) à chaque nouvel enregistrement, et l'application garde le fichier en cache. **Statut : Disponible.**

**EX-PERF-04 — Borner les opérations coûteuses.** L'assistant, l'envoi d'audio et les exports sont limités en débit ; les indicateurs sont calculés à la demande, sur une période choisie. **Statut : Partiel** : la liste des opérations coûteuses n'est pas documentée une à une (ASVS V15.1.3).

**EX-PERF-05 — Tests de charge.** **Statut : Prévu.** Aucun test de charge n'a été fait. À faire avant un passage à grande échelle, sur un environnement de test.

---

## 9. Disponibilité, sauvegarde et reprise

### 9.1 Disponibilité

**EX-DISP-01 — Redémarrage automatique.** PM2 relance l'API en cas d'arrêt et au redémarrage du VPS (`pm2 startup`, `pm2 save`). **Statut : Disponible.**

**EX-DISP-02 — Déploiement réversible.** Chaque mise en ligne crée une nouvelle version dans `releases/`, bascule le lien `current`, recharge PM2 et vérifie `/health`. Si l'API ne répond pas, le script revient seul à la version précédente. **Statut : Disponible.**

**EX-DISP-03 — Objectif de disponibilité chiffré.** **Statut : Prévu.** Aucun engagement de disponibilité ni aucune surveillance externe (alerte en cas de panne) n'est en place. L'architecture à un seul VPS est un point unique de défaillance, accepté pour le pilote.

### 9.2 Sauvegarde locale

**EX-DISP-04 — Sauvegarde quotidienne.** Chaque nuit à 02:30, et juste après chaque déploiement, toutes les collections sont exportées en EJSON compressé dans `shared/backups/` (dossier 700, fichiers 600). Les 14 dernières sont gardées. **Statut : Disponible.**

### 9.3 Copie chiffrée hors du VPS

**EX-DISP-05 — Survivre à la perte du serveur.** Chaque sauvegarde est chiffrée (AES-256-GCM, clé du fichier protégée par la clé publique RSA 4096 de l'équipe) puis envoyée vers un stockage compatible S3, avec une signature AWS V4 écrite dans le projet, sans SDK. Le VPS n'a que la clé publique : même compromis, il ne peut pas relire les copies. L'état de la dernière copie s'affiche dans l'admin web, avec une alerte au-delà de 36 heures sans copie réussie. **Statut : Prévu** : le code est prêt et testé ; il reste à choisir le fournisseur (décision de l'ONG, à vérifier avec la HAPDP), créer les clés et configurer le VPS.

### 9.4 Reprise

| Indicateur | Valeur | Remarque |
|---|---|---|
| Perte de données maximale (RPO) | 24 heures | une sauvegarde par nuit |
| Durée de reprise (RTO) | non fixée | à mesurer lors d'un exercice de restauration |
| Hors des sauvegardes | fichiers audio (`shared/vocaux`, `shared/vocaux/guides`) | à reprendre à la main en cas de perte du VPS |

**EX-DISP-06 — Restauration vérifiable.** `npm run restore -- <fichier>` inspecte une sauvegarde sans rien modifier ; `--confirm` la restaure. **Statut : Disponible.** Un test de restauration avec une copie réelle est demandé chaque trimestre.

**EX-DISP-07 — Procédure d'incident.** Rédigée dans `docs/procedure-incident.md`. **Statut : Partiel** : noms et contacts à compléter par l'ONG, délai de notification à la HAPDP à confirmer avec un juriste.

---

## 10. Accessibilité et langues

### 10.1 Accessibilité

La plateforme vise le niveau **WCAG 2.1 AA**. L'audit du 24 décembre 2026 est dans `docs/accessibilite.md`.

| Surface | Méthode | Résultat |
|---|---|---|
| Site vitrine (4 pages) | axe-core 4.11, contraste mesuré, parcours au clavier | aucune violation automatique |
| Admin web (32 pages, deux thèmes) | idem | aucune violation automatique |
| Application (27 écrans) | `test/accessibility_test.dart` : zones tactiles, libellés pour TalkBack, contraste, texte à 200 %, deux thèmes | 81 contrôles réussis |

**EX-ACC-01 — Contrôle automatique continu.** Le test d'accessibilité de l'application tourne à chaque `flutter test`, donc en CI. Tout nouvel écran doit y être ajouté. **Statut : Disponible.**

**EX-ACC-02 — Règles de code.** Chaque `IconButton` a un `tooltip` (son libellé pour TalkBack). Les textes secondaires utilisent `AppColors.textMuted`, jamais `Colors.grey`. Les textes roses utilisent `AppColors.primaryText`. Dans l'admin web, un texte sur fond coloré utilise `var(--on-accent)`, le contour de focus est plein, chaque page a son titre d'onglet et un lien d'évitement. **Statut : Disponible.**

**EX-ACC-03 — Test avec des utilisatrices.** TalkBack sur un vrai téléphone, et test d'usage avec des femmes peu alphabétisées. **Statut : Prévu.**

### 10.2 Langues

**EX-ACC-04 — Interface en français.** Textes, calendriers et sélecteurs de date (délégués de traduction Flutter, langue `fr`). **Statut : Disponible.**

**EX-ACC-05 — Contenus en langues locales.** La langue des contenus est choisie une fois pour toute l'application. Les conseils, les fiches de nutrition et les réponses de l'assistant sont traduits par l'équipe dans l'admin web ; en l'absence de traduction, le français est affiché. Chaque contenu porte sa langue, pour que la voix corresponde au texte. **Statut : Partiel** : la plateforme est prête, les traductions en haoussa et en zarma restent à saisir.

**EX-ACC-06 — Écoute de chaque texte.** Un bouton « Écouter » sur chaque texte, et un haut-parleur « Comment ça marche ? » dans l'en-tête de chaque onglet. La voix enregistrée par l'équipe est jouée en priorité, la synthèse vocale du téléphone en repli. Les enregistrements de l'admin web sont convertis dans le navigateur en WAV PCM 16 kHz mono, lisible par tous les téléphones Android, et limités à environ 2 min 40. **Statut : Disponible.**

---

## 11. Interopérabilité

L'alignement sur les normes des systèmes d'information de santé est suivi dans `NORMES.md`.

| Norme | Usage | Statut |
|---|---|---|
| HL7 FHIR R4 (4.0.1) | façade en lecture seule sous `/api/fhir` : `Patient`, `RelatedPerson`, `EpisodeOfCare`, `Encounter`, `Observation`, `Immunization`, `Location`, `Organization`, `CodeSystem` ; validateur officiel HL7 : 0 erreur | Disponible |
| LOINC, CVX, ATC | codes des observations et des vaccins, chacun vérifié à la source officielle | Disponible |
| OMS SMART Guidelines | codes du kit vaccination (IMMZ.Z, version 1.0.0) émis ; correspondances CPN et PF préparées mais non émises, ces guides n'étant que des brouillons | Partiel |
| IHE mCSD 4.0.0 | annuaire des zones et des structures de santé, recherches ITI-90 ; validateur : 0 erreur | Partiel (liste officielle des structures à importer) |
| IHE ADX / DHIS2 | export mensuel des indicateurs agrégés au format ADX | Partiel (codes du ministère à saisir, envoi automatique à construire) |
| Identifiant de la patiente | identifiant stable de la plateforme publié sur chaque `Patient` | Partiel (identifiant national en attente du ministère) |
| FHIR en écriture | recevoir des données d'un centre de santé | Prévu |

**EX-INT-01 — Mêmes règles d'accès que l'API.** Une femme lit son dossier et celui de ses enfants, un agent les bénéficiaires rattachées et consentantes (lectures journalisées), un administrateur seulement l'annuaire. **Statut : Disponible.**

**EX-INT-02 — Aucun code de mémoire.** Un code de terminologie n'est ajouté qu'après vérification à sa source officielle, avec un test (`backend/tests/fhir.test.ts`) et une ligne dans `NORMES.md`. **Statut : Disponible** (règle de travail).

**EX-INT-03 — Indicateurs comparables.** Un indicateur n'est relié à un élément de données DHIS2 que si leurs définitions sont les mêmes, avec l'accord écrit du ministère. Seuls des nombres sont envoyés, jamais des taux. **Statut : Disponible** (l'export répond 503 et liste ce qui manque tant que la correspondance n'est pas faite).

---

## 12. Qualité, tests et intégration continue

### 12.1 Règles de code

| Partie | Format | Analyse | Règles propres |
|---|---|---|---|
| Application | `dart format` | `flutter analyze` (règles `flutter_lints`), 0 problème exigé | couches strictes ; pas de `// ignore:` sans explication ; commentaires `///` sur les classes publiques |
| API | Prettier | ESLint (configuration plate) | type vérifié par `tsc` ; entrées par `bodyData`/`queryData` ; `audit(...)` sur toute route sensible |
| Admin web | — | oxlint | tout appel réseau par `api<T>()` ; types de l'API dans `src/api/types.ts` seulement |

**EX-QUA-01 — Code vérifié avant fusion.** **Statut : Disponible.**

### 12.2 Tests

| Partie | Outil | Volume au 25/12/2026 | Base de données |
|---|---|---|---|
| Application | `flutter test` (mocktail) | 258 tests, dont l'accessibilité | aucune : les dépôts sont simulés |
| API | Jest + Supertest | 26 fichiers, environ 230 cas | MongoDB en mémoire, vidée entre chaque test |
| Admin web | Vitest | client API et conversion des formulaires | aucune |

**EX-QUA-02 — Tests par couche.** Dans l'application, chaque `Repository` et chaque `Provider` a ses tests unitaires, et les écrans ont un test de leurs états (affichage, chargement, erreur). Côté API, chaque domaine a son fichier de test, qui appelle l'application réelle sans réseau. **Statut : Disponible.**

**EX-QUA-03 — Couverture suivie.** `flutter test --coverage` avant chaque publication ; une baisse dans `lib/core` ou dans les couches `data/` et `providers/` doit être justifiée. **Statut : Partiel** : pas de seuil bloquant en CI.

### 12.3 Intégration continue

Trois chaînes GitHub Actions, chacune limitée à son dossier :

| Chaîne | Déclencheur | Étapes |
|---|---|---|
| `mobile-ci.yml` | `lib/`, `test/`, dossiers des plateformes, `pubspec.*` | `flutter pub get` → `dart format --set-exit-if-changed` → `flutter analyze` → `flutter test --coverage` (Flutter 3.47.8) |
| `backend-ci.yml` | `backend/` | `npm ci` → `format:check` → `lint` → `build` → `test` (Node 24) |
| `admin-web-ci.yml` | `admin-web/` | `npm ci` → `lint` → `test` → `build` (Node 24) |

**EX-QUA-04 — Vérifier à chaque envoi.** **Statut : Disponible.** Ces chaînes vérifient sans déployer : le déploiement reste manuel (§13.3).

**EX-QUA-05 — Dépendances surveillées.** `npm audit` et `flutter pub outdated` avant chaque publication ; versions figées par les fichiers de verrouillage. **Statut : Partiel** : pas de délai de correction fixé, pas de nomenclature logicielle (SBOM) produite.

---

## 13. Environnements et déploiement

### 13.1 Environnements

| Environnement | Base de données | Usage | Commande |
|---|---|---|---|
| Démo locale | MongoDB en mémoire, contenus et comptes fictifs, codes affichés dans la console | développement de l'admin web, captures, audits, validation FHIR | `npm run dev:memory` (dans `backend/`) |
| Développement local | MongoDB locale | développement de l'API | `npm run dev` |
| Tests | MongoDB en mémoire | tests automatiques, en local et en CI | `npm test` |
| Production | MongoDB Atlas | service réel | VPS, PM2 |

**EX-ENV-01 — La démo ne touche jamais la production.** `dev:memory` écrase toujours la configuration de `.env`, et désactive le téléchargement du modèle de l'assistant. **Statut : Disponible.**

**EX-ENV-02 — Pas d'environnement de préproduction.** **Statut : Prévu.** Aujourd'hui, une version de debug de l'application écrit dans la base de production, sauf si une autre adresse d'API est donnée.

### 13.2 Configuration

L'API lit sa configuration dans les variables d'environnement (fichier `.env`, jamais commité). Noms seulement :

| Groupe | Variables |
|---|---|
| Serveur | `NODE_ENV`, `PORT`, `TRUST_PROXY`, `CORS_ORIGIN`, `WEB_APP_URL` |
| Base | `MONGODB_URI` |
| Sessions | `JWT_SECRET`, `JWT_EXPIRES_IN`, `JWT_STAFF_EXPIRES_IN` |
| E-mails | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` |
| Fichiers | `VOICE_DIR`, `BACKUP_DIR`, `BACKUP_KEEP`, `ASSISTANT_MODEL_DIR` |
| Assistant | `ASSISTANT_MODEL`, `ASSISTANT_SEMANTIC` |
| Copie hors site | `BACKUP_PUBLIC_KEY_FILE`, `BACKUP_S3_*` |

La liste complète, avec le rôle de chaque variable, est dans l'annexe B du BSD.

### 13.3 Déploiement

```mermaid
flowchart TB
  DEV["Poste du développeur<br/>Git Bash"] --> B["Compilation<br/>et tests en local"]
  B --> R["Envoi d'une nouvelle<br/>version dans releases/"]
  R --> I["npm ci, contenus de départ<br/>(seed : ajoute sans écraser)"]
  I --> L["Bascule du lien current<br/>pm2 reload"]
  L --> H{"/health<br/>répond ?"}
  H -- oui --> OK["En ligne<br/>+ sauvegarde"]
  H -- non --> RB["Retour à la<br/>version précédente"]
```

| Partie | Script | Retour arrière |
|---|---|---|
| API | `backend/deploy/deploy.sh` | automatique si `/health` échoue ; manuel en changeant le lien `current` |
| Admin web | `admin-web/deploy/deploy.sh` (lance `npm ci`, les tests et la construction avant l'envoi) | `ROLLBACK=1` |
| Site vitrine | `website/deploy/deploy.sh` (VPS) ou envoi des fichiers chez Hostinger | lien `current` (VPS) |

**EX-ENV-03 — Déploiement atomique et réversible.** **Statut : Disponible.**

**EX-ENV-04 — Mise en production approuvée.** Chaque déploiement en production est lancé à la main, après accord explicite. **Statut : Disponible** (règle de travail).

**EX-ENV-05 — Publication de l'application.** Avant chaque publication : format, analyse, tests avec couverture, vérification de l'adresse HTTPS de l'API et de l'autorisation `INTERNET`, construction obscurcie, symboles de débogage gardés hors du dépôt. **Statut : Disponible** (liste dans `CLAUDE.md`).

---

## 14. Exploitation et supervision

### 14.1 Tâches planifiées

| Tâche (PM2) | Horaire (heure du serveur) | Rôle |
|---|---|---|
| `lahiyarouwa-notifications` | 07:00 et 17:00 | rappels CPN, vaccins et PF (veille, jour J, retard) ; avertissement et suppression des comptes inactifs ; purge des audios de plus d'un an |
| `lahiyarouwa-backup` | 02:30, et après chaque déploiement | sauvegarde complète, copie chiffrée hors site si elle est configurée |

**EX-EXP-01 — Tâches sans doublon.** Chaque notification a une clé unique par utilisatrice : relancer la tâche ne crée jamais de doublon. **Statut : Disponible.**

### 14.2 Supervision

**EX-EXP-02 — État du système dans l'admin web.** La page « Supervision › État du système » montre :
- la réponse de la base et sa taille, rapportée au quota M0 ;
- la dernière sauvegarde, et l'état de la copie hors site ;
- la mémoire utilisée ;
- les connexions échouées et les exports des dernières 24 heures.

La page « Journal » permet de filtrer le journal d'audit par action, auteur et cible. **Statut : Disponible.**

**EX-EXP-03 — Journaux techniques.** `pm2 logs` pour l'API et les tâches (rotation chaque semaine, 26 gardés), journaux nginx par domaine. **Statut : Partiel** : pas d'envoi des journaux vers un système séparé, pas d'alerte automatique en cas d'erreur.

---

## 15. Services externes

| Service | Usage | Données transmises | Protocole | Statut |
|---|---|---|---|---|
| MongoDB Atlas (M0) | base de données | toutes, sauf les audios | TLS ; accès réseau limité à l'adresse du VPS | Disponible |
| Hébergeur du VPS | API, admin web, audios, sauvegardes, modèle de l'assistant | toutes | SSH pour l'administration | Disponible |
| Brevo | envoi des codes de connexion, des liens de réinitialisation et des invitations | e-mail, nom | SMTP + STARTTLS (port 587) | Disponible |
| Hugging Face | téléchargement du modèle de l'assistant, une fois | aucune | HTTPS | Disponible |
| Hostinger | site vitrine | journaux d'accès du site | HTTPS | Disponible |
| Let's Encrypt | certificats TLS | noms de domaine | ACME (certbot) | Disponible |
| Google Play | distribution de l'application | selon Google | — | Disponible |
| Stockage S3 (à choisir) | copie chiffrée des sauvegardes | sauvegardes chiffrées, illisibles pour le fournisseur | HTTPS, signature AWS V4 | Prévu |
| DHIS2 national | réception des indicateurs agrégés | agrégats, sans donnée nominative | HTTPS, ADX | Prévu (export manuel prêt) |

**EX-EXP-04 — Aucun appel sortant choisi par un utilisateur.** Le serveur n'appelle que les services ci-dessus ; aucune donnée reçue ne peut lui faire appeler une autre adresse. **Statut : Disponible.** Il n'y a pas de pare-feu sortant sur le VPS.

---

## 16. Écarts connus et évolutions prévues

Par ordre de priorité. La plupart viennent de la vérification ASVS (`docs/securite-asvs.md`), de l'audit d'accessibilité (`docs/accessibilite.md`) et du suivi des normes (`NORMES.md`).

| # | Écart | Exigence | Qui décide | Statut |
|---|---|---|---|---|
| 1 | Politique de mots de passe : minimum 6 caractères, pas de liste interdite | EX-SEC-03 | équipe | Prévu |
| 2 | Copie chiffrée des sauvegardes hors du VPS : fournisseur à choisir | EX-DISP-05 | ONG, HAPDP | Prévu (code prêt) |
| 3 | Procédure d'incident à compléter (noms, contacts, délai HAPDP) | EX-DISP-07 | ONG, juriste | Partiel |
| 4 | Journaliser les refus d'accès et les dépassements de débit ; copie des journaux hors du serveur | EX-SEC-19, EX-EXP-03 | équipe technique | Prévu |
| 5 | Politique de rotation des secrets ; une clé HMAC par usage | EX-SEC-18 | équipe technique | Prévu |
| 6 | API en HTTP : refuser (403) au lieu de rediriger | EX-SEC-13 | équipe technique (nginx, root) | Prévu |
| 7 | Délai d'inactivité de l'admin web ; bouton « fermer toutes les sessions » | ASVS V7.3.1, V7.4.5 | équipe technique | Prévu |
| 8 | Ajouter un e-mail aux anciens agents, pour la double authentification | EX-SEC-02 | administrateurs | Partiel |
| 9 | Test d'intrusion par un tiers, sur un environnement de test | EX-SEC-01 | ONG | Prévu |
| 10 | Formalités HAPDP, transferts hors du Niger | EX-DON-07 | ONG, juriste | Prévu |
| 11 | « Télécharger mes données » dans l'application | EX-DON-06 | équipe technique | Prévu |
| 12 | Rotation des journaux PM2 à installer sur le VPS actuel | EX-DON-04 | équipe technique (root) | Prévu |
| 13 | Téléverser `website/.htaccess` sur Hostinger | EX-SIT-04 | équipe technique | Prévu |
| 14 | Obscurcissement de la version publiée, épinglage du certificat | EX-SEC-20 | équipe technique | Prévu |
| 15 | Synchronisation des notifications en arrière-plan sur iOS | §4.4 | équipe technique | Prévu |
| 16 | Environnement de préproduction | EX-ENV-02 | ONG (coût) | Prévu |
| 17 | Surveillance externe et objectif de disponibilité | EX-DISP-03 | ONG | Prévu |
| 18 | Test de charge | EX-PERF-05 | équipe technique | Prévu |
| 19 | Tests d'accessibilité avec des utilisatrices | EX-ACC-03 | équipe terrain | Prévu |
| 20 | Traductions en haoussa et en zarma | EX-ACC-05 | équipe de contenu | Partiel |
| 21 | Codes DHIS2 du ministère, envoi automatique | §11 | ministère | Partiel |
| 22 | Liste officielle des structures de santé, identifiant national | §11 | ministère | Partiel |
| 23 | Serveur vocal interactif (accès par téléphone simple) | — | équipe | Prévu |

---

## 17. Annexes

### Annexe A — Matrice des exigences

| Identifiant | Exigence | Statut |
|---|---|---|
| EX-ARC-01 | Un seul serveur de données | Disponible |
| EX-ARC-02 | Une couche par responsabilité | Disponible |
| EX-ARC-03 | Contrat d'erreur commun | Disponible |
| EX-ARC-04 | Un dépôt, des parties indépendantes | Disponible |
| EX-ARC-05 | Aucune ressource tierce dans les pages web | Disponible |
| EX-MOB-01 | Plateformes | Partiel |
| EX-MOB-02 | Autorisations au strict nécessaire | Disponible |
| EX-MOB-03 | Adresse de l'API | Disponible |
| EX-MOB-04 | Délais réseau | Disponible |
| EX-MOB-05 | Fin de session | Disponible |
| EX-MOB-06 | Écrans imposés | Disponible |
| EX-MOB-07 | Dates envoyées à l'API | Disponible |
| EX-MOB-08 | Thème clair, sombre ou système | Disponible |
| EX-MOB-09 | Usage hors connexion | Partiel |
| EX-API-01 | Préfixe et format | Disponible |
| EX-API-02 | Sonde d'état | Disponible |
| EX-API-03 | Entrées déclarées | Disponible |
| EX-API-04 | Ressource d'autrui | Disponible |
| EX-API-05 | Taille des corps | Disponible |
| EX-API-06 | Démarrage sans serveur | Disponible |
| EX-API-07 | Écoute locale | Disponible |
| EX-WEB-01 | Même origine que l'API | Disponible |
| EX-WEB-02 | Un seul client HTTP | Disponible |
| EX-WEB-03 | Jeton dans l'onglet | Disponible |
| EX-WEB-04 | Un espace par rôle | Disponible |
| EX-WEB-05 | Pas de suivi de santé dans le back-office | Disponible |
| EX-WEB-06 | Espace agent utilisable au téléphone | Disponible |
| EX-WEB-07 | Liens partageables | Disponible |
| EX-SIT-01 | Pages exigées par Google Play | Disponible |
| EX-SIT-02 | Aucun service tiers | Disponible |
| EX-SIT-03 | Politique à jour | Disponible |
| EX-SIT-04 | Hébergement | Partiel |
| EX-SEC-01 | Viser l'ASVS niveau 2 | Partiel |
| EX-SEC-02 | Double authentification du personnel | Partiel |
| EX-SEC-03 | Mots de passe | Partiel |
| EX-SEC-04 | Révocation des sessions | Disponible |
| EX-SEC-05 | Jetons vérifiés strictement | Disponible |
| EX-SEC-06 | Mot de passe oublié et invitation | Disponible |
| EX-SEC-07 | Changement d'e-mail | Disponible |
| EX-SEC-08 | Pas de verrouillage de compte | Disponible |
| EX-SEC-09 | Limiter les essais | Disponible |
| EX-SEC-10 | Contrôle par rôle sur chaque route | Disponible |
| EX-SEC-11 | Règle de l'agent | Disponible |
| EX-SEC-12 | Règle de l'administrateur | Disponible |
| EX-SEC-13 | HTTPS partout | Partiel |
| EX-SEC-14 | En-têtes de l'API | Disponible |
| EX-SEC-15 | En-têtes de l'admin web | Disponible |
| EX-SEC-16 | Lecture des audios sans jeton dans l'adresse | Disponible |
| EX-SEC-17 | Contrôle des audios | Partiel |
| EX-SEC-18 | Clés hors du dépôt | Partiel |
| EX-SEC-19 | Tracer les actions sensibles | Partiel |
| EX-SEC-20 | Durcir l'application publiée | Partiel |
| EX-DON-01 | Consentement enregistré | Disponible |
| EX-DON-02 | Partage avec l'agent sur accord | Disponible |
| EX-DON-03 | Suppression complète | Disponible |
| EX-DON-04 | Durées de conservation | Partiel |
| EX-DON-05 | Minimisation | Disponible |
| EX-DON-06 | Droits des personnes | Partiel |
| EX-DON-07 | Formalités | Prévu |
| EX-PERF-01 | Rester dans l'offre gratuite d'Atlas | Disponible |
| EX-PERF-02 | Recharger sans coupure | Disponible |
| EX-PERF-03 | Économiser les données mobiles | Disponible |
| EX-PERF-04 | Borner les opérations coûteuses | Partiel |
| EX-PERF-05 | Tests de charge | Prévu |
| EX-DISP-01 | Redémarrage automatique | Disponible |
| EX-DISP-02 | Déploiement réversible | Disponible |
| EX-DISP-03 | Objectif de disponibilité chiffré | Prévu |
| EX-DISP-04 | Sauvegarde quotidienne | Disponible |
| EX-DISP-05 | Copie chiffrée hors du VPS | Prévu |
| EX-DISP-06 | Restauration vérifiable | Disponible |
| EX-DISP-07 | Procédure d'incident | Partiel |
| EX-ACC-01 | Contrôle automatique continu | Disponible |
| EX-ACC-02 | Règles de code | Disponible |
| EX-ACC-03 | Test avec des utilisatrices | Prévu |
| EX-ACC-04 | Interface en français | Disponible |
| EX-ACC-05 | Contenus en langues locales | Partiel |
| EX-ACC-06 | Écoute de chaque texte | Disponible |
| EX-INT-01 | Mêmes règles d'accès que l'API | Disponible |
| EX-INT-02 | Aucun code de mémoire | Disponible |
| EX-INT-03 | Indicateurs comparables | Disponible |
| EX-QUA-01 | Code vérifié avant fusion | Disponible |
| EX-QUA-02 | Tests par couche | Disponible |
| EX-QUA-03 | Couverture suivie | Partiel |
| EX-QUA-04 | Vérifier à chaque envoi | Disponible |
| EX-QUA-05 | Dépendances surveillées | Partiel |
| EX-ENV-01 | La démo ne touche jamais la production | Disponible |
| EX-ENV-02 | Environnement de préproduction | Prévu |
| EX-ENV-03 | Déploiement atomique et réversible | Disponible |
| EX-ENV-04 | Mise en production approuvée | Disponible |
| EX-ENV-05 | Publication de l'application | Disponible |
| EX-EXP-01 | Tâches sans doublon | Disponible |
| EX-EXP-02 | État du système dans l'admin web | Disponible |
| EX-EXP-03 | Journaux techniques | Partiel |
| EX-EXP-04 | Aucun appel sortant choisi par un utilisateur | Disponible |

### Annexe B — Versions de référence

| Élément | Version |
|---|---|
| Flutter (CI) | 3.47.8, canal stable |
| SDK Dart | `^3.11.4` |
| Node.js (VPS et CI) | 24 LTS |
| PM2 | 6 |
| TypeScript (API / admin web) | `^6.0.3` / `~7.0.2` |
| Express | `^5.2.1` |
| Mongoose | 9.11.4 (figée) |
| React | `^19.3.1` |
| Vite | `^8.3.6` |
| HL7 FHIR | R4 (4.0.1) |
| IHE mCSD | 4.0.0 |
| OWASP ASVS | 5.0.0 |
| WCAG | 2.1, niveau AA |

### Annexe C — Documents de référence dans le dépôt

| Fichier | Contenu |
|---|---|
| `CLAUDE.md` | conventions de chaque partie, liste avant mise en production |
| `NORMES.md` | suivi des normes : FHIR, terminologies, SMART, mCSD, DHIS2, ASVS, HAPDP, WCAG |
| `API_mobile.md` | routes utilisées par l'application mobile |
| `docs/securite-asvs.md` | vérification ASVS 5.0.0, exigence par exigence |
| `docs/accessibilite.md` | audit WCAG 2.1 AA |
| `docs/registre-traitements.md` | registre des traitements |
| `docs/analyse-impact.md` | analyse d'impact sur la protection des données |
| `docs/procedure-incident.md` | procédure de gestion des incidents |
| `backend/README.md`, `admin-web/README.md`, `website/README.md` | installation, déploiement, exploitation |
