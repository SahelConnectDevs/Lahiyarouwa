# Normes d'interopérabilité et de sécurité — Lahiyar Ouwa Da Yaro

Ce fichier suit l'alignement de la plateforme sur les normes des systèmes d'information de santé : **HL7 FHIR**, terminologies (**LOINC**, **CVX**, **ATC**), **OMS SMART Guidelines**, **DHIS2 / ADX**, **OpenHIE / IHE**, sécurité (**OWASP ASVS**, ISO 27001) et protection des données (loi nigérienne, **HAPDP**).

Pour chaque norme, il indique **ce qui est fait**, **ce qui reste à faire** et **comment procéder**. Mettez-le à jour dans le même commit que tout changement qui touche à ces normes.

> Dernière mise à jour : 23 décembre 2026 — étape 1 (façade FHIR et terminologies) terminée et **déployée** sur https://api.lahiyarouwadayaro.com/api/fhir (`metadata` vérifié en ligne).

---

## 1. Tableau de bord

| # | Norme | État | Où |
|---|---|---|---|
| 1 | **HL7 FHIR R4** — lecture du dossier | ✅ Fait (lecture seule) | `backend/src/services/fhir*`, `/api/fhir` |
| 2 | **Terminologies** LOINC, CVX, ATC | ✅ Fait pour les données exposées | `backend/src/services/fhir/terminology.ts` |
| 3 | Validation officielle des ressources FHIR | ⏳ À faire | [Étape 3](#étape-3--valider-les-ressources-avec-le-validateur-officiel-hl7) |
| 4 | **DHIS2 / ADX** — remontée des indicateurs | ⏳ À faire (bloqué : codes DHIS2 du Ministère) | [Étape 4](#étape-4--remonter-les-indicateurs-vers-dhis2-adx) |
| 5 | **IHE mCSD** — zones et structures de santé officielles | 🟡 Partiel (zones exposées en `Location`) | [Étape 5](#étape-5--relier-les-zones-aux-référentiels-officiels-ihe-mcsd) |
| 6 | **OMS SMART Guidelines** (kits CPN, vaccination, PF) | ⏳ À faire | [Étape 6](#étape-6--aligner-les-données-sur-les-kits-smart-de-loms) |
| 7 | **Identité** (registre des patients, IHE PIXm/PDQm) | ⏳ À faire (dépend du pays) | [Étape 7](#étape-7--identifiant-de-la-patiente) |
| 8 | **OWASP ASVS** niveau 2 | 🟡 Bonnes pratiques en place, audit à faire | [Étape 8](#étape-8--sécurité-owasp-asvs-et-pratiques-iso-27001) |
| 9 | **Loi n° 2017-28** modifiée (HAPDP) | 🟡 Mesures en place, formalités à faire | [Étape 9](#étape-9--protection-des-données-hapdp) |
| 10 | **WCAG 2.1 AA** (accessibilité) | 🟡 Partiel, non audité | [Étape 10](#étape-10--accessibilité-wcag-21-aa) |
| 11 | FHIR en écriture (recevoir des données d'un centre de santé) | ⏳ Plus tard | [Étape 11](#étape-11--fhir-en-écriture) |

Légende : ✅ fait · 🟡 partiel · ⏳ à faire.

---

## 2. Ce qui est fait

### Étape 1 — Façade FHIR R4 en lecture seule

L'API expose les données existantes au format **HL7 FHIR R4 (4.0.1)**, sous `/api/fhir`, en `application/fhir+json`. Rien ne change pour l'application mobile ni pour l'admin web : la façade **lit** les mêmes collections et **convertit** à la volée. Aucune collection n'a été modifiée.

**Routes**

| Route | Rôle | Réponse |
|---|---|---|
| `GET /api/fhir/metadata` | public | `CapabilityStatement` : ce que sait faire le serveur |
| `GET /api/fhir/Patient/:id` | femme, agent | `Patient` (la femme ou l'un de ses enfants) |
| `GET /api/fhir/Patient/:id/$everything` | femme, agent | `Bundle` de tout le dossier |
| `GET /api/fhir/{Type}?patient=:id` | femme, agent | `Bundle` filtré : `RelatedPerson`, `EpisodeOfCare`, `Encounter`, `Observation`, `Immunization` |
| `GET /api/fhir/Location` et `/Location/:id` | tout compte connecté | Zones administratives |

`?patient=` accepte `abc…` comme `Patient/abc…`. Les erreurs sont des `OperationOutcome` (codes `login`, `forbidden`, `not-found`, `invalid`, `throttled`, `exception`).

**Règles d'accès** : ce sont exactement celles du reste de l'API, appliquées dans `services/fhir.service.ts`.
- Une femme ne lit que son dossier et celui de ses enfants.
- Un agent (relais) ne lit que les bénéficiaires **rattachées à lui** et **qui ont consenti au partage** (`partageRelais`). Chacune de ses lectures est inscrite au journal d'audit (`fhir.lecture`, `fhir.dossier`, `fhir.recherche`).
- Un administrateur **ne lit jamais** le suivi de santé (403). Il ne lit que les zones.
- Un dossier inaccessible répond 404, pas 403, pour ne pas révéler qu'il existe.

**Correspondance des données**

| Donnée de la plateforme | Ressource FHIR | Codes |
|---|---|---|
| Bénéficiaire (`User`, rôle `user`) | `Patient` (gender `female`) | téléphone en `telecom`, secteur en `address.text` |
| Agent rattaché | `Practitioner` + `Patient.generalPractitioner` | nom et téléphone, jamais l'e-mail |
| Enfant (`Child`) | `Patient` | `gender` male / female / unknown |
| Lien mère-enfant | `RelatedPerson` | `v3-RoleCode` **MTH** |
| Grossesse (`Pregnancy`) | `EpisodeOfCare` | code local `episode#grossesse` |
| Date des dernières règles | `Observation` | LOINC **8665-2** |
| Terme prévu (DDR + 280 j) | `Observation` | LOINC **11779-6** |
| Âge gestationnel (grossesse en cours) | `Observation` (UCUM `wk`) | LOINC **49051-6** |
| Date d'accouchement | `Observation` | LOINC **93857-1** |
| CPN effectuée | `Encounter` (classe `AMB`) | code local `consultation#cpn-N` |
| Dose de vaccin (`VaccinationRecord`) | `Immunization` | CVX + ATC + code local ; `primarySource: false`, `reportOrigin: recipient` (saisi par la mère) |
| Poids de naissance | `Observation` (UCUM `g`) | LOINC **8339-4** |
| Méthode de PF (`ContraceptionRecord`) | `Observation` (catégorie `social-history`) | LOINC **8659-5** ; valeur = code local `methode-pf` |
| Signe de danger (`Alert`) | `Observation` (catégorie `survey`) | code local `signe-danger` |
| Zone (`Zone`) | `Location` (`physicalType: jdn`, `partOf`) | code local `type-zone` |

**Pas exposé, volontairement** : contractions, notes de suivi des agents, messages vocaux, questions à l'assistant, journal d'audit. Soit ce ne sont pas des données cliniques, soit ce sont des notes internes.

**Codes standard vérifiés** (sources consultées le 23/12/2026 : [table CVX des CDC](https://www2.cdc.gov/vaccines/iis/iisstandards/vaccines.asp?rpt=cvx), [index ATC de l'OMS](https://atcddd.fhi.no/atc_ddd_index/), [NLM Clinical Tables pour LOINC](https://clinicaltables.nlm.nih.gov/))

| Famille de vaccin (code local) | CVX | ATC |
|---|---|---|
| `bcg` | 19 — BCG | J07AN01 |
| `vpo` (polio oral) | 178 — OPV bivalent | J07BF04 |
| `vpi` (polio injectable) | 10 — IPV | J07BF03 |
| `hepb` | 08 — Hep B, pediatric | J07BC01 |
| `penta` | 198 — DTP-hepB-Hib Pentavalent Non-US | J07CA11 |
| `pcv` | 152 — Pneumococcal Conjugate, unspecified | J07AL02 |
| `rota` | 122 — rotavirus, unspecified | J07BH01 |
| `rr` (rougeole-rubéole) | 04 — M/R | J07BD53 |
| `vaa` (fièvre jaune) | 184 — Yellow fever, unspecified | J07BL01 |
| `mena` (méningite A) | — (aucun code CVX pour MenAfriVac) | J07AH10 |
| `td` (tétanos-diphtérie) | 139 — Td(adult) unspecified | J07AM51 |

Quand le produit exact n'est pas connu, on a pris le code CVX « formulation non précisée ». Pour le VPO, on a retenu la forme bivalente, seule utilisée en routine depuis le retrait mondial du VPO trivalent en 2016.

**Codes locaux** : quand aucun code standard ne convient (signes de danger, méthodes de PF, numéro de CPN, types de zone), la plateforme publie ses propres codes sous `https://lahiyarouwadayaro.com/fhir/CodeSystem/…`. Ces adresses servent d'identifiants : elles n'ont pas besoin d'afficher une page.

**Fichiers**

| Fichier | Rôle |
|---|---|
| `backend/src/services/fhir/terminology.ts` | Systèmes de codage et table des codes vérifiés |
| `backend/src/services/fhir/resources.ts` | Conversion document → ressource FHIR (fonctions pures) |
| `backend/src/services/fhir.service.ts` | Contrôle d'accès, lecture en base, `CapabilityStatement` |
| `backend/src/controllers/fhir.controller.ts` | Réponses `application/fhir+json` et `OperationOutcome` |
| `backend/src/routes/fhir.routes.ts` | Routes, rôles, audit des lectures par les agents |
| `backend/src/validators/fhir.validator.ts` | Contrôle du type demandé et du paramètre `patient` |
| `backend/tests/fhir.test.ts` | 11 tests : contenu, codes, accès, erreurs |

**Essayer en local**

```bash
cd backend && npm run dev:memory          # API de démo sur :3000, sans MongoDB à installer
curl http://localhost:3000/api/fhir/metadata
# Avec le token d'une bénéficiaire (POST /api/auth/login) :
curl -H "Authorization: Bearer <token>" "http://localhost:3000/api/fhir/Patient/<id>/\$everything"
```

**Limites connues de l'étape 1**
- Lecture seule : aucune donnée n'est reçue au format FHIR.
- Les ressources n'ont pas encore été passées au validateur officiel HL7 ([étape 3](#étape-3--valider-les-ressources-avec-le-validateur-officiel-hl7)). Elles suivent la spécification R4, mais aucun profil national ni guide d'implémentation n'est déclaré.
- Pas de pagination : un dossier tient dans une seule réponse (quelques dizaines de ressources).
- Les recherches ne prennent en charge que `patient` (pas de `date`, `code`, `_lastUpdated`…).
- Un vaccin ajouté par l'admin avec une famille de code inconnue n'a que son code local. Ajoutez sa famille dans `VACCINE_CODES` après vérification à la source.

---

## 3. Ce qui reste à faire, et comment procéder

### Étape 3 — Valider les ressources avec le validateur officiel HL7

**Pourquoi** : c'est la preuve qu'un autre système FHIR pourra lire nos ressources.

**Comment**
1. Installer Java 17 ou plus, puis télécharger `validator_cli.jar` depuis le dépôt GitHub `hapifhir/org.hl7.fhir.core` (page *Releases*).
2. Exporter un dossier de démonstration avec `npm run dev:memory` et un compte de démo (aucune donnée réelle) :
   `curl -H "Authorization: Bearer <token>" "http://localhost:3000/api/fhir/Patient/<id>/\$everything" > dossier.json`
3. Lancer `java -jar validator_cli.jar dossier.json -version 4.0.1`.
4. Corriger dans `services/fhir/resources.ts` toute erreur signalée ; les avertissements sur les codes locaux sont attendus.
5. Ajouter un test qui fige un exemple validé, puis cocher l'étape ici.

### Étape 4 — Remonter les indicateurs vers DHIS2 (ADX)

**Pourquoi** : c'est la première attente du Ministère. Les indicateurs (CPN1, CPN1 précoce, CPN4+, Penta3, RR1, Td2+, PF, alertes) sont déjà calculés par `services/indicateurs.service.ts`.

**Ce qu'il faut obtenir du Ministère (DSRSE / service du système d'information sanitaire)**, car rien ne peut se faire sans :
- l'adresse de l'instance DHIS2 nationale et un **compte technique** dédié à la plateforme ;
- le **data set** concerné et l'identifiant (UID) de chaque **data element** correspondant à nos indicateurs ;
- le **code d'unité d'organisation** (orgUnit) de chaque zone ou structure du pilote ;
- la période attendue (mensuelle, `AAAAMM`) et les règles de validation.

**Comment**
1. Ajouter un champ `codeDhis2` au modèle `Zone`, éditable dans l'admin web (page Zones).
2. Créer une table de correspondance indicateur → data element (fichier de configuration, sans secret).
3. Écrire `services/dhis2.service.ts`, qui produit le format **ADX** (profil IHE, XML) et/ou le JSON `dataValueSets` de DHIS2, par mois et par orgUnit, à partir de `indicateurs.service`.
4. Ajouter d'abord un **export manuel** dans l'admin (`GET /admin/exports/dhis2.adx`, audité, `Cache-Control: no-store`), puis seulement un **envoi automatique** mensuel par une tâche PM2, comme `lahiyarouwa-notifications`.
5. Mettre les identifiants DHIS2 dans le `.env` du VPS (`DHIS2_URL`, `DHIS2_USER`, `DHIS2_PASSWORD`), jamais dans le dépôt.
6. Tester sur une **instance DHIS2 de test** du Ministère avant la production.

> Seuls des **agrégats** partent vers DHIS2, jamais de données individuelles.

### Étape 5 — Relier les zones aux référentiels officiels (IHE mCSD)

**Pourquoi** : les zones (région › département › commune › quartier) sont exposées en `Location` FHIR, mais elles ne sont reliées à aucune liste officielle. Les centres de santé (CSI, cases de santé, hôpitaux) n'existent pas encore dans la plateforme.

**Comment**
1. Obtenir la liste officielle des structures de santé (souvent les orgUnits du DHIS2 national) et ses codes.
2. Ajouter à `Zone` un identifiant officiel (`identifier` en FHIR), et un type `structure` pour les centres de santé.
3. Permettre à une alerte, une CPN ou un vaccin de pointer vers une structure plutôt qu'un texte libre (`lieu`).
4. Exposer `Organization` et `Location` selon le profil IHE **mCSD**.

### Étape 6 — Aligner les données sur les kits SMART de l'OMS

**Pourquoi** : l'OMS publie pour les CPN, la vaccination et la planification familiale des **kits d'adaptation numérique** (DAK) et des guides FHIR (« SMART Guidelines ») : dictionnaire de données, logique de décision, indicateurs.

**Comment**
1. Télécharger les dictionnaires de données des kits CPN, vaccination et PF sur le site de l'OMS (*SMART guidelines*).
2. Faire un tableau « donnée de la plateforme → élément du kit » ; noter ce qui manque.
3. Ajouter les codes du kit aux ressources FHIR, en plus des codes actuels.
4. Les écarts de **contenu médical** (par exemple 8 contacts prénatals recommandés par l'OMS contre 7 dans la plateforme, ou 1 seule consultation post-natale) sont une **décision de la DSRSE** : ne rien changer au calendrier sans sa validation écrite.

### Étape 7 — Identifiant de la patiente

**Aujourd'hui** : une femme est identifiée par son numéro de téléphone (`+227…`). C'est pratique, mais ce n'est pas un identifiant de santé : un numéro change ou se partage.

**Comment procéder** : se renseigner auprès du Ministère sur l'existence d'un identifiant national de santé ou d'un registre des patients (IHE **PIXm/PDQm**). S'il existe, l'ajouter en `Patient.identifier` avec son système officiel. Sinon, garder le téléphone et l'identifiant interne.

### Étape 8 — Sécurité (OWASP ASVS et pratiques ISO 27001)

**Déjà en place** :
- HTTPS ;
- mots de passe hachés (bcrypt) ;
- double authentification par e-mail pour les administrateurs et les agents ;
- révocation des sessions (`tokenVersion`) ;
- limitation des tentatives de connexion ;
- protection contre l'affectation de champs non prévus (seuls les champs validés passent) ;
- CSP stricte sans ressource tierce ;
- journal d'audit ;
- sauvegardes quotidiennes ;
- accès à MongoDB Atlas limité à l'IP du VPS.

**Comment procéder**
1. Dérouler la liste de contrôle **OWASP ASVS niveau 2** et noter chaque point (conforme, non conforme, sans objet) dans un fichier `docs/securite-asvs.md`.
2. Faire réaliser un **test d'intrusion** par un tiers indépendant, avec un accord écrit, sur un environnement de test.
3. Ajouter une copie des sauvegardes **hors du VPS** (aujourd'hui, elles restent sur le serveur), chiffrée.
4. Rédiger une procédure de gestion des incidents (qui prévenir, en combien de temps).
5. ISO 27001 est une **certification d'organisation** : elle concerne l'ONG, pas seulement le code. On peut appliquer ses pratiques sans viser la certification.

### Étape 9 — Protection des données (HAPDP)

**Déjà en place** :
- consentement enregistré (`User.consentements`) ;
- partage avec l'agent seulement si la femme y consent ;
- suppression complète du compte (`deleteUserAndData`) ;
- questions à l'assistant non reliées au compte ;
- politique de confidentialité publiée.

**Comment procéder** (avec l'ONG et, si possible, un juriste)
1. Vérifier auprès de la **HAPDP** les formalités qui s'appliquent à un traitement de données de santé (déclaration ou autorisation) et les accomplir.
2. Tenir un **registre des traitements**.
3. Rédiger une **analyse d'impact** (finalités, données, durées de conservation, risques, mesures).
4. Vérifier le cadre du **transfert hors du Niger** : la base MongoDB Atlas est hébergée à l'étranger.
5. Toute nouvelle donnée collectée doit être ajoutée à `website/confidentialite.html` dans la même modification (règle déjà dans CLAUDE.md).

### Étape 10 — Accessibilité (WCAG 2.1 AA)

**Déjà en place** :
- lecture à voix haute ;
- voix enregistrées en haoussa et en zarma ;
- thème sombre.

**Comment procéder** : auditer l'admin web et le site avec un outil automatique et au clavier, en vérifiant les contrastes, les libellés de formulaires et la navigation. Dans l'application, vérifier les tailles de texte et les libellés de lecteur d'écran (`Semantics`). Corriger les écarts par ordre de gravité.

### Étape 11 — FHIR en écriture

**Plus tard, et seulement si un partenaire le demande** : recevoir des `Immunization` ou `Encounter` envoyés par un centre de santé, plutôt que les faire saisir par la femme. Cela suppose de :
- authentifier le système partenaire (OAuth2 client credentials, ou SMART on FHIR backend services) ;
- valider chaque ressource reçue ;
- rattacher chaque ressource à la bonne patiente, ce qui suppose l'identifiant de l'[étape 7](#étape-7--identifiant-de-la-patiente).

---

## 4. Règles pour les développeurs

- **Nouvelle donnée de santé** = sa conversion dans `services/fhir/resources.ts`, son ajout au dossier dans `fhir.service.ts`, un test dans `tests/fhir.test.ts` et une ligne dans le tableau « Correspondance des données » ci-dessus.
- **Jamais de code inventé** : un code LOINC, CVX, ATC, SNOMED ou CIM se vérifie à sa source officielle et se note dans ce fichier avec la date de vérification.
- **Mêmes règles d'accès partout** : la façade FHIR ne doit jamais montrer à un agent ou à un administrateur plus que ce que montrent les routes `/relais/*` et `/admin/*`.
- **Aucun secret** dans ce fichier ni dans le dépôt : identifiants DHIS2, clés, mots de passe vont dans le `.env` du VPS.
- Le **déploiement** de chaque étape suit la procédure habituelle (`backend/deploy/deploy.sh`), après accord.

## 5. Tests en local sur ce PC

Pour lancer les tests, utilisez la version de MongoDB déjà présente sur le PC. La bibliothèque de test veut sinon télécharger une version plus récente (724 Mo) :

```bash
cd backend
MONGOMS_VERSION=7.0.24 npx jest --runInBand --testTimeout=60000
```

État au 23/12/2026 : **198 tests réussis sur 198** (19 fichiers), dont les 11 tests FHIR.
