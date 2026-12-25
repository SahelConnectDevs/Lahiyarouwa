# IPD — Document du plan de mise en œuvre

**Plateforme Lahiyar Ouwa Da Yaro** — suivi de la santé maternelle et infantile et de la planification familiale

| | |
|---|---|
| **Document** | IPD (Implementation Plan Document), 6ᵉ des six documents techniques : PRD, TRD, APF, DBD, BSD, IPD |
| **Version** | 1.0 (projet à valider) |
| **Date** | 25 décembre 2026 |
| **Périmètre** | application mobile, espace agent, admin web, API et site vitrine du dépôt `SahelConnectDevs/Lahiyarouwa` |
| **Public** | direction de SahelConnect, chef de projet, équipe technique, équipe de santé, équipe terrain, partenaires |
| **Langue** | français |

> Ce document dit **comment passer de la plateforme construite à un service en usage** : ce qui est fait, ce qui reste, dans quel ordre, avec qui, comment on met en production, comment on forme, et à quelles conditions on lance le pilote puis l'extension.
>
> Chaque tâche porte un **statut** : **Fait**, **En cours**, **À faire** ; et une **taille indicative** : **S** (quelques jours), **M** (une à deux semaines), **L** (plus de deux semaines). Les tailles sont des ordres de grandeur pour l'équipe actuelle ; les **dates**, les **noms** et les **budgets** sont **À valider** par la direction (section 13). Le plan ne fixe aucune date à sa place.

## Sommaire

1. [Introduction](#1-introduction)
2. [Point de départ](#2-point-de-départ)
3. [Organisation](#3-organisation)
4. [Environnements](#4-environnements)
5. [Lots de travail](#5-lots-de-travail)
6. [Enchaînement et calendrier](#6-enchaînement-et-calendrier)
7. [Mise en production](#7-mise-en-production)
8. [Le pilote terrain](#8-le-pilote-terrain)
9. [Formation et accompagnement](#9-formation-et-accompagnement)
10. [Exploitation et suivi](#10-exploitation-et-suivi)
11. [Critères de passage](#11-critères-de-passage)
12. [Risques de mise en œuvre](#12-risques-de-mise-en-œuvre)
13. [Décisions à prendre](#13-décisions-à-prendre)
14. [Annexes](#14-annexes)

---

## 1. Introduction

### 1.1 Objet

Le PRD fixe ce que le produit doit faire ; ce plan organise **la suite** : les tâches restantes, regroupées en **lots**, leur ordre et leurs dépendances, les règles de mise en production, le déroulement du pilote, la formation et l'exploitation au quotidien.

### 1.2 Liens avec les autres documents

| Document | Ce que l'IPD en reprend |
|---|---|
| PRD | les exigences prévues ou partielles (`EP-…`), les étapes du produit (§12), les décisions à prendre |
| TRD | les écarts techniques connus et les exigences de sécurité, de sauvegarde et d'exploitation |
| APF | les parcours incomplets (§9) ; les parcours servent aussi de support de formation |
| DBD | les écarts de design (nom, couleurs, voix) |
| BSD | les commandes de déploiement et d'exploitation |
| `NORMES.md` | les étapes restantes des normes (DHIS2, mCSD, SMART, identité, ASVS, HAPDP, WCAG) |
| `docs/securite-asvs.md`, `docs/procedure-incident.md` | le reste à faire en sécurité, la procédure d'incident |

---

## 2. Point de départ

### 2.1 Ce qui a été construit

L'historique du dépôt compte 84 commits du 7 juillet au 25 décembre 2026. Les grandes étapes :

| Période | Réalisations |
|---|---|
| juillet – septembre 2026 | création du projet Flutter, première couche API (connexion), tests, intégration continue, premier backend |
| début novembre 2026 | site vitrine, barre de navigation, backend Express complet avec déploiement sur le VPS, admin web, application branchée sur l'API, sauvegarde nocturne |
| 10 novembre 2026 | double authentification par e-mail, création de comptes, espace agent, mot de passe oublié, API de démo |
| 28 – 30 novembre 2026 | enfants, PF et rappels dans l'app ; inscription sur le terrain et « à relancer » ; indicateurs et exports ; nutrition ; journal d'audit ; zones ; notifications sans Firebase ; assistant santé multilingue ; messages vocaux et lecture à voix haute |
| 6 – 9 décembre 2026 | comptes de tous rôles avec invitation ; explications vocales des écrans traduisibles et enregistrables ; thèmes clair et sombre ; chargements ; nouveau site et nouveau logo |
| 23 – 24 décembre 2026 | FHIR R4 (0 erreur au validateur HL7), export DHIS2/ADX, annuaire mCSD, codes vaccins OMS, vérification OWASP ASVS L2, registre et analyse d'impact, consentement enregistré, audit WCAG 2.1 AA, copie chiffrée des sauvegardes |
| 25 décembre 2026 | calendriers en français, corrections de l'écran de bienvenue, documentation technique (PRD, TRD, APF, DBD, BSD) |

### 2.2 Ce qui est en service

| Élément | Où | État |
|---|---|---|
| API | `api.lahiyarouwadayaro.com` (VPS : nginx, PM2, Node 24 ; base MongoDB Atlas M0) | en ligne |
| Admin web et espace agent | `admin.lahiyarouwadayaro.com` (même VPS) | en ligne |
| Site vitrine | `lahiyarouwadayaro.com` (Hostinger) | en ligne |
| Tâches planifiées | PM2 : sauvegarde à 02:30, notifications à 07:00 et 17:00 | en service |
| Application mobile | testée en mode debug sur téléphone ; **pas encore publiée** sur Google Play | à publier |
| Intégration continue | GitHub Actions : mobile, backend, admin web (format, analyse, tests, build) | en service, sans déploiement automatique |

### 2.3 Ce qui reste, en résumé

| Domaine | Restant | Lot |
|---|---|---|
| Publication Android | clé de signature de production, fiche Google Play, déclaration des données, test fermé | L1 |
| Contenus | validation DSRSE, traductions et voix haoussa / zarma | L2 |
| Conformité | formalités HAPDP, validation du registre et de l'analyse d'impact, noms dans la procédure d'incident | L3 |
| Sécurité et exploitation | copie hors serveur en service, politique de mots de passe, rotation des secrets, journaux, test d'intrusion | L4 |
| Parcours de l'application | 9 exigences « Prévu » du PRD (mot de passe oublié, DDR, alertes, etc.) | L5 |
| Interopérabilité | codes DHIS2, structures de santé, identifiant national | L6 |
| Pilote | choix, préparation, déroulement, évaluation | L7 |
| Extension | serveur vocal, DHIS2 automatique, iPhone, hors connexion | L8 |

---

## 3. Organisation

### 3.1 Rôles

Les noms sont **À valider** ; une même personne peut tenir plusieurs rôles.

| Rôle | Responsabilités |
|---|---|
| **Direction (SahelConnect)** | décisions (section 13), budget, relations avec le Ministère, la HAPDP et les partenaires, validation des étapes |
| **Chef de projet** | suivi du plan, coordination des lots, comptes rendus, critères de passage |
| **Équipe technique** | développement, déploiement, exploitation, sécurité, sauvegardes |
| **Référent santé / DSRSE** | validation des contenus médicaux, calendriers, signes de danger, conduite à tenir |
| **Équipe contenus** | rédaction, traduction haoussa et zarma, enregistrement des voix, réponses de l'assistant |
| **Équipe terrain** | choix des agents, formation, accompagnement, retours d'usage |
| **Référent protection des données** | registre, analyse d'impact, droits des personnes, incidents de données |
| **Juriste** | formalités HAPDP, cadre des transferts hors du Niger, conditions d'utilisation |

### 3.2 Qui fait quoi par lot

R = réalise · V = valide · C = consulté

| Lot | Direction | Chef de projet | Technique | Santé / DSRSE | Contenus | Terrain | Données / juriste |
|---|---|---|---|---|---|---|---|
| L1 Publication Android | V | C | R | — | C | — | C |
| L2 Contenus et langues | V | C | C | V | R | C | — |
| L3 Conformité | V | C | C | — | — | — | R |
| L4 Sécurité et exploitation | V | C | R | — | — | — | C |
| L5 Parcours de l'application | V | C | R | C | C | C | — |
| L6 Interopérabilité | V | C | R | C | — | — | — |
| L7 Pilote | V | R | C | C | C | R | C |
| L8 Extension | V | R | R | C | C | C | C |

### 3.3 Rythme de travail

| Rencontre | Fréquence proposée | Participants | Contenu |
|---|---|---|---|
| Point d'avancement | chaque semaine | chef de projet, technique, contenus | avancement des lots, blocages |
| Comité de pilotage | chaque mois | direction, chef de projet, santé, terrain | décisions, critères de passage, indicateurs |
| Revue des contenus | à chaque lot de contenus | santé, contenus | validation avant publication |
| Point terrain (pendant le pilote) | chaque semaine | terrain, chef de projet | retours des agents, alertes non traitées |

---

## 4. Environnements

```mermaid
flowchart TB
    subgraph DEV["Poste de développement"]
        D1["API de démo en mémoire<br/>npm run dev:memory"]
        D2["Admin web<br/>npm run dev"]
        D3["Application en debug<br/>flutter run"]
    end
    subgraph CI["GitHub Actions"]
        C1["mobile-ci · backend-ci · admin-web-ci<br/>format, analyse, tests, build"]
    end
    subgraph PROD["Production"]
        P1["VPS : nginx + PM2<br/>API, admin web, tâches"]
        P2[("MongoDB Atlas")]
        P3["Hostinger<br/>site vitrine"]
        P4["Google Play<br/>application"]
    end
    T["Environnement de test<br/>(à créer)"]
    DEV -- "git push" --> CI
    DEV -- "deploy.sh" --> P1
    P1 --> P2
    DEV -- "téléversement" --> P3
    DEV -. "build signé" .-> P4
    DEV -. "à prévoir" .-> T
```

| Environnement | Usage | État |
|---|---|---|
| Poste de développement | développement, démonstrations : l'API de démo en mémoire ne touche jamais la production | Fait |
| Intégration continue | vérifie chaque envoi sur `main` (format, analyse, tests, build), par composant | Fait |
| **Environnement de test** | test d'intrusion, essai d'import DHIS2, essais de restauration, recette avant le pilote ; **sans donnée réelle** | À faire (M) |
| Production | service réel | Fait |

**Point d'attention** : une version debug de l'application vise par défaut l'API de production ; pour tester sans écrire dans la base réelle, lancer l'application avec `--dart-define=API_BASE_URL=…` vers l'API de démo.

---

## 5. Lots de travail

### L1 — Publication sur Google Play

| # | Tâche | Taille | Statut | Dépend de |
|---|---|---|---|---|
| L1.1 | Créer la **clé de signature de production** (keystore d'envoi) et la configurer dans `android/app/build.gradle.kts` ; aujourd'hui la version release est signée avec la clé de debug | S | À faire | — |
| L1.2 | Ranger la clé et ses mots de passe hors du dépôt, en deux exemplaires, à deux endroits | S | À faire | L1.1 |
| L1.3 | Fixer le numéro de version (`pubspec.yaml`, aujourd'hui `1.0.0+1`) et la règle d'incrément | S | À faire | — |
| L1.4 | Build release avec `--obfuscate --split-debug-info`, symboles archivés en privé ; liste de contrôle d'avant publication (annexe A) | S | À faire | L1.1 |
| L1.5 | Créer la fiche Google Play : nom (décision PRD n° 1), description, captures, icône, catégorie Santé, coordonnées | M | À faire | L2 (captures avec contenus finaux) |
| L1.6 | Remplir la **déclaration de sécurité des données** à partir de la politique de confidentialité et du registre | S | À faire | L3 |
| L1.7 | Indiquer les URL de la politique de confidentialité et de suppression de compte (déjà en ligne) | S | Fait (pages publiées) | — |
| L1.8 | Test interne puis test fermé avec l'équipe et quelques agents | M | À faire | L1.4 |
| L1.9 | Publication ; sur le site, passer « Bientôt sur Google Play » à « Disponible sur Google Play » | S | À faire | L1.8, critères §11 |
| L1.10 | Vérifier que la boîte `contact@lahiyarouwadayaro.com` existe et est relevée | S | À faire | — |

### L2 — Contenus et langues

| # | Tâche | Taille | Statut | Dépend de |
|---|---|---|---|---|
| L2.1 | Relire et valider avec la DSRSE : calendrier des CPN, calendrier vaccinal, signes de danger, méthodes de PF | M | À faire | rôles (§3) |
| L2.2 | Valider les conseils, les fiches de nutrition et les réponses de l'assistant | M | À faire | L2.1 |
| L2.3 | Traduire en haoussa et en zarma, par ordre : signes de danger, explications des 6 écrans, conseils, nutrition, réponses de l'assistant | L | À faire | L2.1, L2.2 |
| L2.4 | **Enregistrer les vraies voix** des explications des écrans (admin web › Explications des écrans), puis des contenus prioritaires | M | À faire | L2.3 |
| L2.5 | Activer chaque langue dans l'admin web (réglages de l'assistant : nom, messages, voix) une fois ses contenus prêts | S | À faire | L2.3 |
| L2.6 | Faire écouter les enregistrements à des femmes du public visé ; corriger | S | À faire | L2.4 |
| L2.7 | Fixer le rythme de revue des contenus (par exemple chaque trimestre) | S | À faire | décision |

### L3 — Conformité et protection des données

| # | Tâche | Taille | Statut | Dépend de |
|---|---|---|---|---|
| L3.1 | Registre des traitements et analyse d'impact rédigés | — | Fait (projets) | — |
| L3.2 | Faire valider le registre et l'analyse d'impact par un juriste ; compléter les cases `[…]` (référent, sous-traitants) | M | À faire | juriste |
| L3.3 | Établir les formalités auprès de la HAPDP (déclaration ou autorisation) et le cadre des transferts hors du Niger (Atlas, VPS, Brevo) | L | À faire | L3.2 |
| L3.4 | Compléter la procédure d'incident avec les noms et les contacts | S | À faire | rôles |
| L3.5 | Charte de confidentialité signée par les agents ; revue régulière du journal d'audit | S | À faire | — |
| L3.6 | Règle interne sur les exports CSV ; seuil de masquage des petits effectifs | S | À faire | décision |
| L3.7 | Conduite à tenir pour une bénéficiaire mineure | S | À faire | DSRSE |
| L3.8 | Rédiger les conditions d'utilisation (entrée du menu Plus sans écran aujourd'hui) | S | À faire | juriste |

### L4 — Sécurité et exploitation

| # | Tâche | Taille | Statut | Dépend de |
|---|---|---|---|---|
| L4.1 | Choisir le fournisseur de stockage, puis mettre en service la **copie chiffrée hors du VPS** (clé privée gardée hors ligne) | S | À faire (code prêt) | décision |
| L4.2 | Premier **test de restauration** à partir d'une copie réelle, puis chaque trimestre | S | À faire | L4.1 |
| L4.3 | Décider la politique de mots de passe (au moins 8 caractères et liste interdite pour admins et agents) et la mettre en œuvre | S | À faire | décision |
| L4.4 | Politique de rotation des secrets ; une clé par usage au lieu de `JWT_SECRET` partout | M | À faire | — |
| L4.5 | Journaliser les refus d'accès et les dépassements de débit ; copie des journaux hors du serveur | M | À faire | — |
| L4.6 | API en HTTP : répondre 403 au lieu de rediriger (nginx, accès root) | S | À faire | — |
| L4.7 | Délai d'inactivité de l'admin web ; « fermer toutes les sessions » | S | À faire | — |
| L4.8 | Ajouter un e-mail aux agents qui n'en ont pas (double authentification pour tous) | S | À faire | terrain |
| L4.9 | Créer l'environnement de test (§4) | M | À faire | — |
| L4.10 | **Test d'intrusion** par un tiers indépendant, avec accord écrit, sur l'environnement de test | M | À faire | L4.9, budget |
| L4.11 | Authentifier le domaine dans Brevo (SPF, DKIM, DMARC) et envoyer depuis une adresse du domaine | S | À faire | — |
| L4.12 | Surveiller la taille de la base (quota Atlas M0 affiché dans « État du système ») ; prévoir le passage à une offre payante avant la limite | S | À faire (au fil de l'eau) | — |
| L4.13 | Épingler le certificat de l'API dans l'application | M | À faire | — |

### L5 — Parcours de l'application à compléter

| # | Tâche | Exigence PRD | Taille | Statut |
|---|---|---|---|---|
| L5.1 | Mot de passe oublié dans l'application | EP-CPT-07 | M | À faire |
| L5.2 | « Télécharger mes données » | EP-CPT-08 | M | À faire |
| L5.3 | Garder le choix « Plus tard » de la DDR | EP-GRO-04 | S | À faire |
| L5.4 | Corriger la DDR, déclarer l'accouchement (routes existantes) | EP-GRO-05 | M | À faire |
| L5.5 | Liste de ses alertes | EP-ALR-06 | S | À faire |
| L5.6 | Appel direct de l'agent ; « Numéros utiles » | EP-ALR-07 | S | À faire (numéros à fournir) |
| L5.7 | Historique des contractions | EP-CTR-03 | S | À faire |
| L5.8 | Verrouillage par code et notifications discrètes | EP-TR-09 | M | À faire (après avis du terrain) |
| L5.9 | « À propos », « Conditions d'utilisation », « Centres de santé » du menu Plus : écran ou masquage | — | S | À faire |
| L5.10 | Nom du produit uniforme (décision PRD n° 1) ; balise `theme-color` du site | — | S | À faire |

### L6 — Interopérabilité

| # | Tâche | Taille | Statut | Dépend de |
|---|---|---|---|---|
| L6.1 | Façade FHIR R4, terminologies, annuaire mCSD, export ADX | — | Fait | — |
| L6.2 | Obtenir du Ministère : instance DHIS2, compte technique, data set, codes des data elements et des unités d'organisation | — | À faire | Ministère |
| L6.3 | Remplir `backend/src/config/dhis2.ts` et les codes des zones ; importer un fichier ADX à la main sur l'instance de test du Ministère | M | À faire | L6.2 |
| L6.4 | Obtenir et importer la liste officielle des structures de santé ; écran « Centres de santé » | M | À faire | Ministère |
| L6.5 | Envoi automatique mensuel vers DHIS2 | M | À faire | L6.3 validé |
| L6.6 | Identifiant national de la patiente, quand le Ministère le définit | M | À faire | Ministère |
| L6.7 | Alignement CPN et PF sur les kits SMART de l'OMS, quand les guides sont publiés | M | À faire | OMS |

### L7 — Pilote terrain

Détail en section 8.

| # | Tâche | Taille | Statut | Dépend de |
|---|---|---|---|---|
| L7.1 | Choisir la zone, les structures et les agents du pilote ; fixer la durée et les effectifs | S | À faire | décision |
| L7.2 | Créer l'arbre des zones du pilote et les comptes des agents dans l'admin web | S | À faire | L7.1 |
| L7.3 | Former les agents et les administrateurs (section 9) | M | À faire | L7.2, L1.8 |
| L7.4 | Inscrire les premières bénéficiaires avec leur accord | M | À faire | L7.3, L1.9 ou test fermé |
| L7.5 | Tests d'usage avec des femmes peu alphabétisées (signaler un danger, écouter, retrouver un rappel) | M | À faire | L7.4 |
| L7.6 | Suivi hebdomadaire (§3.3) et bilan à mi-parcours | L | À faire | L7.4 |
| L7.7 | Bilan final : indicateurs, retours, décision d'extension | S | À faire | L7.6 |

### L8 — Extension

| # | Tâche | Exigence PRD | Taille | Statut |
|---|---|---|---|---|
| L8.1 | Nouvelles zones et nouveaux agents | — | M | À faire |
| L8.2 | Serveur vocal interactif pour les téléphones simples | EP-LNG-05 | L | À faire |
| L8.3 | Envoi automatique vers DHIS2 | EP-ADM-08 | M | À faire (voir L6.5) |
| L8.4 | Travail hors connexion pour les agents, si le pilote le montre nécessaire | EP-AGT-07 | L | À faire |
| L8.5 | Publication iPhone et notifications en arrière-plan sur iPhone | EP-RAP-05 | L | À faire (décision) |
| L8.6 | FHIR en écriture : recevoir des données des structures de santé | — | L | À faire |

---

## 6. Enchaînement et calendrier

### 6.1 Dépendances

```mermaid
flowchart TB
    DEC["Décisions de la direction<br/>(section 13)"]
    L2["L2 Contenus validés,<br/>traduits et enregistrés"]
    L3["L3 Conformité<br/>HAPDP"]
    L4["L4 Sécurité et<br/>copie hors serveur"]
    L1["L1 Publication<br/>Google Play"]
    L5["L5 Parcours<br/>prioritaires"]
    L7["L7 Pilote terrain"]
    L6["L6 DHIS2 et<br/>structures officielles"]
    L8["L8 Extension"]
    DEC --> L2
    DEC --> L3
    DEC --> L4
    L2 --> L1
    L3 --> L1
    L4 --> L7
    L1 --> L7
    L5 --> L7
    L7 --> L8
    L6 --> L8
```

Le **chemin critique** passe par les contenus (L2 : validation, traduction, voix) et la conformité (L3 : formalités HAPDP), qui dépendent de personnes extérieures à l'équipe technique. Le travail technique (L1, L4, L5) peut avancer en parallèle.

### 6.2 Phases proposées

Durées **indicatives**, à confirmer selon les personnes disponibles ; la date de départ est **À valider**.

| Phase | Contenu | Durée indicative | Sortie |
|---|---|---|---|
| **A. Décisions et lancement** | réponses aux décisions (§13), rôles nommés, budget | 2 semaines | plan validé |
| **B. Préparation** | L1 (sauf publication), L2, L3.2 – L3.4, L4.1 – L4.3, L5 prioritaires (L5.1, L5.3 – L5.6, L5.10) | 6 à 10 semaines | critères de lancement du pilote réunis (§11.1) |
| **C. Pilote** | L7, publication Google Play (L1.9) ou test fermé élargi ; L4.9 – L4.10 en parallèle | 3 à 6 mois | bilan du pilote |
| **D. Ajustements** | retours du pilote, reste de L5, L6.3 | 4 à 8 semaines | critères d'extension réunis (§11.2) |
| **E. Extension** | L8, L6.5 | selon le plan d'extension | — |

### 6.3 Ordre dans la phase de préparation

| Semaine (indicative) | Technique | Contenus et santé | Direction et conformité |
|---|---|---|---|
| 1 – 2 | clé de signature, version, build release (L1.1 – L1.4) ; copie hors serveur (L4.1) | validation DSRSE du calendrier et des signes de danger (L2.1) | juriste : registre et analyse d'impact (L3.2) |
| 3 – 4 | parcours prioritaires (L5) ; mots de passe (L4.3) ; test de restauration (L4.2) | traduction des signes de danger et des explications des écrans (L2.3) | formalités HAPDP engagées (L3.3) ; procédure d'incident (L3.4) |
| 5 – 6 | test interne Google Play (L1.8) | enregistrement des voix (L2.4) ; validation des conseils (L2.2) | fiche Google Play et déclaration des données (L1.5, L1.6) |
| 7 – 10 | corrections ; environnement de test (L4.9) | traduction des conseils et de la nutrition (L2.3) ; écoute par des femmes (L2.6) | choix et préparation du pilote (L7.1, L7.2) ; formation (L7.3) |

---

## 7. Mise en production

### 7.1 Règles communes

| Règle | Détail |
|---|---|
| Une mise en production est **décidée** | chaque mise en ligne en production est approuvée explicitement par le responsable désigné |
| La CI est verte | les trois workflows vérifient format, analyse, tests et build ; rien ne part en production avec une CI rouge |
| Pas de secret dans le dépôt | les secrets vivent dans `shared/.env` sur le VPS (droits 600) ; `.env.example` liste les noms |
| Retour arrière prévu | chaque composant peut revenir à la version précédente (ci-dessous) |
| Documenter | une modification de collecte de données met à jour la politique de confidentialité et le registre dans le même changement |

### 7.2 Par composant

| Composant | Commande | Ce que fait le script | Retour arrière |
|---|---|---|---|
| API | `./backend/deploy/deploy.sh deploy@<vps>` | compile en local, envoie une nouvelle version, installe, ajoute les contenus de départ manquants, recharge PM2 sans coupure, vérifie `/health` | automatique si `/health` échoue ; sinon `ln -sfn releases/<ancienne> current && pm2 reload lahiyarouwa-api` |
| Admin web | `./admin-web/deploy/deploy.sh deploy@<vps>` | compile et teste en local, bascule le lien `current` | `ROLLBACK=1` |
| Site vitrine | téléverser le contenu de `website/` sur Hostinger (règles dans `.htaccess`) | — | téléverser la version précédente |
| Application | build signé, envoi sur Google Play (piste de test, puis production) | — | publier une version corrigée, avec un numéro de version supérieur |

### 7.3 Après une mise en production

1. `curl https://api.lahiyarouwadayaro.com/health` et `pm2 status` ;
2. connexion à l'admin web (le code doit arriver par e-mail) ;
3. dans « Supervision › État du système » : base, dernière sauvegarde, copie hors serveur ;
4. ouvrir l'application et vérifier l'accueil, un rappel et la lecture à voix haute.

---

## 8. Le pilote terrain

### 8.1 Objectifs du pilote

| Objectif | Mesure |
|---|---|
| Vérifier que les femmes visées savent utiliser l'application, y compris sans savoir lire | tests d'usage réussis (signaler, écouter, retrouver un rappel) |
| Vérifier que les agents suivent et relancent avec l'espace agent | suivis enregistrés, liste « à relancer » traitée, délai de traitement des alertes |
| Observer un premier effet sur les CPN et les vaccins | indicateurs du PRD §9, au début et à la fin |
| Repérer les problèmes avant d'étendre | journal des retours, incidents |

### 8.2 Paramètres À valider

| Paramètre | Proposition à discuter |
|---|---|
| Zone | une commune ou une aire de santé, avec ses structures |
| Agents | un petit groupe, volontaires, avec un téléphone et un e-mail |
| Bénéficiaires | effectif défini avec l'équipe terrain |
| Durée | assez longue pour couvrir plusieurs CPN et des rendez-vous de vaccination (par exemple 3 à 6 mois) |
| Langues | celles parlées dans la zone, avec leurs contenus prioritaires prêts |

### 8.3 Déroulement

```mermaid
flowchart TB
    P1["Préparer<br/>zones, comptes,<br/>formation"] --> P2["Inscrire<br/>avec accord"]
    P2 --> P3["Suivre<br/>chaque semaine"]
    P3 --> P4["Bilan<br/>mi-parcours"]
    P4 --> P3
    P4 --> P5["Bilan final<br/>et décision"]
```

| Étape | Qui | Outil |
|---|---|---|
| Préparer les zones et les comptes des agents | administrateur | admin web › Zones, Agents |
| Former | terrain + technique | section 9 |
| Inscrire une femme, avec son accord oral, écrit ou dans l'application | agent | espace agent › Nouvelle bénéficiaire |
| Suivre, relancer, traiter les alertes | agent | espace agent › Accueil, À relancer, Alertes |
| Suivre l'activité | chef de projet | admin web › Indicateurs, activité des agents, alertes |
| Recueillir les retours | terrain | entretiens, groupe de discussion |
| Faire le bilan | comité de pilotage | indicateurs, retours, incidents |

---

## 9. Formation et accompagnement

| Public | Contenu | Format proposé | Supports existants |
|---|---|---|---|
| **Agents** | se connecter avec le code ; lire l'accueil et « à relancer » ; inscrire une femme et recueillir son accord ; traiter une alerte ; écouter un vocal ; noter un suivi ; règles de confidentialité | demi-journée en présentiel, sur leur téléphone, avec l'API de démo | APF §5 (parcours P-A01 à P-A06), captures de l'espace agent |
| **Administrateurs** | comptes et invitations ; zones ; contenus et traductions ; enregistrement des voix ; messages ; indicateurs et exports ; journal et état du système | une journée | APF §6 (P-D01 à P-D10), BSD |
| **Équipe contenus** | traduire dans l'admin web ; enregistrer une voix (micro ou fichier) ; publier ; enrichir l'assistant à partir des questions sans réponse | demi-journée | APF P-D04 à P-D06 |
| **Bénéficiaires** | installer, créer son compte, écouter, signaler, retrouver ses rappels | par l'agent, lors de l'inscription | explications vocales des écrans dans l'application |

Une **API de démo** (`npm run dev:memory`) fournit des comptes fictifs : la formation n'utilise jamais de données réelles.

---

## 10. Exploitation et suivi

### 10.1 Tâches régulières

| Fréquence | Tâche | Qui |
|---|---|---|
| chaque jour (automatique) | sauvegarde à 02:30 ; notifications à 07:00 et 17:00 ; purge des comptes inactifs et des vocaux de plus d'un an | PM2 |
| chaque semaine | regarder « État du système » (base, sauvegardes, échecs de connexion, exports) ; alertes ouvertes depuis longtemps | administrateur |
| chaque mois | indicateurs pour le comité de pilotage ; export DHIS2 (quand les codes existent) ; revue du journal d'audit | chef de projet, référent données |
| chaque trimestre | test de restauration d'une sauvegarde ; revue des contenus ; mise à jour des dépendances | technique, santé |
| chaque année et à chaque version majeure | vérification OWASP ASVS ; audit d'accessibilité ; relecture du registre et de l'analyse d'impact | technique, référent données |

### 10.2 Incidents

La conduite à tenir est dans `docs/procedure-incident.md` (à compléter avec les noms, L3.4). En cas de fuite de données, le référent protection des données est prévenu immédiatement.

### 10.3 Capacité

| Ressource | Seuil à surveiller | Action |
|---|---|---|
| Base Atlas M0 (512 Mo) | taille affichée dans « État du système » | passer à une offre supérieure avant la limite |
| Mémoire de l'API (limite PM2 de 1,2 Go par processus) | redémarrages dans `pm2 status` | ajuster ou agrandir le VPS |
| Envoi d'e-mails (offre gratuite Brevo : 300 par jour) | volume de codes et d'invitations | offre supérieure si le nombre d'agents grandit |
| Disque du VPS (vocaux, voix, sauvegardes) | espace libre | purge déjà automatique ; agrandir si besoin |

---

## 11. Critères de passage

### 11.1 Pour lancer le pilote

| # | Critère | Lot |
|---|---|---|
| 1 | Contenus médicaux validés par la DSRSE | L2.1, L2.2 |
| 2 | Signes de danger et explications des écrans traduits et enregistrés dans les langues de la zone | L2.3, L2.4 |
| 3 | Formalités HAPDP engagées, et accord du juriste pour un pilote | L3.2, L3.3 |
| 4 | Application signée avec la clé de production, en test fermé ou publiée | L1 |
| 5 | Copie chiffrée hors serveur en service et un test de restauration réussi | L4.1, L4.2 |
| 6 | Agents formés, comptes créés avec double authentification | L7.2, L7.3, L4.8 |
| 7 | Procédure d'incident complétée avec les noms | L3.4 |
| 8 | Parcours prioritaires livrés (L5 retenus par la direction) | L5 |

### 11.2 Pour étendre

| # | Critère |
|---|---|
| 1 | Bilan du pilote présenté au comité : indicateurs, retours, incidents |
| 2 | Tests d'usage réussis par les femmes visées (valeur À valider) |
| 3 | Délai médian de traitement des alertes dans la cible (À valider) |
| 4 | Aucun incident de données non résolu |
| 5 | Test d'intrusion fait et ses écarts importants corrigés |
| 6 | Capacité vérifiée pour le nombre de bénéficiaires visé (base, e-mails, VPS) |

---

## 12. Risques de mise en œuvre

| # | Risque | Effet | Mesure |
|---|---|---|---|
| RM1 | Validation DSRSE lente | pilote retardé | commencer par le calendrier et les signes de danger ; réunions de validation planifiées |
| RM2 | Traducteurs et voix difficiles à trouver | langues locales absentes au lancement | prioriser 6 explications d'écran et les signes de danger ; enregistrement simple depuis le navigateur |
| RM3 | Formalités HAPDP longues | lancement bloqué | engager tôt ; dossier déjà prêt (registre, analyse d'impact) |
| RM4 | Perte de la clé de signature Android | impossible de mettre l'application à jour | deux copies à deux endroits ; étudier la signature d'application gérée par Google Play |
| RM5 | Perte de la clé privée des sauvegardes | copies illisibles | deux copies hors ligne, phrase secrète gardée séparément |
| RM6 | Équipe technique réduite | retards, dépendance à une personne | documentation technique complète (6 documents), scripts de déploiement, CI |
| RM7 | Ministère sans réponse sur DHIS2 ou les structures | interopérabilité en attente | fonctions prêtes, activées dès réception ; ne bloque pas le pilote |
| RM8 | Débordement de l'offre gratuite (Atlas, Brevo) | panne ou refus d'envoi | surveillance (§10.3) ; budget d'hébergement prévu |
| RM9 | Une version debug écrit dans la base réelle | données de test en production | consignes (§4), API de démo pour les essais |

---

## 13. Décisions à prendre

| # | Décision | Pour | Qui |
|---|---|---|---|
| 1 | Date de départ du plan et calendrier cible | §6 | direction |
| 2 | Noms des personnes pour chaque rôle | §3 | direction |
| 3 | Budget : test d'intrusion, stockage hors serveur, hébergement, traductions et voix, formation | L1, L2, L4, L7 | direction |
| 4 | Fournisseur de stockage pour la copie chiffrée | L4.1 | direction |
| 5 | Politique de mots de passe | L4.3 | direction |
| 6 | Zone, effectifs et durée du pilote | §8 | direction + terrain |
| 7 | Parcours de l'application à livrer avant le pilote | L5 | direction |
| 8 | Publication Google Play avant ou pendant le pilote (ou test fermé seulement) | L1.9 | direction |
| 9 | Nom officiel du produit (PRD, décision n° 1) | L1.5, L5.10 | direction |
| 10 | Valeurs cibles des critères de passage | §11 | direction + santé |
| 11 | Les décisions ouvertes du PRD (§13) | — | direction |

---

## 14. Annexes

### Annexe A — Liste de contrôle avant publication de l'application

| # | Vérification |
|---|---|
| 1 | `dart format --set-exit-if-changed .` |
| 2 | `flutter analyze` : 0 problème |
| 3 | `flutter test --coverage` : tous les tests passent ; pas de baisse de couverture dans `lib/core` ni dans les couches `data/` et `providers/` |
| 4 | L'adresse de l'API est celle de production, en `https://`, sans `--dart-define=API_BASE_URL` |
| 5 | `AndroidManifest.xml` déclare toujours la permission `INTERNET` ; aucune permission nouvelle sans usage justifié |
| 6 | Build signé avec la **clé de production**, avec `--obfuscate --split-debug-info=<dossier>` ; symboles archivés en privé, jamais dans le dépôt |
| 7 | Réduction R8 laissée active pour la version release |
| 8 | `flutter pub outdated` : aucune dépendance avec une faille connue |
| 9 | Numéro de version incrémenté |
| 10 | Politique de confidentialité à jour si la collecte a changé |

### Annexe B — Commandes utiles

| Besoin | Commande |
|---|---|
| API de démo locale | `cd backend && npm run dev:memory` |
| Déployer l'API | `./backend/deploy/deploy.sh deploy@<vps>` |
| Déployer l'admin web | `./admin-web/deploy/deploy.sh deploy@<vps>` |
| Créer un administrateur | `npm run create-admin -- --email <e-mail> --name "<nom>"` (sur le VPS) |
| État de l'API | `pm2 status` · `curl https://api.lahiyarouwadayaro.com/health` |
| Sauvegarde manuelle | `npm run backup` (avec `BACKUP_DIR`) |
| Vérifier une sauvegarde | `npm run restore -- <fichier>` |
| Restaurer | `npm run restore -- <fichier> --confirm` (vers une base de test d'abord) |
| Clés des copies hors serveur | `npm run backup:keygen` · `npm run backup:decrypt` (sur un PC de l'équipe) |

### Annexe C — Documents de référence

| Document | Contenu |
|---|---|
| `docs/01-PRD.md` | exigences produit |
| `docs/02-TRD.md` | exigences techniques |
| `docs/03-APF.md` | parcours de l'application |
| `docs/04-DBD.md` | cadrage du design |
| `docs/05-BSD.md` | schéma du serveur |
| `backend/README.md`, `admin-web/README.md`, `website/README.md` | déploiement et exploitation |
| `NORMES.md` | étapes des normes |
| `docs/securite-asvs.md`, `docs/procedure-incident.md` | sécurité, incidents |
| `docs/registre-traitements.md`, `docs/analyse-impact.md` | protection des données |
| `docs/accessibilite.md` | accessibilité |
