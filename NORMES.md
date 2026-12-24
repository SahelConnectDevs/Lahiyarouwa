# Normes d'interopérabilité et de sécurité — Lahiyar Ouwa Da Yaro

Ce fichier suit l'alignement de la plateforme sur les normes des systèmes d'information de santé : **HL7 FHIR**, terminologies (**LOINC**, **CVX**, **ATC**), **OMS SMART Guidelines**, **DHIS2 / ADX**, **OpenHIE / IHE**, sécurité (**OWASP ASVS**, ISO 27001) et protection des données (loi nigérienne, **HAPDP**).

Pour chaque norme, il indique **ce qui est fait**, **ce qui reste à faire** et **comment procéder**. Mettez-le à jour dans le même commit que tout changement qui touche à ces normes.

> Dernière mise à jour : 23 décembre 2026 — étapes 1 et 3 **déployées** sur https://api.lahiyarouwadayaro.com/api/fhir (validateur officiel HL7 : 0 erreur) ; étape 3 bis (codes locaux publiés, narratif) **déployée** ; étape 4 **préparée** (code DHIS2 des zones, table de correspondance vide, export ADX manuel), en attente des codes du Ministère ; étape 5 **en partie faite** (annuaire IHE mCSD 4.0.0 : zones et structures de santé en `Location` + `Organization`, recherches ITI-90, validateur HL7 : 0 erreur), en attente de la liste officielle des structures ; étape 6 **en partie faite** (codes OMS IMMZ.Z sur les vaccins ; kits CPN et PF encore en brouillon) ; étape 7 **préparée** (identifiant de la plateforme sur chaque `Patient`) ; reste à **téléverser** `website/.htaccess` sur Hostinger pour la redirection des adresses canoniques.

---

## 1. Tableau de bord

| # | Norme | État | Où |
|---|---|---|---|
| 1 | **HL7 FHIR R4** — lecture du dossier | ✅ Fait (lecture seule) | `backend/src/services/fhir*`, `/api/fhir` |
| 2 | **Terminologies** LOINC, CVX, ATC | ✅ Fait pour les données exposées | `backend/src/services/fhir/terminology.ts` |
| 3 | Validation officielle des ressources FHIR | ✅ Fait : 0 erreur | [Étape 3](#étape-3--valider-les-ressources-avec-le-validateur-officiel-hl7) |
| 3 bis | Codes locaux publiés et narratif des ressources | ✅ Fait (redirection du site à téléverser) | [Étape 3 bis](#étape-3-bis--publier-les-codes-locaux-et-le-narratif) |
| 4 | **DHIS2 / ADX** — remontée des indicateurs | 🟡 Préparé : export ADX prêt, codes du Ministère à saisir | [Étape 4](#étape-4--remonter-les-indicateurs-vers-dhis2-adx) |
| 5 | **IHE mCSD** — zones et structures de santé officielles | 🟡 Annuaire mCSD fait ; liste officielle des structures à importer | [Étape 5](#étape-5--relier-les-zones-aux-référentiels-officiels-ihe-mcsd) |
| 6 | **OMS SMART Guidelines** (kits CPN, vaccination, PF) | 🟡 Codes vaccination OMS émis ; CPN/PF en attente de guides publiés | [Étape 6](#étape-6--aligner-les-données-sur-les-kits-smart-de-loms) |
| 7 | **Identité** (registre des patients, IHE PIXm/PDQm) | 🟡 Identifiant de la plateforme publié ; identifiant national en attente du Ministère | [Étape 7](#étape-7--identifiant-de-la-patiente) |
| 8 | **OWASP ASVS** niveau 2 | 🟡 Vérification ASVS L2 faite et premiers écarts corrigés ; copie chiffrée hors VPS prête (fournisseur à choisir) ; test d'intrusion à faire | [Étape 8](#étape-8--sécurité-owasp-asvs-et-pratiques-iso-27001) |
| 9 | **Loi n° 2017-28** modifiée (HAPDP) | 🟡 Registre, analyse d'impact et consentement enregistré faits ; formalités HAPDP à faire | [Étape 9](#étape-9--protection-des-données-hapdp) |
| 10 | **WCAG 2.1 AA** (accessibilité) | 🟡 Audit automatique fait et écarts corrigés ; test avec des utilisatrices à faire | [Étape 10](#étape-10--accessibilité-wcag-21-aa) |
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
| `GET /api/fhir/{Location\|Organization}`, `POST …/_search`, `GET …/:id` | tout compte connecté | Annuaire des zones et structures de santé (IHE mCSD, étape 5) |
| `GET /api/fhir/CodeSystem` et `/CodeSystem/:id` | public | Codes locaux de la plateforme (étape 3 bis) |

`?patient=` accepte `abc…` comme `Patient/abc…`. Les erreurs sont des `OperationOutcome` (codes `login`, `forbidden`, `not-found`, `invalid`, `throttled`, `exception`).

**Règles d'accès** : ce sont exactement celles du reste de l'API, appliquées dans `services/fhir.service.ts`.
- Une femme ne lit que son dossier et celui de ses enfants.
- Un agent (relais) ne lit que les bénéficiaires **rattachées à lui** et **qui ont consenti au partage** (`partageRelais`). Chacune de ses lectures est inscrite au journal d'audit (`fhir.lecture`, `fhir.dossier`, `fhir.recherche`).
- Un administrateur **ne lit jamais** le suivi de santé (403). Il ne lit que les zones.
- Un dossier inaccessible répond 404, pas 403, pour ne pas révéler qu'il existe.

**Correspondance des données**

| Donnée de la plateforme | Ressource FHIR | Codes |
|---|---|---|
| Bénéficiaire (`User`, rôle `user`) | `Patient` (gender `female`) | identifiant de la plateforme en `identifier` (étape 7), téléphone en `telecom`, secteur en `address.text` |
| Agent rattaché | `Practitioner` + `Patient.generalPractitioner` | nom et téléphone, jamais l'e-mail |
| Enfant (`Child`) | `Patient` | `gender` male / female / unknown |
| Lien mère-enfant | `RelatedPerson` | `v3-RoleCode` **MTH** |
| Grossesse (`Pregnancy`) | `EpisodeOfCare` | code local `episode#grossesse` |
| Date des dernières règles | `Observation` | LOINC **8665-2** |
| Terme prévu (DDR + 280 j) | `Observation` | LOINC **11779-6** |
| Âge gestationnel (grossesse en cours) | `Observation` (UCUM `wk`) | LOINC **49051-6** |
| Date d'accouchement | `Observation` | LOINC **93857-1** |
| CPN effectuée | `Encounter` (classe `AMB`) | code local `consultation#cpn-N` |
| Dose de vaccin (`VaccinationRecord`) | `Immunization` | CVX + ATC + type OMS IMMZ.Z (étape 6) + code local ; `primarySource: false`, `reportOrigin: recall` (saisi par la mère, d'après son carnet ou son souvenir) |
| Poids de naissance | `Observation` (UCUM `g`) | LOINC **8339-4** |
| Méthode de PF (`ContraceptionRecord`) | `Observation` (catégorie `social-history`) | LOINC **8659-5** ; valeur = code local `methode-pf` |
| Signe de danger (`Alert`) | `Observation` (catégorie `survey`) | code local `signe-danger` |
| Zone (`Zone`) | `Location` + `Organization` de même id, profils IHE mCSD (juridiction ou établissement), `partOf`, `identifier` = code DHIS2 | type mCSD `jurisdiction` / `facility` ; code local `type-zone` |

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

**Codes locaux** : quand aucun code standard ne convient (signes de danger, méthodes de PF, numéro de CPN, types de zone), la plateforme utilise ses propres codes, identifiés par `https://lahiyarouwadayaro.com/fhir/CodeSystem/…`. Depuis l'étape 3 bis, leurs définitions sont publiées par l'API, et le site vitrine redirige ces adresses vers elles.

**Fichiers**

| Fichier | Rôle |
|---|---|
| `backend/src/services/fhir/terminology.ts` | Systèmes de codage et table des codes vérifiés |
| `backend/src/services/fhir/resources.ts` | Conversion document → ressource FHIR (fonctions pures) |
| `backend/src/services/fhir.service.ts` | Contrôle d'accès, lecture en base, `CapabilityStatement` |
| `backend/src/controllers/fhir.controller.ts` | Réponses `application/fhir+json` et `OperationOutcome` |
| `backend/src/routes/fhir.routes.ts` | Routes, rôles, audit des lectures par les agents |
| `backend/src/validators/fhir.validator.ts` | Contrôle du type demandé et du paramètre `patient` |
| `backend/src/services/fhir/codeSystems.ts` | Publication des CodeSystems locaux (étape 3 bis) |
| `backend/src/services/fhir/narrative.ts` | Narratif lisible et échappé de chaque ressource (étape 3 bis) |
| `backend/tests/fhir.test.ts` | 13 tests : contenu, codes, accès, erreurs, CodeSystems, narratif |

**Essayer en local**

```bash
cd backend && npm run dev:memory          # API de démo sur :3000, sans MongoDB à installer
curl http://localhost:3000/api/fhir/metadata
# Avec le token d'une bénéficiaire (POST /api/auth/login) :
curl -H "Authorization: Bearer <token>" "http://localhost:3000/api/fhir/Patient/<id>/\$everything"
```

**Limites connues de l'étape 1**
- Lecture seule : aucune donnée n'est reçue au format FHIR.
- Les ressources passent le validateur officiel HL7 sans erreur ([étape 3](#étape-3--valider-les-ressources-avec-le-validateur-officiel-hl7)), mais aucun profil national ni guide d'implémentation n'est déclaré.
- Pas de pagination : un dossier tient dans une seule réponse (quelques dizaines de ressources).
- Les recherches ne prennent en charge que `patient` (pas de `date`, `code`, `_lastUpdated`…).
- Un vaccin ajouté par l'admin avec une famille de code inconnue n'a que son code local. Ajoutez sa famille dans `VACCINE_CODES` après vérification à la source.

---

## 3. Ce qui reste à faire, et comment procéder

### Étape 3 — Valider les ressources avec le validateur officiel HL7

> ✅ **Fait le 23/12/2026** — validateur HL7 `validator_cli` (org.hl7.fhir.validation 7.0.10), FHIR 4.0.1, serveur de terminologie public de HL7.

**Ce qui a été validé** : un dossier fictif complet produit par l'API de démo, sans aucune donnée réelle. Il comprend la femme, l'enfant, le lien mère-enfant, la grossesse, la CPN, 5 vaccins dont la dose de naissance et MenA, la méthode de PF et un signe de danger, soit 16 ressources. S'y ajoutent la fiche de l'enfant, les zones et la déclaration de capacités.

**Résultat** : **0 erreur** sur les 4 fichiers.

**Ce que la validation a corrigé**

| Problème signalé | Correction |
|---|---|
| ❌ Code `recipient` inconnu pour l'origine d'une vaccination | Remplacé par `recall` (« Parent/Guardian/Patient Recall »). Le CodeSystem `immunization-origin` n'admet que `provider`, `record`, `recall` et `school` |
| ❌ Tableau `interaction` vide dans la déclaration de capacités | Propriété omise quand il n'y a aucune interaction |
| ⚠️ Observations sans auteur ni date de constat | `performer` = la femme (ou la mère, comme personne liée, pour le poids de naissance) ; `effectiveDateTime` = date de saisie |
| ⚠️ Bundle sans lien `self` | Lien `self` ajouté, avec l'URL de la requête |
| ⚠️ `<JWT>` pris pour une balise HTML | Texte reformulé |

Chaque correction est figée par un test dans `backend/tests/fhir.test.ts`.

**Avertissements restants, attendus** (traités à l'[étape 3 bis](#étape-3-bis--publier-les-codes-locaux-et-le-narratif)) :
- *dom-6* : les ressources n'ont pas de narratif HTML (bonne pratique, pas une obligation) ;
- les CodeSystems locaux (`vaccin`, `methode-pf`, `signe-danger`, `consultation`, `episode`, `type-zone`) ne sont pas publiés, donc leurs codes ne peuvent pas être vérifiés ;
- `Location.type` : les types de zone (région, commune…) ne figurent pas dans la liste de valeurs HL7 des lieux de soins, ce que FHIR admet quand aucun code ne convient.

**Libellés LOINC et langue** : il faut lancer le validateur avec `-language en`. Sans cette option, il prend la langue du PC (le français) et exige les libellés LOINC français (par exemple « Date des dernières règles » pour 8665-2). La plateforme envoie les libellés anglais officiels, qui sont ceux de la langue par défaut de LOINC. Si un partenaire demande les libellés français, il faudra les ajouter en traduction (`display` + extension de traduction), sans retirer les libellés anglais.

**Refaire la validation** (après toute modification de `services/fhir/`)
1. Java 17 ou plus. Télécharger `validator_cli.jar` (environ 200 Mo) depuis les *Releases* du dépôt GitHub `hapifhir/org.hl7.fhir.core`, en dehors du dépôt du projet.
2. `cd backend && MONGOMS_VERSION=7.0.24 npm run dev:memory` (base en mémoire, jamais la production).
3. Inscrire une bénéficiaire fictive (`POST /api/auth/register`), lui saisir une grossesse, une CPN, un enfant, des vaccins, une méthode de PF et une alerte, puis exporter :
   `curl -H "Authorization: Bearer <token>" "http://localhost:3000/api/fhir/Patient/<id>/\$everything" > dossier.json`
   (faire de même pour `/api/fhir/Location` et `/api/fhir/metadata`).
4. `java -jar validator_cli.jar dossier.json locations.json metadata.json -version 4.0.1 -language en`
5. Exiger **0 erreur** ; noter ici tout nouvel avertissement.

### Étape 3 bis — Publier les codes locaux et le narratif

> ✅ **Fait et déployé le 23/12/2026.** Reste à téléverser `website/.htaccess` sur Hostinger : tant que ce n'est pas fait, `https://lahiyarouwadayaro.com/fhir/CodeSystem/…` répond 404.

**Ce qui a été fait**
1. **Codes locaux publiés** : `GET /api/fhir/CodeSystem` et `/CodeSystem/{vaccin|methode-pf|signe-danger|consultation|episode|type-zone}` (public, sans donnée personnelle). Les vaccins, méthodes de PF et étapes CPN sont lus dans les catalogues que l'admin modifie, donc toujours à jour.
2. **Adresse canonique conservée** : `url` reste `https://lahiyarouwadayaro.com/fhir/CodeSystem/<nom>`, pour ne pas changer le système des codes déjà émis. Le site vitrine redirige cette adresse vers l'API : règle dans `website/.htaccess` (Hostinger) et `website/deploy/nginx.conf` (redirection 302, qui reste modifiable plus tard).
3. **Narratif** : chaque ressource porte un `text` généré (résumé en français, une ligne), avec toutes les valeurs échappées. Un nom saisi comme `<b>…</b>` est affiché tel quel, jamais interprété (testé).
4. **Ordre des codages des vaccins** : CVX, puis ATC, puis le code local. Le validateur ne vérifiait pas le code local quand il était placé avant un code CVX ; beaucoup de systèmes ne lisent de toute façon que le premier codage.

**Résultat du validateur** (dossier complet, enfant, zones, déclaration de capacités et les 6 CodeSystems, avec `-ig` pointant sur ces CodeSystems) : **0 erreur**. Il reste 4 avertissements, un par zone : les types de zone (région, commune…) ne figurent pas dans la liste HL7 des lieux de soins, ce que FHIR admet quand aucun code ne convient. Ils seront levés à l'[étape 5](#étape-5--relier-les-zones-aux-référentiels-officiels-ihe-mcsd).

**Pour valider les codes locaux** : télécharger les CodeSystems (`GET /api/fhir/CodeSystem`), enregistrer chaque ressource dans un dossier `cs/`, puis ajouter `-ig cs` à la commande de l'étape 3.

### Étape 4 — Remonter les indicateurs vers DHIS2 (ADX)

**Pourquoi** : c'est la première attente du Ministère. Les indicateurs (CPN1, CPN1 précoce, CPN4+, Penta3, RR1, Td2+, PF, alertes) sont déjà calculés par `services/indicateurs.service.ts`.

**Ce qu'il faut obtenir du Ministère (DSRSE / service du système d'information sanitaire)**, car rien ne peut se faire sans :
- l'adresse de l'instance DHIS2 nationale et un **compte technique** dédié à la plateforme ;
- le **data set** concerné et l'identifiant (UID) de chaque **data element** correspondant à nos indicateurs ;
- le **code d'unité d'organisation** (orgUnit) de chaque zone ou structure du pilote ;
- la période attendue (mensuelle, `AAAAMM`) et les règles de validation.

> 🟡 **Préparé le 23/12/2026** (tout ce qui ne dépend pas du Ministère). L'export reste désactivé tant que les codes ne sont pas saisis.

**Ce qui a été fait**
1. **Code DHIS2 des zones** : champ `codeDhis2` du modèle `Zone` (UID ou code d'unité d'organisation, unique, facultatif), éditable dans l'admin web (page Zones, colonne et champ « Code DHIS2 »).
2. **Table de correspondance** : `backend/src/config/dhis2.ts`. Elle liste 16 indicateurs (des **nombres**, jamais des taux : DHIS2 calcule les taux lui-même), chacun avec sa définition côté plateforme et un `dataElement` à `null`. Le `dataSet` est à `null` aussi. Ce ne sont pas des secrets.
3. **Export ADX manuel** : `GET /api/admin/exports/dhis2.adx?mois=AAAA-MM` (admin, audité `export.dhis2`, `Cache-Control: no-store`), produit par `services/dhis2.service.ts` au format **IHE ADX** (`urn:ihe:qrph:adx:2015`, période `AAAA-MM-01/P1M`). Dans l'admin : page Indicateurs, bloc « Export DHIS2 (format ADX) », avec l'état de la configuration (`GET /api/admin/dhis2/configuration`). Tant qu'il manque le data set, un data element ou un code de zone, l'export répond 503 avec la liste de ce qui manque.
4. **Pas de double compte** : chaque bénéficiaire est comptée une seule fois, dans la zone codée **la plus précise** qui la contient. Une zone codée reçoit ses bénéficiaires et celles de ses sous-zones sans code, mais pas celles d'une sous-zone qui a son propre code. DHIS2 refait lui-même les totaux vers le haut. Les bénéficiaires hors de toute zone codée ne sont pas exportées.
5. Tests : `backend/tests/dhis2.test.ts` (code de zone, configuration incomplète, document ADX sans double compte ni donnée nominative, validation du mois, accès admin, bornes du mois à l'heure du Niger).

**Ce qui reste, une fois les codes reçus**
1. Remplir `backend/src/config/dhis2.ts` : `dataSet`, `idScheme` (`UID` ou `CODE`) et le `dataElement` de chaque indicateur. **Ne relier un indicateur que si sa définition est la même que celle du data element**, avec l'accord écrit du Ministère : par exemple, un data element « CPN1 » du registre des centres de santé compte des consultations faites au centre, alors que la plateforme compte les CPN que les femmes ont saisies. Laisser `null` ce qui ne correspond pas.
2. Saisir le code DHIS2 de chaque zone du pilote (page Zones), puis déployer.
3. Télécharger un fichier ADX et l'importer à la main sur l'**instance DHIS2 de test** du Ministère (*Import/Export › Data import*, format ADX, avec *ID scheme* = CODE si les codes ne sont pas des UID), en *dry run* d'abord. Corriger jusqu'à 0 conflit.
4. Seulement ensuite, l'**envoi automatique** mensuel : tâche PM2 comme `lahiyarouwa-notifications`, qui poste le fichier sur `POST {DHIS2_URL}/api/dataValueSets` (Content-Type `application/adx+xml`), avec un compte technique aux droits limités à ce data set. Mettre `DHIS2_URL`, `DHIS2_USER`, `DHIS2_PASSWORD` dans le `.env` du VPS, jamais dans le dépôt. Journaliser chaque envoi et son résumé d'import.

**Précautions**
- Seuls des **agrégats** partent vers DHIS2, jamais de données individuelles.
- **Petits effectifs** : dans un quartier ou une case de santé, un chiffre de 1 peut désigner une femme reconnaissable (par exemple « 1 signe de danger »). Préférer des codes au niveau de l'aire de santé ou de la commune, et demander au Ministère sa règle sur les petits effectifs.

### Étape 5 — Relier les zones aux référentiels officiels (IHE mCSD)

> 🟡 **En partie fait le 24/12/2026** : l'annuaire suit IHE mCSD. Reste la liste officielle des structures et le lien des soins vers une structure.

**Référence** : IHE ITI mCSD **4.0.0** (FHIR 4.0.1), https://profiles.ihe.net/ITI/mCSD/, lue le 24/12/2026. Rôle tenu par la plateforme : *Directory*, en lecture seule.

**Ce qui a été fait**
1. **Structures de santé** : nouveau type de zone `structure` (CSI, case de santé, hôpital…), saisi dans l'admin (page Zones) sous sa commune ou son quartier. Une structure n'a pas de sous-zone et aucun compte ne peut y être rattaché : ce n'est pas un lieu de résidence. Les listes de zones des comptes, des indicateurs et des messages ne la proposent pas.
2. **Annuaire mCSD** : chaque zone est publiée en `Location` **et** en `Organization`, avec le même identifiant.
   - Région, département, commune et quartier suivent les profils `IHE.mCSD.JurisdictionLocation` et `IHE.mCSD.JurisdictionOrganization`.
   - Une structure suit `IHE.mCSD.FacilityLocation` et `IHE.mCSD.FacilityOrganization`.
   - Chaque ressource porte le profil dans `meta.profile` et le type mCSD (`jurisdiction` ou `facility`, système `https://profiles.ihe.net/ITI/mCSD/CodeSystem/IHE.mCSD.Organization.Location.Types`), suivi du type de zone local.
   - `Location.managingOrganization` pointe vers l'`Organization` de même id ; `partOf` pointe vers la zone parente.
   - L'état effectif est repris : une zone sous une zone désactivée est `inactive`.
3. **Code DHIS2** : il est publié en `identifier`, avec le système `https://lahiyarouwadayaro.com/fhir/sid/dhis2-orgunit`. Ce système est provisoire : le remplacer si le Ministère publie le sien.
4. **Recherches ITI-90** (`services/fhir/directory.ts`) :
   - `_id`, `_lastUpdated` (préfixes eq, ne, gt, lt, ge, le, sa, eb), `identifier`, `name` (début du nom, sans casse ni accents ; `:contains`, `:exact`), `type`, `partof` ;
   - pour `Location`, en plus : `status`, `organization` et `_include=Location:organization` ;
   - pour `Organization`, en plus : `active` et `_revinclude=Location:organization` ;
   - en GET et en `POST /_search` (formulaire). Les paramètres inconnus sont ignorés, comme le prévoit FHIR ; un paramètre mal formé répond 400 (`OperationOutcome`).
   - Les profils et paramètres sont déclarés dans `/metadata`.
5. **Validation** : validateur HL7 avec `-ig ihe.iti.mcsd#4.0.0` → **0 erreur** sur les Location, les Organization (avec `_revinclude`) et `/metadata`. Restent des avertissements sur `Location.type` : FHIR rattache ce champ à une liste HL7 des lieux de soins, extensible, où ni les types mCSD ni les types de zone ne figurent. C'est admis, et mCSD prévoit ces types.
6. Tests : `backend/tests/mcsd.test.ts`.

**Ce qui reste**
1. Obtenir du Ministère la **liste officielle des structures de santé** (souvent les orgUnits du DHIS2 national) avec leurs codes, et la saisir (page Zones) ou l'importer. Un import en masse demandera un petit script.
2. Permettre à une vaccination, une CPN ou une alerte de pointer vers une structure plutôt qu'un texte libre (`VaccinationRecord.lieu`, seul champ concerné aujourd'hui). Cela touche l'application mobile : à faire quand la liste officielle existe, pour ne pas faire saisir des structures provisoires.
3. Non pris en charge, faute de données : `near` (option *Distance* : il faudrait les coordonnées GPS des structures), les limites géographiques des zones (extension `location-boundary-geojson`), `HealthcareService`, `PractitionerRole`, `OrganizationAffiliation`, `Endpoint`, et la pagination (`_count` est ignoré ; l'annuaire tient en une réponse).

### Étape 6 — Aligner les données sur les kits SMART de l'OMS

> 🟡 **En partie fait le 24/12/2026** : les codes du kit vaccination (publié) sont ajoutés aux ressources ; la correspondance avec les kits CPN et PF est faite ici, sans émettre leurs codes, car ces deux guides ne sont que des brouillons.

**Où en sont les kits de l'OMS** (vérifié le 24/12/2026 sur https://smart.who.int et les guides eux-mêmes)

| Kit | Guide FHIR | État | Ce que fait la plateforme |
|---|---|---|---|
| Vaccination (IMMZ) | `smart.who.int.immunizations#1.0.0`, http://smart.who.int/immunizations | **1.0.0 publiée** (le guide garde un avertissement « démonstration ») | ✅ codes IMMZ.Z ajoutés aux `Immunization` |
| CPN (ANC) | `smart.who.int.anc#0.3.0`, https://build.fhir.org/ig/WorldHealthOrganization/smart-anc/ | brouillon (*CI build*), pas de version publiée | correspondance ci-dessous, codes **non émis** |
| Planification familiale (FP) | `who.fhir.fp-cds#0.2.0`, https://build.fhir.org/ig/WorldHealthOrganization/smart-fp/ | brouillon (*CI build*) ; DAK de juin 2021 (ISBN 978 92 4 002974 3) | pas de liste de codes des méthodes dans le guide : rien à émettre |
| Soins post-natals (PNC) | aucun guide FHIR (DAK de juillet 2025 seulement) | — | rien à faire pour l'instant |

**Pourquoi ne pas émettre les codes CPN et PF** : un guide en construction continue peut renuméroter ses éléments (`ANC.B5.DE50`…) d'une version à l'autre. Des codes émis aujourd'hui pourraient désigner autre chose demain chez un partenaire. On les ajoutera quand une version sera publiée, après avoir revérifié chaque code.

**Ce qui a été fait : vaccination**

Chaque `Immunization.vaccineCode` porte désormais, après CVX et ATC, le **type de vaccin du kit OMS** (système `http://smart.who.int/immunizations/CodeSystem/IMMZ.Z`, codes et libellés lus dans le CodeSystem du guide 1.0.0) :

| Famille | IMMZ.Z | Libellé OMS |
|---|---|---|
| `bcg` | DE1 | BCG vaccines |
| `vpo` | DE30 | Oral polio vaccines |
| `vpi` | DE31 | Inactivated polio vaccines |
| `hepb` | DE6 | Hepatitis B-containing vaccines |
| `penta` | DE29 | Pentavalent vaccines |
| `pcv` | DE13 | Pneumococcal vaccines |
| `rota` | DE16 | Rotavirus vaccines |
| `rr` | DE32 | Measles and rubella-containing vaccines |
| `vaa` | DE23 | Yellow fever vaccines |
| `mena` | DE10 | Meningococcal vaccines (le kit n'a pas de code de vaccin propre au MenA ; il le précise par un « type de dose » à part) |
| `td` | DE34 | Tetanus and diphtheria-containing vaccines (Td) |

Ce sont des **types** de vaccins, pas des produits : le produit reste décrit par CVX et ATC. Test : `tests/fhir.test.ts` (« terminologies »).

**Validation** : dossier fictif complet validé avec `-ig smart.who.int.immunizations#1.0.0` → **0 erreur, 0 avertissement**. Le guide de l'OMS contient une table de correspondance IMMZ.Z → ATC, qui confirme nos codes ATC pour 9 familles sur 11. Il reste deux notes d'information, sans conséquence :
- **BCG** : la table de l'OMS donne L03AX03, la classe ATC des immunostimulants (usage du BCG en cancérologie). La plateforme garde J07AN01 (« tuberculosis, live attenuated »), qui est la classe des vaccins.
- **MenA** : la table de l'OMS donne le groupe J07AH (méningocoques), qui contient le code J07AH10 de la plateforme.

Pour refaire la validation, ajouter `-ig smart.who.int.immunizations#1.0.0` à la commande de l'étape 3. Le premier lancement télécharge les dépendances du guide et prend plus de dix minutes.

**Correspondance CPN (kit ANC 0.3.0, brouillon), non émise**

| Plateforme | Élément du kit ANC | Remarque |
|---|---|---|
| Date des dernières règles | ANC.B6.DE14 | |
| Date prévue d'accouchement | ANC.B6.DE22 (déduit de l'identifiant de la définition) | |
| Âge gestationnel | ANC.B6.DE17 | |
| Première CPN | ANC.B5.DE2 « First antenatal care contact » | |
| Date d'accouchement | ANC.End.12 | |
| Poids de naissance | ANC.End.23 | le kit l'exprime en **kg**, la plateforme en grammes |
| Doses de Td de la mère | ANC.B10.DE165 à DE173 (TT1 à TT5) | le kit parle encore de « tétanos toxoïde (TT) » |
| Méthode de PF choisie | ANC.B10.DE145 (méthodes DE146 à DE163) | |

Signes de danger (liste « Danger signs », ValueSet `anc-b5-de50`) :

| Signe de la plateforme | Code ANC | Libellé OMS |
|---|---|---|
| Saignement vaginal | ANC.B5.DE50 | Bleeding vaginally |
| Convulsions | ANC.B5.DE52 | Convulsing |
| Forte fièvre | ANC.B5.DE53 | Fever |
| Maux de tête sévères | ANC.B5.DE57 | Severe headache |
| Vision trouble | ANC.B5.DE62 | Visual disturbance |
| Douleur abdominale intense | ANC.B5.DE60 | Severe abdominal pain |
| Perte de liquide | — | pas dans la liste des signes de danger (le kit a un élément « Fluid loss », à vérifier) |
| Absence de mouvements du bébé | — | pas dans la liste des signes de danger |
| Autre signe | — | |

Signes du kit absents de la plateforme : accouchement imminent, travail, a l'air très malade, douleur intense, vomissements sévères, inconsciente. Les ajouter est une **décision de contenu médical** (DSRSE), pas une question technique.

**Indicateurs**

| Indicateur de la plateforme | Indicateur OMS | Remarque |
|---|---|---|
| CPN1 précoce (avant 12 semaines) | ANC.IND.01 | même définition |
| CPN4+ | ANC.IND.04 | même seuil (au moins 4 contacts) |
| — | ANC.IND.05 (au moins 8 contacts) | non calculé : le calendrier de la plateforme suit la DSRSE |
| Penta3 chez les 12–23 mois | IMMZ.IND.04 (pentavalent, 3e dose) | à vérifier sur la page de l'indicateur avant de s'y référer |
| RR1 chez les 12–23 mois | IMMZ.IND.12 (rougeole-rubéole, 1re dose) | idem |
| Td2+, enfants complètement vaccinés | — | pas d'indicateur correspondant trouvé dans les kits |

**Ce qui reste**
1. Quand le kit ANC (ou FP) sera **publié** : revérifier chaque code à la source, puis l'ajouter aux ressources après le code LOINC (comme IMMZ.Z après CVX/ATC), avec un test, et valider avec `-ig smart.who.int.anc#<version>`.
2. Vérifier les définitions des indicateurs IMMZ (pages `Measure` du guide) avant de les citer dans un rapport.
3. Les écarts de **contenu médical** restent une **décision de la DSRSE** : ne rien changer au calendrier sans sa validation écrite. Exemples : 8 contacts prénatals recommandés par l'OMS contre 7 dans la plateforme, une seule consultation post-natale, les signes de danger ci-dessus.

### Étape 7 — Identifiant de la patiente

> 🟡 **Préparé le 24/12/2026** : chaque patiente a un identifiant de la plateforme. L'identifiant national attend une décision du Ministère.

**Aujourd'hui** : une femme se connecte avec son numéro de téléphone (`+227…`). C'est pratique, mais ce n'est pas un identifiant de santé : un numéro change ou se partage.

**Ce qui a été fait**
- Chaque `Patient` (femme et enfant) porte un `identifier` stable : l'identifiant interne de la plateforme, jamais réattribué, avec le système `https://lahiyarouwadayaro.com/fhir/sid/patient`, `use: secondary` (il n'a de sens que dans la plateforme) et l'émetteur « Lahiyar Ouwa Da Yaro ».
- Un partenaire peut donc garder une référence à la patiente même si elle change de téléphone. Le téléphone reste en `telecom`, jamais en `identifier`.
- Validateur HL7 : 0 erreur, 0 avertissement. Test : `tests/fhir.test.ts`.

**Ce qu'on sait du Niger** (recherche du 24/12/2026, sources publiques) : un **Numéro d'Identité Unique (NIU)** est en discussion. Une présentation de la HAPDP (ID4Africa 2026) compare un identifiant national unique, avec un identifiant de santé **distinct** de l'identifiant fiscal, à une approche sans identifiant central. Aucune source publique trouvée ne décrit un identifiant de santé du patient déjà en service, ni un registre des patients (*client registry*).

**Ce qu'il faut demander au Ministère**
1. Existe-t-il, ou est-il prévu, un identifiant national de santé (ou le NIU) utilisable par une plateforme comme celle-ci ? Avec quel **système** (URI ou OID) et quel format ?
2. Existe-t-il un **registre des patients** national (par exemple OpenCR) exposé selon IHE **PIXm** (rapprochement d'identifiants) ou **PDQm** (recherche démographique) ?
3. Quelles conditions la HAPDP pose-t-elle à la collecte de cet identifiant ?

**Comment procéder quand la réponse sera connue**
1. **Ne pas collecter d'identifiant national sans base légale.** C'est une donnée sensible. Il faut d'abord l'accord de la HAPDP, le consentement de la femme, la mise à jour de `website/confidentialite.html` et son ajout à `deleteUserAndData` s'il est stocké à part.
2. Ajouter un champ au modèle `User` (et `Child` si les enfants en ont un), saisi par la femme ou par son agent avec son consentement, jamais obligatoire pour utiliser l'application.
3. L'exposer en `Patient.identifier` avec `use: official` et le système officiel, à côté de l'identifiant de la plateforme.
4. S'il existe un registre PIXm/PDQm : interroger le registre pour rapprocher les identifiants plutôt que de demander le numéro à la femme. Il faudra alors une recherche `Patient?identifier=` dans la façade FHIR.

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

**Fait (24/12/2026)**
- **Vérification ASVS 5.0.0, niveaux 1 et 2** : les 253 exigences sont notées une par une dans [docs/securite-asvs.md](docs/securite-asvs.md). Résultat : 136 conformes, 29 partielles, 12 non conformes, 76 sans objet (OAuth, WebRTC…). Le document contient aussi ce que l'ASVS demande d'écrire : protection contre le brute force, voies d'authentification, sessions, inventaire cryptographique, classification des données.
- Corrigé pendant la vérification :
  - **changement d'e-mail** : une bénéficiaire doit redonner son mot de passe (`currentPassword` sur `PATCH /auth/me`, demandé par l'application seulement quand l'e-mail change). Un agent ou un admin ne peut plus changer son e-mail seul : c'est l'adresse de sa double authentification, il passe par un administrateur ;
  - effacement de l'e-mail et de la date de naissance, qui n'avait jamais lieu ;
  - jetons : algorithme imposé `HS256`, émetteur et destinataire vérifiés. Les anciens jetons sans ces champs restent acceptés jusqu'au 1er janvier 2027, pour ne pas déconnecter les téléphones ;
  - sessions de **12 heures** pour les admins et les agents (`JWT_STAFF_EXPIRES_IN`) ;
  - en-têtes de l'API : CSP `default-src 'none'`, `frame-ancestors 'none'`, et `Cache-Control: no-store` par défaut.
- **Copie chiffrée des sauvegardes hors du VPS** (`backend/src/services/backup/`) :
  - chaque sauvegarde nocturne est chiffrée avec AES-256-GCM, et la clé de chaque fichier est chiffrée avec la clé publique RSA 4096 de l'équipe ;
  - le VPS ne garde que la clé publique : même un serveur compromis ne peut pas relire les copies ;
  - les copies partent vers un stockage compatible S3, avec une signature AWS V4 écrite sans nouvelle dépendance et vérifiée sur l'exemple officiel d'AWS ;
  - l'état de la dernière copie est affiché dans « Supervision › État du système » ;
  - `npm run backup:keygen` et `npm run backup:decrypt` se lancent sur un PC de l'équipe.
- **Procédure de gestion des incidents** : [docs/procedure-incident.md](docs/procedure-incident.md). Les noms et les contacts sont à compléter par l'ONG. Le délai de notification à la HAPDP est à confirmer avec un juriste.

**Reste à faire**
1. Traiter les écarts listés dans [docs/securite-asvs.md](docs/securite-asvs.md) (« Reste à faire »). Le premier est une décision d'équipe : longueur minimale et liste de mots de passe interdits.
2. Faire réaliser un **test d'intrusion** par un tiers indépendant, avec un accord écrit, sur un environnement de test (`npm run dev:memory` ou une copie sans données réelles).
3. **Copie chiffrée des sauvegardes hors du VPS** : le code est prêt (24/12/2026, voir plus bas), mais pas encore en service. Il reste à **choisir le fournisseur de stockage**. C'est une décision de l'ONG, à vérifier avec la HAPDP : pays d'hébergement, et mention dans la politique et dans le registre. Ensuite, il faut créer les clés et configurer le VPS (backend/README.md, « Copie chiffrée hors du VPS »).
4. Compléter et faire valider la procédure d'incident.
5. ISO 27001 est une **certification d'organisation** : elle concerne l'ONG, pas seulement le code. On peut appliquer ses pratiques sans viser la certification.

### Étape 9 — Protection des données (HAPDP)

**Déjà en place** :
- consentement enregistré (`User.consentements`) ;
- partage avec l'agent seulement si la femme y consent ;
- suppression complète du compte (`deleteUserAndData`) ;
- questions à l'assistant non reliées au compte ;
- politique de confidentialité publiée.

**Fait (24/12/2026)**
- **[Registre des traitements](docs/registre-traitements.md)** : 13 traitements avec finalité, données, base légale, destinataires et durée, tirés du code. Il contient aussi la liste des sous-traitants (Atlas, hébergeur du VPS, Brevo, Hostinger) et la façon de répondre à chaque droit.
- **[Analyse d'impact](docs/analyse-impact.md)** (projet) : 11 risques pour les femmes, les mesures en place et un plan d'action.
- Ce que la politique de confidentialité promettait sans que le code le fasse :
  - **consentement aux données de santé** : il n'était demandé ni enregistré à l'inscription dans l'app. Il y a maintenant une case obligatoire (`consentement: true` sur `POST /auth/register`) et un écran d'accord pour les comptes qui n'en ont pas (`user.consentementRequis`, `POST /auth/me/consentement`). Tout est noté dans le journal `User.consentements` ;
  - **comptes inactifs** : après 3 ans sans connexion, la femme est prévenue (notification, e-mail si elle en a un, son agent), puis son compte est supprimé 30 jours après. C'est fait par la tâche des notifications (`services/inactivity.service.ts`), et une connexion annule l'avertissement ;
  - **journaux techniques (6 mois)** : ceux de l'API (PM2) n'étaient jamais purgés. La rotation est ajoutée à `backend/deploy/setup-vps.sh`.
- Politique de confidentialité mise à jour : comment le consentement est recueilli, prestataire d'e-mails (Brevo), avertissement d'inactivité.

**Reste à faire** (avec l'ONG et un juriste)
1. **Lire le texte de la loi n° 2017-28 modifiée** (il n'a pas pu être consulté en ligne) et faire valider le registre et l'analyse d'impact.
2. Vérifier auprès de la **HAPDP** les formalités qui s'appliquent à un traitement de données de santé (déclaration ou autorisation) et les accomplir.
3. **Transferts hors du Niger** : compléter le tableau des sous-traitants (région Atlas, pays du VPS, Brevo) et établir le cadre avec la HAPDP.
4. Installer la rotation des journaux PM2 sur le VPS actuel (une fois, en root : le bloc « Journaux PM2 » de `backend/deploy/setup-vps.sh`).
5. Mettre en œuvre le plan d'action de l'analyse d'impact, en commençant par le bouton « Télécharger mes données » dans l'app (droit d'accès et portabilité).
6. Toute nouvelle donnée collectée doit être ajoutée à `website/confidentialite.html` **et au registre** dans la même modification.

### Étape 10 — Accessibilité (WCAG 2.1 AA)

**Déjà en place** :
- lecture à voix haute ;
- voix enregistrées en haoussa et en zarma ;
- thème sombre.

**Fait (24/12/2026)** — détail dans [docs/accessibilite.md](docs/accessibilite.md) :
- **Site et admin web** : audit axe-core (WCAG 2.1 A et AA) de 4 pages du site et de 32 pages de l'admin web, dans les thèmes clair et sombre, plus un parcours au clavier. Il ne reste aucune violation automatique. Corrigé :
  - contrastes : bouton rose du site, gris secondaire, boutons en thème sombre de l'admin, orange des badges, liens dans les encadrés ;
  - contour de focus plein ;
  - lien « Aller au contenu » et titre d'onglet par page dans l'admin web.

  Le script est dans [tools/a11y/](tools/a11y/).
- **Application** : `test/accessibility_test.dart` vérifie 27 écrans à chaque `flutter test` (donc en CI) : zones tactiles, libellés TalkBack, contraste, thèmes clair et sombre, texte agrandi à 200 %. Corrigé :
  - libellés des boutons « œil » et retour ;
  - bouton « Écouter » à 48 px ;
  - gris de texte lisible ;
  - rose éclairci automatiquement en thème sombre (`Palette.fg`) ;
  - écran de bienvenue (contrastes, défilement, points de pagination) ;
  - boutons qui ne débordent plus quand le texte est agrandi.

**Reste à faire**
1. Test sur téléphone avec TalkBack, et test d'usage avec des femmes peu alphabétisées, avec l'équipe terrain.
2. ~~Étendre `test/accessibility_test.dart` aux autres écrans de l'app~~ : fait le 24/12/2026. Les 27 écrans sont couverts, et une quinzaine de nouveaux écarts ont été corrigés : zones tactiles, libellé de l'interrupteur des rappels, contrastes, débordement. Il reste à ajouter les états rares et les fenêtres de dialogue.
3. Vérifier les formulaires des fenêtres modales de l'admin web.
4. Refaire l'audit après chaque changement visuel important. Le site modifié (`website/assets/css/style.css`) est à remettre sur Hostinger.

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
