# API pour l'application mobile

Liste des routes de l'API que l'application Flutter utilise ou doit utiliser, avec leur état de branchement côté mobile.
Les routes réservées au back-office (`/admin/*`) et à l'espace agent (`/relais/*`) n'y figurent pas : l'app mobile ne les appelle jamais.

- **Base URL** : `https://api.lahiyarouwadayaro.com/api` (`ApiConstants.baseUrl`). Pour un backend local : `--dart-define=API_BASE_URL=http://10.0.2.2:3000/api` sur l'émulateur Android.
- **Authentification** : `Authorization: Bearer <token>`, ajouté par `ApiClient` sur chaque requête. 🔒 = route qui exige un compte connecté.
- **Chemins côté Flutter** : `lib/core/network/endpoints.dart` (`ApiEndpoints.<feature>`).
- **Dates** : l'API renvoie des chaînes ISO 8601 (UTC), lues avec `Dates.parse`. On envoie avec `Dates.toApiDate` : un jour passé en `YYYY-MM-DD`, aujourd'hui en instant précis. L'API refuse les dates futures.
- **Identifiants** : chaque objet a un champ `id` (chaîne), jamais `_id`.

## Erreurs

Toute erreur renvoie `{ "message": "...", "errors"?: { "champ": "raison" } }`. `ApiClient` la transforme en exception typée :

| Statut | Exception Flutter | Quand |
|---|---|---|
| 422 | `ValidationException` (`fieldErrors`) | Champ invalide : afficher la raison sous le champ concerné |
| 401 | `UnauthorizedException` | Token expiré ou révoqué : déconnexion automatique (`AuthProvider.forceLogout`) |
| 404 | `ServerException` | Objet introuvable, y compris celui d'un autre compte |
| 409 | `ServerException` | Conflit, par exemple numéro déjà inscrit |
| 429 | `ServerException` | Trop de tentatives (limitation de débit) |
| réseau | `NetworkException` | Pas de connexion |

## État de branchement

| Domaine | Feature Flutter | État |
|---|---|---|
| Compte (connexion, inscription, profil) | `auth` | ✅ Branché : profil, mot de passe (dont changement imposé du mot de passe provisoire), consentement au partage, agent, suppression du compte |
| Grossesse et CPN | `grossesse` | ✅ Branché |
| Vaccins de la maman | `vaccination` | ✅ Branché |
| **Enfants et leurs vaccins** | `enfant` | ✅ Branché (écrans « Mes enfants », fiche enfant) |
| **Planification familiale** | `planning_familial` | ✅ Branché (écran « Planification familiale ») |
| **Rappels** | `rappels` | ✅ Branché (carte de l'accueil, écran « Mes rappels ») |
| Conseils | `conseils` | ✅ Branché |
| **Nutrition** | `nutrition` | ✅ Branché (écran « Nutrition ») |
| **Assistant santé** | `assistant_ia` | ✅ Branché (écran « Assistant santé ») |
| **Notifications** | `notifications` | ✅ Branché (cloche, centre de notifications, notifications du téléphone) |
| Alertes (signes de danger) | `alertes` | ✅ Création, avec message vocal. ⏳ Liste « Mes alertes » |
| **Langue et lecture à haute voix** | `langues`, `lecture` | ✅ Langue des contenus (Plus › Paramètres › Langue, bouton « langue » des écrans), « Écouter » sur les conseils, fiches, CPN, signes de danger, Bébé/Maman, notifications, assistant |
| Contractions | `contractions` | ✅ Enregistrement. ⏳ Historique, suppression |

---

## 1. Compte — `/auth`

| Méthode | Route | Corps | Réponse | Mobile |
|---|---|---|---|---|
| POST | `/auth/register` | `{ name, phone, password, consentement: true, email?, birthDate? }` (sans `consentement: true` : 422 sur `consentement`) | 201 `{ token, user }` | ✅ |
| POST | `/auth/login` | `{ phone, password }` | 200 `{ token, user }` | ✅ |
| GET 🔒 | `/auth/me` | — | `user` | ✅ |
| PATCH 🔒 | `/auth/me` | `{ name?, email?, birthDate?, partageRelais?, currentPassword? }` (`null` ou `""` efface `email` et `birthDate` ; `currentPassword` obligatoire si l'e-mail change, sinon 422 sur `currentPassword`) | `user` | ✅ |
| POST 🔒 | `/auth/me/consentement` | `{ consentement: true }` | `user` | ✅ |
| GET 🔒 | `/auth/me/agent` | — | `{ name, phone }` ou `null` | ✅ |
| POST 🔒 | `/auth/me/password` | `{ currentPassword, newPassword }` | `{ token, user }` (nouveau token à enregistrer) | ✅ |
| DELETE 🔒 | `/auth/me` | `{ password }` | 204 | ✅ |

Règles de saisie :
- **Téléphone** : numéro nigérien. L'API le normalise en `+227XXXXXXXX` et accepte `91 00 00 01`, `+227 91000001`, etc.
- **Mot de passe** : au moins 6 caractères.
- **Limitation de débit** : `/auth/login`, `/auth/me/password` et `DELETE /auth/me` acceptent 10 tentatives par 15 minutes ; de même `PATCH /auth/me` quand il contient `currentPassword`.
- **Changement d'e-mail** : l'écran Profil affiche le champ « Mot de passe actuel » seulement quand l'e-mail diffère de celui enregistré. ✅

Objet `user` :

```json
{ "id": "…", "name": "Fatouma Issa", "phone": "+22791000001", "email": null,
  "birthDate": null, "role": "user", "partageRelais": true, "mustChangePassword": false,
  "consentementRequis": false }
```

Cas particuliers :
- **Mot de passe provisoire** (`mustChangePassword: true`) : le compte a été créé, ou son mot de passe réinitialisé, par un admin ou un agent. L'app affiche alors `ChangePasswordPage(forced: true)` à la place de tout le reste (`main.dart`), jusqu'au changement. ✅
- **Accord aux données de santé** (`consentementRequis: true`) : compte créé avant que l'app ne le demande, ou par un admin. Après l'éventuel changement de mot de passe, `main.dart` affiche `ConsentPage` (« J'accepte » → `POST /auth/me/consentement`, ou « Se déconnecter »). À l'inscription, la case d'accord est obligatoire. ✅
- **Compte admin ou agent** : `/auth/login` renvoie `{ mfaRequired: true, ... }` au lieu de `{ token, user }`. Ces comptes se connectent sur le site d'administration : l'app affiche un message, sans gérer la double authentification.
- **Consentement au partage** (`partageRelais`) : quand il vaut `true`, l'agent communautaire de la bénéficiaire voit son suivi (grossesse, méthode PF, rappels). Il s'active et se retire dans l'écran « Confidentialité » (`PATCH /auth/me`), avec confirmation au retrait. ✅

## 2. Grossesse et CPN — `/grossesse` 🔒

| Méthode | Route | Corps | Réponse | Mobile |
|---|---|---|---|---|
| GET | `/grossesse` | — | grossesse en cours, ou `null` | ✅ |
| PUT | `/grossesse` | `{ ddr }` (date des dernières règles, au plus 44 semaines en arrière) | 201 si créée, 200 si corrigée | ✅ |
| POST | `/grossesse/terminer` | `{ dateAccouchement }` | grossesse terminée | ⏳ |
| GET | `/grossesse/cpn` | — | liste des CPN | ✅ |
| PUT | `/grossesse/cpn/:numero` | `{ effectuee: bool, date?, notes? }` | la CPN | ✅ |

Grossesse : `{ id, ddr, status, dateAccouchement, termePrevu, semaine, jour, joursRestants, trimestre }`.

CPN : `{ numero, titre, periode, examens[], aApporter[], fenetre: { debut, fin } | null, statut, effectueeLe, notes }`. `statut` vaut `effectuee`, `en_retard`, `en_cours` ou `a_venir`.

À brancher : après `POST /grossesse/terminer`, proposer d'ajouter le bébé avec `POST /enfants`.

## 3. Vaccins — `/vaccins`, `/vaccinations` 🔒

| Méthode | Route | Corps / paramètres | Réponse | Mobile |
|---|---|---|---|---|
| GET | `/vaccinations/calendrier` | sans paramètre : vaccins de la maman ; `?enfant=<id>` : vaccins de cet enfant | calendrier | ✅ |
| POST | `/vaccinations` | `{ vaccin, date, enfant?, lieu?, notes? }` | 201, la dose | ✅ |
| DELETE | `/vaccinations/:id` | — | 204 (annule une dose saisie par erreur) | ✅ pour les enfants |
| GET | `/vaccinations` | `?enfant=<id>` facultatif | doses enregistrées | — |
| GET | `/vaccins` | `?cible=maman\|enfant` | catalogue des vaccins | — |

Une ligne du calendrier :

```json
{ "vaccin": { "id": "…", "nom": "Pentavalent", "dose": "Dose 1", "moment": "6 semaines", "description": "…" },
  "datePrevue": "2026-10-26T00:00:00.000Z", "statut": "en_retard",
  "doseRecue": null }
```

- `statut` vaut `fait`, `en_retard` ou `a_venir`.
- `datePrevue` est calculée d'après la date de naissance de l'enfant. Elle vaut `null` pour les vaccins de la maman.
- `doseRecue` vaut `{ id, date, ... }` une fois la dose enregistrée. Son `id` sert à l'annuler avec `DELETE /vaccinations/:id`.

## 4. Enfants — `/enfants` 🔒 ✅

| Méthode | Route | Corps | Réponse |
|---|---|---|---|
| GET | `/enfants` | — | enfants, du plus jeune au plus âgé |
| POST | `/enfants` | `{ prenom, dateNaissance, sexe?, poidsNaissanceGrammes? }` | 201, l'enfant |
| GET | `/enfants/:id` | — | l'enfant |
| PATCH | `/enfants/:id` | mêmes champs, tous facultatifs | l'enfant |
| DELETE | `/enfants/:id` | — | 204 (supprime aussi ses vaccinations) |

- **Enfant** : `{ id, prenom, dateNaissance, sexe: "F"|"M"|absent, poidsNaissanceGrammes? }`.
- **Poids de naissance** : en grammes, de 300 à 7000.
- **Flutter** : `EnfantRepository`, `EnfantProvider` (calendrier mis en cache par enfant), écrans `features/enfant/screens/`.

## 5. Planification familiale — `/planification` ✅

| Méthode | Route | Corps | Réponse |
|---|---|---|---|
| GET | `/planification/methodes` | — (accessible sans compte) | catalogue |
| GET | `/planification/methodes/:code` | — | une méthode |
| GET 🔒 | `/planification/ma-methode` | — | méthode en cours, ou `null` |
| POST 🔒 | `/planification/ma-methode` | `{ methode: code, dateDebut, heureRappel?: "HH:MM", dureeJours?, notes? }` | 201 (la méthode précédente est arrêtée automatiquement) |
| PATCH 🔒 | `/planification/ma-methode` | `{ heureRappel?, dureeJours?, notes? }` (`null` efface) | méthode en cours |
| POST 🔒 | `/planification/ma-methode/renouvellement` | `{ date }` (injection faite, nouvelle plaquette, implant remplacé) | méthode en cours |
| POST 🔒 | `/planification/ma-methode/arret` | `{ date, raison? }` | méthode arrêtée |
| GET 🔒 | `/planification/historique` | — | toutes les méthodes suivies, de la plus récente à la plus ancienne |

Méthode du catalogue : `{ code, nom, categorie, efficacite, hormonale, resume, dureeProtection, avantages[], effetsSecondaires[], conditions[], rappel: { mode, intervalleJours, dureeJours, avanceJours } }`.
- `categorie` vaut `longue`, `courte` ou `urgence`. Une méthode d'urgence ne se suit pas.
- `efficacite` vaut `tres_efficace`, `efficace` ou `depend_usage`.
- `rappel.mode` :

| Mode | Méthodes | Rappel |
|---|---|---|
| `quotidien` | pilule | Prise chaque jour à `heureRappel` (20:00 par défaut), plaquette à renouveler |
| `intervalle` | injectable | Renouvellement après un intervalle fixe |
| `echeance` | implant, DIU | Date de fin de protection |
| `aucun` | — | Pas de rappel |

Méthode suivie : `{ id, statut: "en_cours"|"arretee", methode, dateDebut, dateFin, raisonArret, heureRappel, dernierRenouvellement, renouvellements[], notes, prochainRappel }`.

`prochainRappel` vaut `{ mode, echeance, joursRestants, enRetard, aPrevoir, heure }`, ou `null`. Il n'est fourni que pour une méthode en cours qui prévoit un rappel.

**Flutter** : `PlanningFamilialRepository`, `PlanningFamilialProvider`, écrans `features/planning_familial/screens/`.

## 6. Rappels — `/rappels` 🔒 ✅

| Méthode | Route | Paramètres | Réponse |
|---|---|---|---|
| GET | `/rappels` | `?horizon=` en jours, de 1 à 365 (30 par défaut, l'app demande 60) | rappels triés du plus urgent au moins urgent |

```json
{ "type": "vaccin", "titre": "Pentavalent Dose 1 — Awa", "date": "2026-10-26T00:00:00.000Z", "enRetard": true, "ref": "<id de l'enfant>" }
```

| `type` | Source | `ref` | Écran ouvert par l'app |
|---|---|---|---|
| `pf` | méthode de planification familiale en cours | id de la méthode suivie | Planification familiale |
| `cpn` | CPN de la grossesse en cours | numéro de la CPN | aucun (géré dans l'onglet CPN) |
| `vaccin` | vaccin d'un enfant | id de l'enfant | fiche de l'enfant |

**Flutter** : `RappelRepository`, `RappelProvider`, chargé à la connexion, à chaque rafraîchissement de l'accueil et après chaque modification d'un enfant ou de la méthode PF.

À venir : notifications push. Les rappels sont aujourd'hui affichés dans l'app mais pas envoyés au téléphone (voir la section 10).

## 7. Conseils — `/conseils` ✅

| Méthode | Route | Paramètres | Réponse |
|---|---|---|---|
| GET | `/conseils` | `?semaine=0..45`, `?categorie=`, `?langue=fr\|ha\|dje` | conseils publiés (accessibles sans compte) ; s'il n'y en a aucun dans la langue demandée, ceux en français. Chaque conseil a sa `langue` (voix de lecture). |
| GET | `/guides` | `?langue=fr\|ha\|dje` | `[{ onglet, langue, texte, audio: { url, langue, duree } \| null }]` (si `audio`, l'app fait écouter `ApiConstants.baseUrl + url`, une vraie voix enregistrée dans l'admin-web, et lit `texte` seulement si l'audio échoue) : explication lue par le haut-parleur « Comment ça marche ? » de chaque écran (`accueil`, `cpn`, `vaccins`, `contractions`, `plus`, `signalement`), traduite si publiée dans l'admin-web, sinon en français (public, ✅ `TabGuideProvider`) |

## 7 bis. Nutrition — `/nutrition` ✅

| Méthode | Route | Paramètres | Réponse |
|---|---|---|---|
| GET | `/nutrition` | `?periode=grossesse\|allaitement\|enfant`, `?semaine=0..45`, `?ageMois=0..60`, `?langue=fr\|ha\|dje` (accessible sans compte) | fiches publiées |
| GET 🔒 | `/nutrition/pour-moi` | `?langue=` | `{ grossesse: { semaine, fiches[] } \| null, allaitement: fiches[], enfants: [{ enfant: { id, prenom, ageMois }, fiches[] }] }` |

Une fiche contient `{ id, code, titre, contenu, periode, semaineMin?, semaineMax?, ageMinMois?, ageMaxMois?, aliments[], aEviter[], langue, icone? }`. Sans fiche dans la langue demandée, les fiches en français sont renvoyées.

Les traductions des conseils et des fiches se font dans l'admin-web (action « Traduire » : copie à traduire, publiée une fois relue). L'app envoie la langue choisie (`LanguageProvider`) et recharge conseils et fiches quand elle change.

`/pour-moi` regroupe 3 blocs :
- les fiches de la semaine de grossesse en cours ;
- les fiches « allaitement », si un enfant a moins de 2 ans ;
- pour chaque enfant, les fiches de son âge en mois.

**Flutter** : `NutritionRepository`, `NutritionProvider`, écran `features/nutrition/screens/nutrition_page.dart` (onglets « Pour moi » et « Toutes les fiches »), accessible depuis « Plus › Mon suivi ».

## 8. Alertes (signes de danger) — `/alertes` 🔒

| Méthode | Route | Corps | Réponse | Mobile |
|---|---|---|---|---|
| POST | `/alertes` | `{ signe, details? }` | 201, l'alerte (transmise à l'agent de la bénéficiaire) | ✅ |
| POST | `/alertes/:id/vocal` | corps = l'audio (`Content-Type: audio/mp4`, 2 Mo max), `?duree=` (s) | 201 `{ id, duree, date }` ; 409 si un vocal est déjà joint | ✅ |
| GET | `/alertes` | — | alertes de l'utilisatrice | ⏳ |

**Message vocal** : l'app enregistre en AAC mono 16 kHz 32 kb/s (`record`), crée d'abord l'alerte puis envoie l'audio ; si l'audio échoue, l'alerte est quand même partie (`SignalResult.sentWithoutVoice`). 20 envois par heure et par compte. L'agent l'écoute dans l'admin-web (lien signé de 5 min), l'équipe aussi depuis « Alertes ».

`signe` doit être l'une des valeurs suivantes :
- `Saignement vaginal`
- `Forte fièvre`
- `Maux de tête sévères`
- `Vision trouble`
- `Douleur abdominale intense`
- `Absence de mouvements du bébé`
- `Perte de liquide`
- `Convulsions`
- `Autre signe`

Une alerte contient `{ id, signe, details, statut, noteSuivi, createdAt }`. `statut` vaut `nouvelle`, `en_cours` ou `traitee`.

## 9. Contractions — `/contractions` 🔒

| Méthode | Route | Corps | Réponse | Mobile |
|---|---|---|---|---|
| POST | `/contractions` | `{ debut, fin, contractions: [{ debut, fin }] }` (300 contractions au plus) | 201 | ✅ |
| GET | `/contractions` | — | sessions | ⏳ |
| DELETE | `/contractions/:id` | — | 204 | ⏳ |

## 9 bis. Notifications — `/notifications` 🔒 ✅

Sans Firebase : l'API produit les notifications, l'app les récupère et les affiche comme notifications du téléphone (`flutter_local_notifications`).

| Méthode | Route | Corps / paramètres | Réponse |
|---|---|---|---|
| GET | `/notifications` | `?limit=1..100` (50 par défaut) | `{ items: [{ id, type, titre, corps, date, lu, lien?: { ecran, ref } }], nonLues }`, les plus récentes d'abord |
| POST | `/notifications/lues` | `{ ids?: [id] }` (toutes sans `ids`) | `{ marquees }` |

D'où viennent les notifications :
- **`rappel`** : la tâche PM2 `lahiyarouwa-notifications` (7 h et 17 h) crée les rappels de la veille, du jour J et les retards (CPN, PF). Les vaccins d'un même enfant prévus le même jour, ou en retard, sont regroupés en une seule notification. Une même notification n'est jamais créée deux fois.
- **`alerte`** : quand l'agent prend en charge puis traite une alerte de la femme.
- **`message`** : message de l'équipe envoyé depuis l'admin-web (« Messages »), à toutes les bénéficiaires, celles d'une zone ou celles d'un agent.
- **`conseil`** : un conseil santé publié depuis l'admin-web, envoyé une seule fois. Il part vers toutes les bénéficiaires, ou seulement vers celles dont la semaine de grossesse est dans sa fenêtre. Seuls les conseils en français sont envoyés pour l'instant. `lien.ecran` vaut `conseils` (onglet « Conseils »).

Préférence : `PATCH /auth/me { notificationsActives: false }` coupe les rappels ; les messages restent visibles. Champ `notificationsActives` dans `user`.

`lien.ecran` vaut `enfant` (`ref` = id de l'enfant), `planification`, `cpn`, `alertes` ou `conseils`.

**Flutter** : `features/notifications/` contient :
- `NotificationRepository` ;
- `NotificationSync`, la logique partagée : n'afficher que les nouvelles non lues, jamais deux fois, au plus 3 à la fois ;
- `NotificationProvider` (cloche et centre de notifications) ;
- `PhoneNotifier` (affichage) ;
- `BackgroundSync` (workmanager, Android, toutes les ~15 min même app fermée).

L'app synchronise aussi à la connexion, au retour dans l'app et toutes les 5 minutes quand elle est ouverte. Sur iOS, il n'y a pas de synchronisation de fond pour l'instant : les notifications apparaissent à l'ouverture de l'app.

## 9 ter. Assistant santé — `/assistant` 🔒 ✅

L'assistant **ne rédige jamais** : il retrouve, parmi les questions-réponses validées (gérées dans l'admin-web), celle qui correspond à la question. La recherche se fait par le sens, avec un modèle d'embeddings multilingue exécuté **sur le VPS** (aucun service tiers), et par mots-clés en complément ou en secours. Les questions sont enregistrées sans lien avec le compte.

| Méthode | Route | Corps / paramètres | Réponse |
|---|---|---|---|
| POST | `/assistant/question` | `{ question (3 à 500 caractères), langue? }` (30 par 10 min et par compte) | voir ci-dessous |
| POST | `/assistant/avis` | `{ id, utile: bool }` | 204 (un seul avis par question) |
| GET | `/assistant/suggestions` | `?langue=` | `[{ id, question }]` : 6 questions fréquentes |
| GET | `/assistant/faq/:id` | `?langue=` | `{ id, question, reponse, categorie }` (version d'origine si pas encore traduite) |
| GET | `/assistant/langues` | — | `[{ langue, libelle, nom, intro, voix, vitesse }]` : langues activées dans l'admin-web (le français toujours). Sert à toute l'app : langue des contenus et voix de lecture. |
| POST | `/assistant/vocal` | corps = l'audio, `?duree=&langue=` | 201 `{ id, duree, date, message }` : le vocal est transmis à l'agent (ou à l'équipe sans agent) ; l'assistant ne l'écoute pas |

Réponse de `/assistant/question` :

```json
{ "id": "<id de la question, pour l'avis>", "statut": "repondu" | "inconnu",
  "urgence": false, "messageUrgence": null,
  "reponse": { "id": "…", "question": "J’ai oublié ma pilule, que faire ?", "reponse": "…", "categorie": "planning_familial" },
  "message": null, "suggestions": [{ "id": "…", "question": "…" }] }
```

- `urgence: true` : la question évoque un signe de danger (saignement, convulsions, fièvre, perte des eaux, bébé qui ne bouge plus…). L'app affiche `messageUrgence` et un bouton vers le signalement d'alerte (`SignalerSignePage`), quelle que soit la réponse trouvée.
- `statut: "inconnu"` : aucune réponse validée ne correspond. `message` oriente vers l'agent ou le centre de santé ; la question remonte à l'équipe (admin-web « Assistant santé »).
- **Langues** : `langue` (`fr`, `ha`, `dje`) choisit les questions-réponses traduites dans cette langue et les messages (`message`, `messageUrgence`) réglés pour elle dans l'admin-web. Les mots de danger de la langue s'ajoutent à la détection en français.
- **Lecture à haute voix** : faite sur le téléphone (`flutter_tts`), avec la `voix` (code BCP 47) et la `vitesse` de la langue renvoyées par `/assistant/langues`. Si le téléphone n'a pas cette voix, l'app le dit.

**Flutter** : `AssistantRepository`, `AssistantProvider` (conversation en mémoire, langue, avis, lecture), `services/speech_reader.dart` (`SpeechReader`, injecté pour les tests), écran `features/assistant_ia/screens/assistant_page.dart`, accessible depuis la carte « Une question sur votre santé ? » de l'accueil et depuis « Plus › Mon suivi ».

## 10. À venir

Routes en cours de développement côté API. Ce fichier sera complété à mesure qu'elles seront livrées :
- **Messages vocaux et SVI** : contenus audio en langues locales.
