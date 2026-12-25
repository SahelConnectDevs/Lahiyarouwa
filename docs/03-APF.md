# APF — Document des parcours de l'application

**Plateforme Lahiyar Ouwa Da Yaro** — suivi de la santé maternelle et infantile et de la planification familiale

| | |
|---|---|
| **Document** | APF (App Flow Document), 3ᵉ des six documents techniques : PRD, TRD, APF, DBD, BSD, IPD |
| **Version** | 1.0 |
| **Date** | 25 décembre 2026 |
| **Code décrit** | dépôt `SahelConnectDevs/Lahiyarouwa`, branche `main` : application mobile (`lib/`), admin web et espace agent (`admin-web/`) |
| **Public** | développeurs, designers, testeurs, équipe terrain ; jury et partenaires |
| **Langue** | français |

> Ce document décrit **les parcours réels** des utilisateurs dans la plateforme : par où ils entrent, quels écrans ils traversent, ce que fait le système à chaque étape et ce qui se passe quand quelque chose ne va pas. Chaque parcours porte un statut :
> - **Disponible** : en production, vérifié dans le code ;
> - **Partiel** : en place, mais une étape manque (précisée) ;
> - **Prévu** : pas encore construit.
>
> Tout ce qui est écrit ici a été relu contre le code. Les numéros de téléphone visibles sur les captures ont été masqués.

## Sommaire

1. [Introduction](#1-introduction)
2. [Acteurs et points d'entrée](#2-acteurs-et-points-dentrée)
3. [Carte de l'application mobile](#3-carte-de-lapplication-mobile)
4. [Parcours de la bénéficiaire](#4-parcours-de-la-bénéficiaire)
5. [Parcours de l'agent communautaire](#5-parcours-de-lagent-communautaire)
6. [Parcours de l'administrateur](#6-parcours-de-ladministrateur)
7. [Parcours de bout en bout](#7-parcours-de-bout-en-bout)
8. [États communs des écrans](#8-états-communs-des-écrans)
9. [Parcours incomplets et prévus](#9-parcours-incomplets-et-prévus)
10. [Annexes](#10-annexes)

---

## 1. Introduction

### 1.1 Objet

La plateforme a trois sortes d'utilisateurs, chacun avec son outil :

| Utilisateur | Outil | Ce qu'il y fait |
|---|---|---|
| **Bénéficiaire** (femme suivie) | application mobile Android | suivre sa grossesse, ses CPN, ses vaccins, ses enfants, sa contraception ; signaler un signe de danger ; poser une question |
| **Agent communautaire** (relais) | espace agent du site web, sur téléphone ou ordinateur | suivre les femmes qui lui sont confiées, les relancer, traiter leurs alertes, en inscrire de nouvelles |
| **Administrateur** (équipe du projet) | admin web, sur ordinateur | gérer les comptes, les contenus, les traductions et les voix, suivre les alertes, produire les indicateurs |

Ce document suit chacun de ces utilisateurs, tâche par tâche. Il répond à trois questions :
- **par où** l'utilisateur arrive à une tâche ;
- **quelles étapes** il traverse, et ce que le système fait à chacune ;
- **ce qui se passe** quand une étape échoue (réseau, saisie, droits).

### 1.2 Ce qui n'est pas dans ce document

| Sujet | Document |
|---|---|
| Pourquoi la plateforme existe, pour qui, objectifs mesurables | PRD |
| Exigences techniques (sécurité, performance, disponibilité) | TRD |
| Couleurs, typographie, composants d'interface | DBD |
| Détail de chaque route, de chaque collection et de chaque écran, avec le code | BSD, section 5 |
| Planning et mise en service | IPD |

Le BSD décrit **chaque écran isolément**, avec sa capture, ses routes et un extrait de code. L'APF décrit **l'enchaînement** des écrans. Quand un écran est déjà décrit dans le BSD, l'APF y renvoie au lieu de le répéter.

### 1.3 Comment lire un parcours

Chaque parcours a un identifiant : `P-B` pour la bénéficiaire, `P-A` pour l'agent, `P-D` pour l'administrateur, `P-T` pour les parcours de bout en bout qui traversent plusieurs acteurs. Il est présenté ainsi :

| Rubrique | Contenu |
|---|---|
| **En-tête** | acteur, déclencheur (ce qui lance le parcours), conditions de départ, résultat attendu, statut |
| **Étapes** | numérotées ; pour chacune, l'écran, l'action de l'utilisateur et la réponse du système |
| **Variantes et erreurs** | les autres chemins possibles et les cas d'échec |
| **Règles** | les règles métier qui s'appliquent, quand elles comptent pour comprendre le parcours |

Les libellés entre guillemets (« Enregistrer ») sont ceux affichés à l'écran.

### 1.4 Vocabulaire

| Terme | Sens |
|---|---|
| Bénéficiaire | femme qui utilise l'application (rôle `user`) |
| Agent, relais | agent de santé communautaire (rôle `relais`) |
| Administrateur | membre de l'équipe du projet (rôle `admin`) |
| DDR | date des dernières règles, qui sert à calculer l'âge de la grossesse et le terme |
| SA | semaines d'aménorrhée (âge de la grossesse compté depuis la DDR) |
| CPN | consultation prénatale |
| PF | planification familiale |
| Partage | accord de la femme pour que son agent voie son suivi de santé (`partageRelais`) |
| Alerte | signalement d'un signe de danger par une femme |
| Porte | écran que l'application impose avant tout le reste (mot de passe, accord, DDR) |

---

## 2. Acteurs et points d'entrée

### 2.1 Qui entre par où

```mermaid
flowchart LR
  F["Bénéficiaire"] --> APP["Application mobile<br/>(Google Play)"]
  AG["Agent"] --> WEB["admin.lahiyarouwadayaro.com<br/>espace agent"]
  AD["Administrateur"] --> WEB2["admin.lahiyarouwadayaro.com<br/>back-office"]
  P["Public"] --> SITE["lahiyarouwadayaro.com<br/>site vitrine"]
  APP --> API["API"]
  WEB --> API
  WEB2 --> API
  T["Tâches planifiées<br/>07:00 et 17:00"] --> API
```

| Acteur | Point d'entrée | Identifiant de connexion | Facteurs |
|---|---|---|---|
| Bénéficiaire | application mobile | numéro de téléphone (+227) | mot de passe |
| Agent | site d'administration | e-mail ou téléphone | mot de passe + code reçu par e-mail |
| Administrateur | site d'administration | e-mail | mot de passe + code reçu par e-mail |
| Public | site vitrine | — | — |

Le même site sert l'agent et l'administrateur : après la connexion, il affiche l'espace qui correspond au rôle. Une bénéficiaire qui tente de s'y connecter est refusée, et un agent ou un administrateur qui tente de se connecter dans l'application reçoit un message lui indiquant d'utiliser le site.

### 2.2 Le système comme acteur

Deux tâches planifiées agissent sans intervention humaine. Elles déclenchent une partie des parcours (rappels, avertissements) :

| Tâche | Quand | Ce qu'elle déclenche |
|---|---|---|
| Notifications | 07:00 et 17:00 (heure du serveur) | rappels CPN, PF et vaccins des enfants (veille, jour J, retard) ; avertissement et suppression des comptes inactifs ; effacement des messages vocaux de plus d'un an |
| Sauvegarde | 02:30 | aucun parcours visible ; état affiché dans « État du système » |

D'autres événements créent aussi des notifications, au moment où ils se produisent : le changement de statut d'une alerte, un message de l'équipe et la publication d'un conseil.

---

## 3. Carte de l'application mobile

### 3.1 Du lancement à l'accueil

À chaque lancement, l'application décide quel écran afficher, dans cet ordre (`_AppRoot` et `_SignedIn` dans `lib/main.dart`) :

**Avant la connexion**

```mermaid
flowchart LR
  L["Lancement"] --> S{"Session<br/>enregistrée ?"}
  S -- "vérification<br/>en cours" --> SP["Écran de<br/>chargement"]
  S -- non --> W["Bienvenue"]
  W --> C["Connexion"]
  C --> I["Inscription"]
  S -- oui --> P["Portes<br/>(ci-dessous)"]
  C -- "connectée" --> P
  I -- "inscrite" --> P
```

**Après la connexion : les portes, puis l'accueil**

```mermaid
flowchart TB
  M{"Mot de passe<br/>provisoire ?"}
  M -- oui --> MP["Choisissez votre<br/>mot de passe"]
  M -- non --> A{"Accord aux données<br/>de santé enregistré ?"}
  MP --> A
  A -- non --> AC["Vos données de santé<br/>(accord)"]
  A -- oui --> G{"Grossesse<br/>chargée ?"}
  AC --> G
  G -- "erreur" --> E["Impossible de charger<br/>+ Réessayer"]
  G -- "grossesse en cours<br/>ou « Plus tard »" --> H["Accueil<br/>(5 onglets)"]
  G -- "aucune grossesse" --> D["Date des<br/>dernières règles"]
  D -- "Enregistrer<br/>ou Plus tard" --> H
```

Règles :
- **Un changement d'état de connexion ramène toujours au premier écran** : à la connexion comme à la déconnexion, la pile d'écrans est vidée. Les écrans ouvrent donc les suivants par-dessus (jamais en remplaçant), et ne naviguent jamais eux-mêmes après une connexion ou une déconnexion.
- **Les portes passent avant tout le reste** : tant qu'une porte est ouverte (mot de passe provisoire, accord manquant), aucun autre écran n'est accessible ; la seule autre action possible est de se déconnecter.
- **« Plus tard » sur la DDR n'est pas mémorisé** : au prochain lancement, l'écran de la DDR revient tant qu'aucune grossesse n'est déclarée.

### 3.2 L'espace connecté

```mermaid
flowchart LR
  H["Accueil"] --- T1["Onglet 1<br/>Accueil"]
  H --- T2["Onglet 2<br/>Cpn"]
  H --- T3["Onglet 3<br/>Vaccin"]
  H --- T4["Onglet 4<br/>Contraction"]
  H --- T5["Onglet 5<br/>Plus (Mon espace)"]
  T1 --> MENU["Menu ☰"]
  T1 --> NOTIF["Cloche :<br/>Notifications"]
  T1 --> ASS["Carte : Assistant santé"]
  T1 --> SUIVI["Bébé / Maman / Conseils"]
  T1 --> RAP["Tout voir :<br/>Mes rappels"]
  T4 --> SIG["Signaler un signe"]
  T5 --> COMPTE["Mon compte :<br/>Mes informations,<br/>Mot de passe"]
  T5 --> MONSUIVI["Mon suivi :<br/>Assistant, Rappels,<br/>Enfants, PF, Nutrition"]
  T5 --> SANTE["Santé & assistance :<br/>Signes de danger"]
  T5 --> PARAM["Paramètres :<br/>Langue, Apparence,<br/>Confidentialité"]
  MENU --> DANGER["Signes de danger"]
  MENU --> URG["Urgence /<br/>Besoin d'aide"]
```

### 3.3 Où trouver chaque écran

| Écran | Chemin | Décrit dans |
|---|---|---|
| Bienvenue | lancement, hors connexion | §4.1 |
| Connexion, Inscription | Bienvenue › « Passer » ou « Suivant » | BSD 5.1 |
| Choisissez votre mot de passe, Vos données de santé | portes, après la connexion | BSD 5.1 |
| Date des dernières règles | porte après la connexion ; Accueil › « Renseigner la date » | BSD 5.2 |
| Accueil | onglet 1 | BSD 5.2 |
| Suivi de grossesse (Bébé, Maman, Conseils) | Accueil › une des trois cases | BSD 5.2 |
| Calendrier des CPN | onglet 2 « Cpn » | BSD 5.2 |
| Mes vaccins | onglet 3 « Vaccin » | BSD 5.4 |
| Contractions | onglet 4 « Contraction » | BSD 5.5 |
| Signaler un signe | Contractions › « Signaler un signe inquiétant » ; Signes de danger ; Urgence ; assistant | BSD 5.6 |
| Mon espace | onglet 5 « Plus » ; Menu › Paramètres | BSD 5.1 |
| Mes informations, Mot de passe, Confidentialité | Plus › Mon compte ; Plus › Paramètres | BSD 5.1 |
| Assistant santé | Accueil › carte ; Plus › Mon suivi | BSD 5.10 |
| Mes rappels | Accueil › « Tout voir » ; Plus › Mon suivi | BSD 5.8 |
| Mes enfants, fiche d'un enfant | Plus › Mon suivi › Mes enfants | BSD 5.3 |
| Planification familiale, fiche d'une méthode | Plus › Mon suivi | BSD 5.8 |
| Nutrition | Plus › Mon suivi | BSD 5.7 |
| Signes de danger | Menu ☰ ; Plus › Santé & assistance | BSD 5.6 |
| Urgence / Besoin d'aide | Menu ☰ | §4.11 |
| Notifications | cloche de l'accueil ou de Mon espace | BSD 5.9 |

Chaque onglet, et l'écran de signalement, a dans son en-tête un **haut-parleur** « Comment ça marche ? » qui explique l'écran à voix haute (§4.16).

---

## 4. Parcours de la bénéficiaire

### 4.1 P-B01 — Découvrir l'application et s'inscrire

| | |
|---|---|
| **Acteur** | une femme qui vient d'installer l'application |
| **Déclencheur** | premier lancement |
| **Conditions de départ** | téléphone avec Internet ; numéro de téléphone pas encore inscrit |
| **Résultat** | compte créé, accord enregistré, femme connectée |
| **Statut** | Disponible |

![Écran « Connexion »](captures/mobile/mobile-connexion.png)

![Écran « Inscription »](captures/mobile/mobile-inscription.png)

**Étapes**
1. **Bienvenue, page 1** : le logo, « Lahiya Ouwa — Santé maternelle et infantile », « Nous sommes avec vous à chaque étape. Suivi de grossesse, conseil santé, nutrition, vaccins et bien plus encore. » « Commencer » passe à la page 2 ; « Passer » mène directement à la connexion.
2. **Bienvenue, page 2** : « Bienvenue ! Nous sommes là pour vous accompagner tout au long de votre grossesse. » « Suivant » ouvre l'écran de connexion. Les points de pagination sont annoncés par TalkBack (« Page 2 sur 2 »).
3. **Connexion** : la femme n'a pas de compte ; elle touche « Vous n'avez pas de compte ? S'inscrire ».
4. **Inscription** : elle saisit son nom au complet, sa date de naissance, son numéro de téléphone (indicatif +227 proposé), son mot de passe et sa confirmation.
5. Elle coche la case d'accord : « J'accepte que mes informations de santé (grossesse, enfants, planification familiale, signes inquiétants) soient enregistrées pour mon suivi… Je peux supprimer mon compte et toutes mes données à tout moment. »
6. « S'inscrire » envoie le formulaire. L'API crée le compte, enregistre l'accord (`inscription`, mode `application`) et renvoie une session.
7. L'application range la session dans le stockage sécurisé du téléphone, puis passe à l'écran de la DDR (P-B04).

**Variantes et erreurs**

| Cas | Ce qui se passe |
|---|---|
| Les deux mots de passe diffèrent | l'application le signale sous le champ, sans rien envoyer |
| Case d'accord non cochée | l'API refuse (422 sur `consentement`) ; le message s'affiche |
| Numéro déjà inscrit | l'API répond 409 ; le message s'affiche dans le bandeau rouge |
| Champ mal rempli | l'API répond 422 ; l'erreur s'affiche sous le champ concerné |
| Pas de réseau | message de connexion impossible ; le formulaire reste rempli |
| Plus de 10 inscriptions par heure depuis la même adresse | l'API refuse temporairement (limitation de débit) |

**Règles** : le numéro est normalisé (`90 12 34 56`, `+227 90123456` et `0022790123456` désignent le même compte). Mot de passe : 6 caractères au moins.

### 4.2 P-B02 — Se connecter

| | |
|---|---|
| **Acteur** | bénéficiaire qui a déjà un compte |
| **Déclencheur** | lancement sans session, ou après une déconnexion |
| **Résultat** | femme connectée, données chargées |
| **Statut** | Disponible |

**Étapes**
1. **Connexion** : numéro de téléphone et mot de passe ; l'œil affiche ou masque le mot de passe.
2. « Se connecter » : l'API vérifie le mot de passe et renvoie une session valable 7 jours.
3. L'application passe par les portes (§3.1), puis charge en parallèle la grossesse, les conseils de la semaine, les vaccins, les rappels et les notifications, et démarre la synchronisation des notifications.

**Variantes et erreurs**

| Cas | Ce qui se passe |
|---|---|
| Mauvais mot de passe | bandeau « Identifiants invalides. » ; aucune déconnexion d'un autre appareil |
| Compte d'agent ou d'administrateur | message : ces comptes se connectent sur le site d'administration |
| Compte désactivé par l'équipe | connexion refusée |
| Plus de 10 essais en 15 minutes depuis la même adresse | refus temporaire ; aucun verrouillage du compte, pour qu'un tiers ne puisse pas bloquer le compte d'une femme exprès |
| « Mot de passe oublié ? » | une fenêtre explique que la réinitialisation depuis l'application n'est pas encore disponible et qu'il faut s'adresser à son agent ou à l'équipe (voir P-D02) |

### 4.3 P-B03 — Première connexion d'un compte créé pour elle

| | |
|---|---|
| **Acteur** | femme inscrite par son agent (P-A03) ou par l'équipe (P-D01) |
| **Déclencheur** | première connexion avec le mot de passe provisoire de 8 chiffres reçu de l'agent |
| **Résultat** | mot de passe personnel choisi, accord enregistré si besoin |
| **Statut** | Partiel : la capture de l'écran d'accord reste à fournir |

![Écran « Mot de passe » (le même écran sert au changement imposé)](captures/mobile/mobile-mot-de-passe.png)

**Étapes**
1. **Connexion** avec le téléphone et le mot de passe provisoire.
2. **Porte « Choisissez votre mot de passe »**, sans bouton retour : mot de passe actuel (le provisoire), nouveau mot de passe (« Au moins 6 caractères. »), confirmation, puis « Changer le mot de passe ». L'API renvoie une nouvelle session ; le compte n'est plus marqué « provisoire ».
3. **Porte « Vos données de santé »**, seulement si aucun accord n'est enregistré : c'est le cas d'un compte créé par l'équipe, car un agent enregistre l'accord au moment de l'inscription. Le texte explique quelles données sont traitées ; « J'accepte » enregistre l'accord.
4. Puis l'écran de la DDR ou l'accueil, selon qu'une grossesse existe. Si l'agent a saisi la DDR à l'inscription (avec l'accord de partage), la femme arrive directement à l'accueil.

**Variantes** : sur chacune des deux portes, « Se déconnecter » ferme la session ; la porte revient à la prochaine connexion.

### 4.4 P-B04 — Déclarer sa grossesse

| | |
|---|---|
| **Acteur** | bénéficiaire connectée, sans grossesse en cours |
| **Déclencheur** | porte après la connexion, ou Accueil › « Renseigner la date » |
| **Résultat** | grossesse créée ; âge, terme, calendrier des CPN et rappels calculés |
| **Statut** | Partiel : la date ne peut pas encore être corrigée depuis l'application, ni l'accouchement déclaré (les routes existent) |

![Écran « Date des dernières règles »](captures/mobile/mobile-ddr.png)

**Étapes**
1. « Indiquez le premier jour de vos dernières règles. » La femme choisit le jour dans le calendrier (en français ; au plus 44 semaines en arrière, jamais dans le futur).
2. L'encadré se met à jour aussitôt : âge de la grossesse (« 8 SA + 0 j ») et terme estimé (« Avec cette date, le terme est estimé au 6 août 2027. Votre professionnel de santé pourra l'ajuster après l'échographie. »).
3. « Enregistrer » envoie la date. L'API crée la grossesse et calcule la semaine, le trimestre, le terme (DDR + 280 jours) et les fenêtres des CPN.
4. L'accueil s'affiche avec la carte de grossesse.

**Variantes**
- « Plus tard » (en haut à droite) mène à l'accueil sans grossesse. L'accueil, l'onglet Cpn et le suivi proposent alors « Renseigner la date ». Ce choix n'est pas mémorisé : l'écran revient au prochain lancement.
- Une date d'aujourd'hui est envoyée comme l'instant présent, pas comme minuit UTC : sinon, juste après minuit au Niger, l'API la prendrait pour une date future.

### 4.5 P-B05 — Ouvrir l'application au quotidien

| | |
|---|---|
| **Acteur** | bénéficiaire connectée |
| **Déclencheur** | ouverture de l'application, ou retour dessus |
| **Résultat** | la femme voit en un coup d'œil où elle en est et ce qui l'attend |
| **Statut** | Disponible |

![Écran « Accueil »](captures/mobile/mobile-accueil.png)

**Étapes**
1. **Accueil**, de haut en bas : salutation et date ; carte de grossesse (« Vous êtes à 9 SA + 5 j », trimestre, progression, terme, taille du bébé) ; carte de l'assistant ; trois cases Bébé, Maman, Conseils ; **Prochaine CPN** et **Prochain vaccin** ; **Mes rappels** (les plus urgents, pastille « En retard ») avec « Tout voir » ; conseil du jour.
2. La cloche affiche le nombre de notifications non lues.
3. Tirer l'écran vers le bas recharge tout.
4. À chaque retour dans l'application, elle recharge la liste des langues et synchronise les notifications.

**Variantes** : sans grossesse, la carte de grossesse est remplacée par « Renseigner la date » ; sans rappel, la rubrique l'indique. En cas d'erreur réseau au premier chargement, un écran « Impossible de charger vos données » propose « Réessayer ».

### 4.6 P-B06 — Suivre sa grossesse semaine après semaine

| | |
|---|---|
| **Acteur** | bénéficiaire enceinte |
| **Déclencheur** | Accueil › case Bébé, Maman ou Conseils |
| **Résultat** | la femme comprend ce qui se passe cette semaine pour elle et son bébé |
| **Statut** | Disponible |

![Onglet « Bébé »](captures/mobile/mobile-suivi-bebe.png)

![Onglet « Maman »](captures/mobile/mobile-suivi-maman.png)

**Étapes**
1. L'écran s'ouvre sur l'onglet choisi ; on passe de l'un à l'autre en touchant les onglets.
2. **Bébé** : semaine, comparaison (« De la taille d'une cerise »), poids et taille moyens, développement de la semaine.
3. **Maman** : anneau de progression (trimestre, semaine, pourcentage), changements de la semaine.
4. **Conseils** : conseils publiés par l'équipe pour cette semaine, dans la langue choisie (en français à défaut de traduction).
5. Chaque bloc a un bouton **Écouter**.

**Règle** : la semaine vient de l'API (calculée à partir de la DDR) ; les textes Bébé et Maman sont dans l'application, les conseils viennent de l'API.

### 4.7 P-B07 — Suivre ses consultations prénatales

| | |
|---|---|
| **Acteur** | bénéficiaire enceinte |
| **Déclencheur** | onglet « Cpn », un rappel, ou une notification de rappel |
| **Résultat** | la femme sait quand aller en consultation, quoi apporter, et note les consultations faites |
| **Statut** | Disponible |

![Écran « Calendrier des CPN »](captures/mobile/mobile-cpn.png)

**Étapes**
1. Bilan en haut (« 8 consultations recommandées · 1 effectuée »).
2. Frise des CPN 1 à 8, chacune avec sa période et son état : **Effectuée**, **Prochaine** (mise en avant), **en retard**, ou à venir (« À partir du… »).
3. Toucher une carte ouvre son détail : examens et soins, ce qu'il faut apporter, bouton d'écoute.
4. « Marquer comme effectuée » : la date est enregistrée ; l'état, le bilan et les rappels se mettent à jour.

**Variantes** : sans DDR, l'écran propose « Renseigner la date ». Une CPN en retard apparaît aussi dans les rappels de l'accueil et reçoit une notification de retard (P-T02). Si la femme partage son suivi, elle apparaît aussi dans la liste « À relancer » de son agent.

**Règle** : le calendrier (huit contacts, dont un après l'accouchement) suit la DSRSE ; il est modifiable dans l'admin web, sur décision de la DSRSE seulement.

### 4.8 P-B08 — Enregistrer ses propres vaccins

| | |
|---|---|
| **Acteur** | bénéficiaire |
| **Déclencheur** | onglet « Vaccin » |
| **Résultat** | doses du vaccin antitétanique (Td) de la maman notées |
| **Statut** | Disponible |

![Écran « Mes vaccins »](captures/mobile/mobile-vaccins.png)

**Étapes**
1. Compteurs **Effectué** et **À suivre**, puis la liste des doses de Td avec leur moment et leur état.
2. Toucher une dose à venir (« Touchez pour enregistrer la dose ») ouvre un calendrier ; la femme choisit le jour où elle l'a reçue.
3. La dose passe à **Effectué**, avec sa date.

**Variantes** : en cas d'erreur réseau, « Réessayer ». Les vaccins des enfants sont dans la fiche de chaque enfant (P-B09).

### 4.9 P-B09 — Ajouter un enfant et suivre ses vaccins

| | |
|---|---|
| **Acteur** | bénéficiaire mère |
| **Déclencheur** | Plus › Mon suivi › Mes enfants ; un rappel ou une notification de vaccin |
| **Résultat** | enfant enregistré, carnet de vaccination calculé et tenu à jour, rappels créés |
| **Statut** | Disponible |

![Écran « Mes enfants » sans enfant](captures/mobile/mobile-enfants-vide.png)

![Formulaire « Ajouter un enfant »](captures/mobile/mobile-ajout-enfant.png)

![Fiche d'un enfant avec son calendrier vaccinal](captures/mobile/mobile-fiche-enfant.png)

**Étapes**
1. **Mes enfants** vide : « Aucun enfant enregistré », bouton « Ajouter un enfant ».
2. **Ajouter un enfant** : prénom, date de naissance, sexe (facultatif), poids de naissance en grammes (facultatif), puis « Ajouter ».
3. La liste montre l'enfant (« 4 mois · né le 1 août 2026 ») ; le toucher ouvre sa **fiche**.
4. **Fiche** : âge, poids, barre de progression (« 6 vaccins reçus sur 20 · 10 en retard »), puis le carnet : chaque vaccin avec son moment (« À la naissance », « 6 semaines ») et son état. Les dates prévues sont calculées par l'API à partir de la date de naissance.
5. Toucher un vaccin non reçu enregistre la dose à la date choisie. Les rappels de l'accueil sont recalculés.

**Variantes**

| Cas | Ce qui se passe |
|---|---|
| Dose saisie par erreur | « Annuler » puis « Annuler ce vaccin ? » : la dose est retirée |
| Corriger l'enfant | menu ⋮ › « Modifier » : même formulaire, rempli |
| Supprimer l'enfant | menu ⋮ › « Supprimer », avec confirmation : l'enfant et toutes ses doses sont effacés, les rappels rechargés |
| Date de naissance future, poids hors de 300 à 7 000 g | refus de l'API, message sous le champ |

### 4.10 P-B10 — Chronométrer ses contractions

| | |
|---|---|
| **Acteur** | bénéficiaire en fin de grossesse |
| **Déclencheur** | onglet « Contraction » |
| **Résultat** | durées et intervalles mesurés, séance enregistrée |
| **Statut** | Partiel : la séance est enregistrée, mais l'historique des séances n'est pas affiché dans l'application (la route existe) |

![Écran « Contractions »](captures/mobile/mobile-contractions.png)

**Étapes**
1. État « Prêt à commencer » ; le bouton ⓘ explique l'usage.
2. « Commencer une contraction » démarre le chronomètre ; le bouton devient « Terminer la contraction ». La femme recommence à chaque contraction.
3. L'écran calcule en continu la durée de la contraction en cours, le temps depuis le début, l'intervalle moyen et la durée moyenne.
4. « Terminer » enregistre la séance (début, fin, liste des contractions) ; « Réinitialiser » repart de zéro.

**Variantes** : le chronomètre fonctionne sans réseau, seul l'enregistrement final en a besoin. « Signaler un signe inquiétant » ouvre le signalement (P-B11). L'écran rappelle que les mesures sont indicatives et ne remplacent pas l'avis d'un professionnel.

### 4.11 P-B11 — Signaler un signe de danger

| | |
|---|---|
| **Acteur** | bénéficiaire qui ressent un signe inquiétant, pour elle ou son nouveau-né |
| **Déclencheur** | Menu › Signes de danger ; Menu › Urgence ; Plus › Santé & assistance ; onglet Contraction ; assistant (question qui évoque un danger) |
| **Résultat** | alerte transmise à son agent (ou à l'équipe), avec un message vocal facultatif ; la femme est orientée vers le centre de santé |
| **Statut** | Partiel : la femme ne voit pas la liste de ses alertes dans l'application (la route existe), seulement les notifications de suivi |

![Écran « Signes de danger »](captures/mobile/mobile-signes-danger.png)

![Écran « Signaler un signe »](captures/mobile/mobile-signaler.png)

**Étapes**
1. **Signes de danger** : encadré rouge « Un de ces signes ? N'attendez pas. Allez tout de suite au centre de santé le plus proche… », bouton « Signaler un signe à mon agent », puis les signes illustrés **pendant la grossesse** et **chez le nouveau-né**, avec « Écouter ».
2. **Signaler un signe** : « Quel signe ressentez-vous ? », un seul choix parmi neuf (saignement vaginal, forte fièvre, maux de tête sévères, vision trouble, douleur abdominale intense, absence de mouvements du bébé, perte de liquide, convulsions, autre signe).
3. Facultatif : des précisions écrites (1 000 caractères), et/ou un **message vocal** dans sa langue (« Enregistrer un message vocal »).
4. « Signaler » (grisé tant qu'aucun signe n'est choisi) envoie d'abord l'alerte, puis le message vocal.
5. L'API attribue l'alerte à l'agent de la femme ; l'alerte apparaît dans l'espace de l'agent et dans l'admin web (P-A05, P-D03).
6. À chaque changement de statut (en cours, traitée), la femme reçoit une notification (P-T01).

**Variantes**

| Cas | Ce qui se passe |
|---|---|
| Le message vocal échoue (réseau, format) | l'alerte est quand même partie ; l'écran le dit |
| La femme n'a pas d'agent | l'alerte est traitée par l'équipe dans l'admin web |
| Plus de 20 messages vocaux par heure | le vocal est refusé, l'alerte reste envoyée |

**Fenêtre « Urgence / Besoin d'aide »** (Menu ☰) : ce qu'il faut faire tout de suite (« Saignement, convulsions, forte fièvre, maux de tête violents, bébé qui ne bouge plus : allez tout de suite au centre de santé le plus proche, sans attendre. »), un accès à « Signes de danger et signaler à mon agent », et le nom de son agent avec « Copier le numéro ». Sans agent : « Aucun agent communautaire ne vous suit encore. Rapprochez-vous de votre centre de santé. »

### 4.12 P-B12 — Poser une question à l'assistant santé

| | |
|---|---|
| **Acteur** | bénéficiaire |
| **Déclencheur** | Accueil › carte « Une question sur votre santé ? » ; Plus › Mon suivi › Assistant santé |
| **Résultat** | une réponse validée par l'équipe, lue à voix haute si elle le souhaite ; ou une orientation vers son agent |
| **Statut** | Disponible |

![Écran « Assistant santé »](captures/mobile/mobile-assistant.png)

**Étapes**
1. L'écran présente l'assistant (« Je réponds avec des conseils validés par des professionnels de santé. Je ne remplace pas une consultation… ») et des **questions fréquentes** à toucher.
2. La femme touche une question, ou écrit la sienne (3 à 500 caractères).
3. L'API cherche la réponse validée la plus proche, dans la langue choisie. L'assistant n'écrit jamais de texte lui-même.
4. La réponse s'affiche comme un message ; si la lecture automatique est active, elle est lue avec la voix de la langue. Un pouce permet de dire si elle était utile.

**Variantes**

| Cas | Ce qui se passe |
|---|---|
| Question qui évoque un signe de danger | encadré rouge avec le message de danger et « Signaler ce signe à mon agent », quelle que soit la réponse |
| Aucune réponse assez proche | message qui oriente vers l'agent ou le centre de santé, avec des suggestions |
| La femme préfère parler | le micro enregistre un **message vocal pour son agent** (« Envoyer à mon agent ») ; l'assistant ne l'écoute pas. Sans agent, il va à l'équipe |
| Plus de 30 questions en 10 minutes | refus temporaire |

**Règle** : la question est enregistrée sans aucun lien avec le compte, pour améliorer les réponses ; la femme ne peut donc pas être retrouvée à partir de ses questions.

### 4.13 P-B13 — Choisir, suivre et arrêter une méthode de planification familiale

| | |
|---|---|
| **Acteur** | bénéficiaire |
| **Déclencheur** | Plus › Mon suivi › Planification familiale ; rappel PF |
| **Résultat** | méthode suivie, rappels de renouvellement ou de prise quotidienne |
| **Statut** | Disponible |

![Écran « Planification familiale »](captures/mobile/mobile-planification.png)

![Fiche d'une méthode](captures/mobile/mobile-methode.png)

**Étapes**
1. Sans méthode suivie : un encadré explique comment recevoir ses rappels, puis le catalogue par catégorie (**Longue durée**, **Courte durée**), chaque méthode avec une pastille d'efficacité.
2. **Fiche d'une méthode** : description, pastilles (efficacité, durée, hormonale ou non), durée de protection, **Avantages**, **Effets possibles**, et « Demandez conseil à un agent de santé avant de commencer ou d'arrêter une méthode. »
3. « J'utilise cette méthode » : la femme indique la date de début (et, pour la pilule, l'heure du rappel quotidien).
4. L'écran affiche la carte **Ma méthode** avec la prochaine échéance (renouvellement, fin de protection) ou l'heure de la pilule.

**Variantes**

| Action | Ce qui se passe |
|---|---|
| Renouveler (injection faite, nouvelle plaquette, implant remplacé) | la date est notée, l'échéance suivante recalculée |
| « Changer l'heure » | l'heure du rappel est modifiée |
| « J'arrête » puis « Confirmer l'arrêt » | date et raison (facultative) ; la méthode passe dans l'historique |
| Commencer une autre méthode | la précédente est arrêtée automatiquement (« Changement de méthode ») |
| « Méthodes précédentes » | historique des méthodes suivies |
| Renouveler une méthode qui ne se renouvelle pas | refus de l'API (« Cette méthode ne se renouvelle pas. ») |

### 4.14 P-B14 — Recevoir et consulter ses rappels et notifications

| | |
|---|---|
| **Acteur** | bénéficiaire |
| **Déclencheur** | une notification sur le téléphone ; la cloche ; « Tout voir » des rappels |
| **Résultat** | la femme sait ce qu'elle doit faire et ouvre directement l'écran concerné |
| **Statut** | Partiel : sur iOS, pas de récupération en arrière-plan (seulement à l'ouverture) |

![Écran « Mes rappels »](captures/mobile/mobile-rappels.png)

![Écran « Notifications »](captures/mobile/mobile-notifications.png)

**Deux notions à distinguer**
- Les **rappels** sont calculés à la demande : tout ce qui est en retard ou à venir dans les 60 jours (CPN, PF, vaccins des enfants). Ils ne sont pas stockés.
- Les **notifications** sont des messages stockés par l'API : rappels envoyés par la tâche de 07:00 et 17:00, suivi d'une alerte, message de l'équipe, nouveau conseil. Elles sont gardées 90 jours.

**Étapes**
1. La notification apparaît dans la barre du téléphone : l'application synchronise à l'ouverture, toutes les 5 minutes quand elle est ouverte, et environ toutes les 15 minutes en arrière-plan sur Android.
2. **Notifications** (cloche) : les plus récentes d'abord, les non lues sur fond rose ; chacune a un haut-parleur.
3. Toucher une notification la marque comme lue et ouvre l'écran lié (fiche de l'enfant, planification, CPN, conseils). « Tout lire » marque tout comme lu.
4. **Mes rappels** : les rappels groupés, **En retard** d'abord ; toucher un rappel ouvre l'écran concerné. Sans rappel : « Rien à prévoir ».

**Variantes** : l'interrupteur « Rappels sur le téléphone » (Plus › Mon compte) coupe les rappels ; la tâche planifiée n'en crée plus pour elle, et les conseils publiés ne lui sont plus notifiés. Les messages de l'équipe et le suivi des alertes continuent d'arriver.

### 4.15 P-B15 — Consulter les fiches de nutrition

| | |
|---|---|
| **Acteur** | bénéficiaire |
| **Déclencheur** | Plus › Mon suivi › Nutrition |
| **Résultat** | conseils alimentaires adaptés à sa situation et à l'âge de ses enfants |
| **Statut** | Disponible |

![Écran « Nutrition »](captures/mobile/mobile-nutrition.png)

**Étapes**
1. Onglet **Pour moi** : des groupes selon sa situation (« Grossesse · 9 semaines », « Allaitement » si un enfant a moins de 2 ans, une rubrique par enfant selon son âge).
2. Toucher une fiche la déplie : aliments conseillés, aliments à éviter, bouton d'écoute dans la langue de la fiche.
3. Onglet **Toutes les fiches** : par période.

**Variantes** : sans grossesse ni enfant, « Rien de personnalisé pour l'instant ». Le sélecteur « FR » change la langue des fiches.

### 4.16 P-B16 — Choisir sa langue et écouter les textes

| | |
|---|---|
| **Acteur** | bénéficiaire, en particulier celle qui lit peu ou pas le français |
| **Déclencheur** | Menu › Langue ; Plus › Paramètres › Langue ; bouton « FR » des écrans de contenu |
| **Résultat** | contenus affichés et lus dans sa langue quand ils sont traduits |
| **Statut** | Partiel : la plateforme est prête, les traductions et les voix en haoussa et en zarma restent à produire par l'équipe |

**Étapes**
1. Fenêtre « Langue des contenus et de la lecture » : Français, Hausa, Zarma. Une langue que l'équipe n'a pas encore activée est marquée « (bientôt) » et ne se choisit pas.
2. Le choix vaut pour toute l'application et reste enregistré sur le téléphone. Les conseils, la nutrition, l'assistant et les explications des écrans sont rechargés dans la nouvelle langue.
3. Les boutons **Écouter** lisent chaque texte avec la voix de sa langue ; un seul texte est lu à la fois.
4. Le **haut-parleur** de l'en-tête de chaque onglet joue « Comment ça marche ? » : d'abord la vraie voix enregistrée par l'équipe, téléchargée une fois puis gardée sur le téléphone ; à défaut, la voix de synthèse du téléphone lit le texte.

**Règle** : l'interface (boutons, titres) reste en français ; seuls les contenus changent de langue. Un contenu non traduit est affiché et lu en français.

### 4.17 P-B17 — Gérer son profil et le partage avec son agent

| | |
|---|---|
| **Acteur** | bénéficiaire |
| **Déclencheur** | Plus › Mon compte › Mes informations ; Plus › Paramètres › Confidentialité |
| **Résultat** | informations à jour ; partage accordé ou retiré, et noté |
| **Statut** | Disponible |

![Écran « Mes informations »](captures/mobile/mobile-profil.png)

![Écran « Confidentialité »](captures/mobile/mobile-confidentialite.png)

**Étapes**
1. **Mes informations** : nom, téléphone (affiché, non modifiable : c'est son identifiant), e-mail facultatif, date de naissance facultative ; « Enregistrer ».
2. **Mon agent communautaire** : son nom et son téléphone, ou « Aucun agent ne vous suit pour l'instant. »
3. **Confidentialité** : l'interrupteur « Partager mon suivi avec <nom de l'agent> ». Le texte explique ce que l'agent verra (semaine de grossesse, méthode de PF, rendez-vous) et ce qu'il ne verra jamais (notes, contractions).
4. Activer le partage l'enregistre tout de suite, et l'API l'ajoute au journal des accords.
5. Le retirer demande une confirmation qui explique ce que l'agent ne verra plus.

**Variantes** : changer d'e-mail fait apparaître le champ « Mot de passe actuel », obligatoire dans ce cas. Effacer la date de naissance (croix) l'efface vraiment côté serveur.

### 4.18 P-B18 — Supprimer son compte

| | |
|---|---|
| **Acteur** | bénéficiaire |
| **Déclencheur** | Plus › Paramètres › Confidentialité › « Supprimer mon compte et mes données » ; ou demande par le site (`/suppression-compte`) |
| **Résultat** | compte et toutes ses données effacés |
| **Statut** | Disponible |

**Étapes**
1. La femme saisit son mot de passe.
2. Une seconde confirmation : « J'ai compris, je veux tout supprimer ».
3. L'API efface le compte, la grossesse, les CPN, les enfants, les vaccins, la contraception, les contractions, les alertes, les notifications, les suivis de l'agent et les messages vocaux (fichiers compris).
4. L'application revient à l'écran de bienvenue.

**Règles** : le journal d'audit garde la trace des actions de l'équipe sur ce compte (2 ans), sans données de santé. Une donnée effacée disparaît des sauvegardes au fil de leur rotation. Une femme qui n'a plus accès à l'application peut demander la suppression par la page du site ou à l'équipe (P-D02).

### 4.19 P-B19 — Changer son mot de passe, son thème, se déconnecter

| Parcours | Chemin | Résultat | Statut |
|---|---|---|---|
| Changer son mot de passe | Plus › Mon compte › Mot de passe | nouvelle session ; **tous ses autres appareils sont déconnectés** | Disponible |
| Changer l'apparence | Menu › Apparence ; Plus › Paramètres › Apparence | clair, sombre ou celui du téléphone, appliqué aussitôt et gardé | Disponible |
| Se déconnecter | Plus › « Se déconnecter », avec confirmation | retour à l'écran de bienvenue ; aucune donnée de la session ne reste en mémoire, les notifications s'arrêtent | Disponible |

---

## 5. Parcours de l'agent communautaire

L'espace agent est pensé pour le **téléphone** : listes en cartes, bouton « Appeler » sur chaque femme, menu ☰ (Accueil, À relancer, Mes bénéficiaires, Inscrire une femme, Mes alertes, Messages vocaux). Deux règles valent pour tous ses parcours :
- l'agent ne voit **que les femmes qui lui sont rattachées** ;
- il ne voit leur **suivi de santé** que si elles ont **accepté le partage**. Sinon, il ne voit que leur identité et leurs alertes.

![Menu de l'espace agent](captures/web/agent-menu.png)

### 5.1 P-A01 — Activer son compte et se connecter

| | |
|---|---|
| **Acteur** | agent dont le compte vient d'être créé par l'équipe (P-D01) |
| **Déclencheur** | e-mail d'invitation |
| **Résultat** | mot de passe choisi ; agent connecté à son espace |
| **Statut** | Disponible |

![Écran « Code de vérification »](captures/web/web-code.png)

**Étapes**
1. L'agent ouvre le lien de l'e-mail (`/definir-mot-de-passe#…`, valable 72 heures). La page lit le jeton puis l'efface de l'adresse.
2. Il choisit son mot de passe. La page lui indique de se connecter sur le site d'administration.
3. **Connexion** : e-mail (ou téléphone) et mot de passe.
4. **Code de vérification** : un code à 6 chiffres arrive par e-mail ; l'écran montre l'adresse masquée et la durée de validité (10 minutes).
5. Le bon code ouvre la session (12 heures, gardée dans l'onglet seulement) et l'**accueil de l'espace agent**.

**Variantes**

| Cas | Ce qui se passe |
|---|---|
| Code pas reçu | « Renvoyer le code », possible après 60 secondes, 5 fois au plus |
| 5 codes faux | il faut recommencer la connexion |
| Lien d'invitation expiré | l'équipe renvoie un lien (P-D02) |
| Mot de passe oublié | « Mot de passe oublié » : lien valable 30 minutes, même message que le compte existe ou non |
| Onglet fermé | la session disparaît ; il faut se reconnecter |
| Ancien agent sans e-mail | connexion par téléphone et mot de passe, sans code (cas à faire disparaître) |

### 5.2 P-A02 — Commencer sa journée

| | |
|---|---|
| **Acteur** | agent connecté |
| **Déclencheur** | ouverture de l'espace |
| **Résultat** | l'agent sait qui appeler en priorité |
| **Statut** | Disponible |

![Accueil de l'espace agent](captures/web/agent-accueil.png)

![Écran « À relancer »](captures/web/agent-a-relancer.png)

**Étapes**
1. **Accueil** : un bandeau rouge s'il y a des alertes nouvelles ; quatre chiffres (bénéficiaires, partage du suivi, alertes nouvelles, alertes en cours) ; **À faire cette semaine** : les rendez-vous des 7 prochains jours des femmes qui partagent leur suivi, avec « Appeler ».
2. **À relancer** : une carte par femme à recontacter, avec ses alertes ouvertes, ses rendez-vous **en retard** (« Vaccin · BCG — Awa — en retard de 75 jours ») et la date du dernier contact noté (« Jamais contactée »).
3. « Appeler » ouvre le téléphone ; le nom ouvre la fiche (P-A04).

**Règle** : une femme qui ne partage pas son suivi n'apparaît dans « À relancer » que pour ses alertes, jamais pour ses rendez-vous.

### 5.3 P-A03 — Inscrire une femme sur le terrain

| | |
|---|---|
| **Acteur** | agent, en visite |
| **Déclencheur** | une femme sans smartphone, ou qui ne sait pas s'inscrire seule |
| **Résultat** | compte créé et rattaché à l'agent, accord recueilli et noté, mot de passe provisoire remis |
| **Statut** | Disponible |

![Écran « Inscrire une femme »](captures/web/agent-inscrire.png)

**Étapes**
1. Menu › **Inscrire une femme** (ou « Inscrire une femme » sur Mes bénéficiaires).
2. **Identité** : nom, téléphone, date de naissance, zone (ou secteur en texte libre).
3. **Son accord** : la case « Elle accepte d'être inscrite » est obligatoire. L'agent précise comment il a été recueilli : **oral**, ou **écrit** avec la référence de la fiche signée.
4. **Partage** : une seconde case, facultative. La DDR n'est demandée que si la femme est enceinte **et** accepte le partage.
5. À l'envoi, l'écran affiche **une seule fois** un mot de passe provisoire de 8 chiffres, que l'agent remet à la femme.
6. La femme installe l'application et se connecte : elle choisit son mot de passe (P-B03), puis arrive à l'accueil (ou à la DDR si elle n'a pas été saisie).

**Variantes**

| Cas | Ce qui se passe |
|---|---|
| Numéro déjà inscrit | refus : l'agent ne reprend jamais un compte existant ; seul l'administrateur peut réaffecter une femme (P-D02) |
| DDR saisie sans accord de partage | refus de l'API |
| Mot de passe provisoire perdu | l'équipe en génère un nouveau (P-D02) |

**Règle** : l'accord d'inscription et, s'il est donné, l'accord de partage sont ajoutés au journal des accords de la femme, avec le mode de recueil et le nom de l'agent. L'inscription est inscrite au journal d'audit.

### 5.4 P-A04 — Suivre une bénéficiaire et noter un contact

| | |
|---|---|
| **Acteur** | agent |
| **Déclencheur** | Mes bénéficiaires, À relancer, Accueil |
| **Résultat** | l'agent connaît la situation de la femme et garde une trace de ses contacts |
| **Statut** | Disponible |

![Écran « Mes bénéficiaires »](captures/web/agent-beneficiaires.png)

![Fiche d'une bénéficiaire dans l'espace agent](captures/web/agent-fiche.png)

**Étapes**
1. **Mes bénéficiaires** : recherche par nom ou téléphone ; une carte par femme avec ses pastilles (« 1 alerte », « Enceinte · 21 SA », méthode PF et prochaine échéance, ou « Suivi non partagé »).
2. **Fiche** : identité, « Appeler », **Son suivi** et **Prochains rendez-vous** (seulement si elle partage), ses alertes avec « Traiter », l'historique des suivis.
3. « **+ Noter un suivi** » : type (Appel, Visite à domicile, Orientation vers un centre, Autre), date, note et, pour une orientation, le lieu.
4. Le suivi apparaît dans l'historique ; la date du dernier contact est mise à jour dans « À relancer ».

**Règle** : chaque ouverture d'une fiche est inscrite au journal d'audit. Les notes de l'agent ne sont jamais visibles par la femme ni exportées.

### 5.5 P-A05 — Traiter une alerte

| | |
|---|---|
| **Acteur** | agent destinataire de l'alerte |
| **Déclencheur** | bandeau de l'accueil, Mes alertes, fiche de la femme |
| **Résultat** | la femme est rappelée, orientée ; l'alerte est traitée et la femme en est informée |
| **Statut** | Disponible |

![Écran « Mes alertes » de l'espace agent](captures/web/agent-alertes.png)

**Étapes**
1. **Mes alertes**, onglet **Nouvelles** : chaque carte montre le signe, la date, les détails écrits, le message vocal s'il existe, et les boutons « Appeler » et « Traiter ».
2. L'agent écoute le message vocal (P-A06) et appelle la femme.
3. « Traiter » : il choisit le statut (**En cours** ou **Traitée**) et écrit une note de suivi.
4. La femme reçoit une notification à chaque changement de statut. Le délai de prise en charge est compté dans les indicateurs.

```mermaid
stateDiagram-v2
  [*] --> Nouvelle: la femme signale
  Nouvelle --> EnCours: l'agent ou l'équipe la prend en charge
  Nouvelle --> Traitee
  EnCours --> Traitee: suivi terminé
  Traitee --> EnCours: réouverte
  Nouvelle: Nouvelle
  EnCours: En cours
  Traitee: Traitée
```

**Règle** : si la femme est réaffectée à un autre agent, ses alertes ouvertes la suivent chez le nouvel agent.

### 5.6 P-A06 — Écouter les messages vocaux

| | |
|---|---|
| **Acteur** | agent |
| **Déclencheur** | Menu › Messages vocaux ; carte d'une alerte |
| **Résultat** | message écouté, femme rappelée |
| **Statut** | Disponible |

**Étapes**
1. **Messages vocaux** : les messages des bénéficiaires, avec leur origine (« Alerte : <signe> » ou assistant) et leur état (**Nouveau**, **Écouté**).
2. « Écouter » : le site demande un lien d'écoute valable 5 minutes, puis lit l'audio. Le message passe à **Écouté** ; l'écoute est inscrite au journal.
3. L'agent rappelle la femme.

**Règle** : un message vocal va à l'agent de la femme au moment de l'envoi. Si la femme change d'agent avant qu'il soit écouté, il suit la femme.

---

## 6. Parcours de l'administrateur

L'administrateur se connecte comme l'agent (P-A01), avec son e-mail. Il gère la plateforme mais **ne voit jamais le suivi de santé d'une femme** : la fiche d'un compte n'en donne que des nombres.

### 6.1 P-D01 — Créer un compte

| | |
|---|---|
| **Acteur** | administrateur |
| **Déclencheur** | Utilisatrices › « Nouveau compte » ; Agents › « Nouvel agent » |
| **Résultat** | compte créé ; invitation envoyée, ou mot de passe provisoire remis |
| **Statut** | Disponible |

![Fenêtre « Nouveau compte »](captures/web/admin-creer-compte.png)

**Étapes**
1. **Type de compte** : bénéficiaire, agent communautaire ou administrateur.
2. Nom, téléphone, e-mail (obligatoire pour un agent ou un administrateur), lieu de résidence et, pour une bénéficiaire, son agent.
3. « Créer » :
   - **avec un e-mail** : la personne reçoit une invitation valable 72 heures ; la fenêtre affiche « Lien envoyé à … » et aucun mot de passe ;
   - **sans e-mail** (bénéficiaire), ou si l'e-mail n'a pas pu partir : la fenêtre affiche **une seule fois** un mot de passe provisoire de 8 chiffres.
4. La personne suit P-A01 (agent, administrateur) ou P-B03 (bénéficiaire). Une bénéficiaire créée par l'équipe verra l'écran d'accord à sa première connexion.

**Variantes** : numéro ou e-mail déjà pris, e-mail manquant pour un agent : message sous le champ.

### 6.2 P-D02 — Gérer un compte existant

| | |
|---|---|
| **Acteur** | administrateur |
| **Déclencheur** | Utilisatrices › une ligne ; Agents |
| **Statut** | Disponible |

![Fiche d'une utilisatrice dans l'admin web](captures/web/admin-fiche-utilisatrice.png)

| Besoin | Où | Effet |
|---|---|---|
| Rattacher une femme sans agent | Agents › « Utilisatrices sans agent » › « Affecter à » | enregistré tout de suite ; ses alertes ouvertes passent au nouvel agent |
| Changer d'agent | Fiche › Gestion du compte › Agent communautaire | idem |
| Une femme a oublié son mot de passe | Fiche › « Réinitialiser le mot de passe » (sans e-mail) ou « Envoyer un lien » (avec e-mail) | mot de passe provisoire affiché une fois, ou lien envoyé ; toutes ses sessions sont fermées (pour le provisoire) |
| Désactiver un compte | Fiche › décocher « Compte actif » | déconnecté immédiatement de tous ses appareils |
| Changer le rôle ou l'e-mail | Fiche › Gestion du compte | promouvoir en agent ou administrateur exige un e-mail ; un administrateur ne peut pas retirer ses propres droits |
| Supprimer un compte | Fiche › « Supprimer le compte », avec confirmation | même suppression complète que depuis l'application |
| Voir l'historique d'un compte | Fiche › « Voir l'historique de ce compte (journal) » | journal d'audit filtré sur ce compte |

**Règles** : l'administrateur ne peut pas modifier le partage avec l'agent : seule la femme le décide. La fiche montre le journal des accords et un résumé chiffré (grossesse en cours oui ou non, nombre d'enfants, de vaccinations, d'alertes). Ouvrir la fiche et chaque modification sont journalisés.

### 6.3 P-D03 — Superviser les alertes

| | |
|---|---|
| **Acteur** | administrateur |
| **Déclencheur** | bandeau « alertes à traiter » du tableau de bord ; menu Alertes |
| **Résultat** | aucune alerte oubliée, en particulier celles des femmes sans agent |
| **Statut** | Disponible |

![Écran « Alertes » de l'admin web](captures/web/admin-alertes.png)

**Étapes**
1. **Tableau de bord** : bandeaux « 2 alertes à traiter », « 1 utilisatrice sans agent communautaire ».
2. **Alertes**, onglet **Nouvelles** : date, femme et téléphone, signe, agent (« Aucun » si elle n'en a pas), statut.
3. Une ligne ouvre le détail, avec le message vocal éventuel et le même formulaire que l'agent (statut, note).
4. La femme est notifiée ; s'il manque un agent, l'administrateur la rattache (P-D02).

### 6.4 P-D04 — Mettre à jour et traduire les contenus

| | |
|---|---|
| **Acteur** | administrateur (contenu médical : sur décision de la DSRSE) |
| **Déclencheur** | menu Contenus : conseils, méthodes PF, nutrition, calendrier vaccinal, étapes CPN, questions-réponses de l'assistant |
| **Résultat** | l'application affiche le nouveau contenu sans nouvelle version |
| **Statut** | Disponible |

![Écran « Conseils »](captures/web/admin-conseils.png)

**Étapes**
1. Filtrer, rechercher ; « Ajouter » ou toucher une ligne ouvre le formulaire.
2. Remplir, puis enregistrer. Les erreurs s'affichent sous les champs.
3. **Traduire** (conseils, nutrition) : crée la version haoussa ou zarma. Pour les questions-réponses de l'assistant, la traduction se fait dans les sections « Traduction » du formulaire.
4. **Publier un conseil** : il est envoyé une seule fois en notification aux bénéficiaires concernées (toutes, ou seulement celles dont la semaine de grossesse est dans sa fenêtre). Seuls les conseils en français sont notifiés pour l'instant, et pas aux femmes qui ont coupé leurs rappels.

**Règle** : le calendrier vaccinal et les étapes CPN sont des décisions médicales ; on ne les change que sur décision écrite de la DSRSE.

### 6.5 P-D05 — Enregistrer les explications vocales des écrans

| | |
|---|---|
| **Acteur** | administrateur, avec une personne qui parle la langue |
| **Déclencheur** | menu « Explications des écrans » |
| **Résultat** | chaque onglet de l'application s'explique avec une vraie voix en haoussa et en zarma |
| **Statut** | Disponible (les enregistrements restent à faire) |

![Écran « Explications des écrans »](captures/web/admin-explications.png)

**Étapes**
1. Choisir la langue (Hausa ou Zarma) ; l'avancement s'affiche (« 0 écran sur 6 traduit et publié… »).
2. Pour chaque écran : lire « Ce que montre l'écran » et le texte français de référence.
3. « Enregistrer la voix » avec le micro de l'ordinateur (2 min 40 au plus), ou choisir un fichier venant d'un téléphone. Le navigateur convertit l'audio dans un format lisible par tous les téléphones Android.
4. Écouter, puis cocher « Publier » une fois l'enregistrement validé par une personne qui parle la langue.
5. Dans l'application, le haut-parleur de l'onglet joue cette voix (P-B16). Avant publication, il lit le français.

### 6.6 P-D06 — Améliorer l'assistant santé

| | |
|---|---|
| **Acteur** | administrateur |
| **Déclencheur** | menu Assistant |
| **Résultat** | plus de questions trouvent une bonne réponse, dans plus de langues |
| **Statut** | Disponible |

![Écran « Assistant »](captures/web/admin-assistant.png)

**Étapes**
1. Lire les **statistiques** sur 30 jours (questions, part avec réponse, signes de danger détectés, avis).
2. Parcourir les **questions récentes** sans réponse : elles indiquent quelles questions-réponses ajouter.
3. Ajouter ou compléter une question-réponse (P-D04), avec ses variantes et ses traductions.
4. **Essayer l'assistant** : poser la question comme une femme et vérifier la réponse choisie.
5. **Langues et voix** : activer une langue quand elle a assez de questions-réponses traduites, régler les messages, les mots de danger supplémentaires, la voix et la vitesse de lecture.

### 6.7 P-D07 — Envoyer un message aux bénéficiaires

| | |
|---|---|
| **Acteur** | administrateur |
| **Déclencheur** | menu Messages |
| **Résultat** | une notification arrive sur le téléphone des femmes choisies |
| **Statut** | Disponible |

![Écran « Messages »](captures/web/admin-messages.png)

**Étapes**
1. Titre et message (500 caractères au plus). L'écran rappelle : « Pas d'information personnelle ni médicale : le message est le même pour toutes. »
2. Destinataires : toutes, celles d'une zone (sous-zones comprises), ou celles d'un agent.
3. Confirmation, puis « Message envoyé à N bénéficiaires ».
4. Chaque femme reçoit une notification « message » (P-B14). L'historique des 90 derniers jours reste visible.

### 6.8 P-D08 — Organiser les zones

| | |
|---|---|
| **Acteur** | administrateur |
| **Déclencheur** | menu Zones |
| **Résultat** | arbre région › département › commune › quartier (et structures de santé) à jour |
| **Statut** | Disponible |

![Écran « Zones »](captures/web/admin-zones.png)

**Étapes**
1. « + Nouvelle région », puis « + Sous-zone » à chaque niveau.
2. « Modifier » : nom, type, code DHIS2, parent. Renommer ou déplacer une zone réécrit le secteur affiché de tous les comptes qui en dépendent.
3. « Désactiver » : la zone et ses sous-zones ne sont plus proposées.
4. « Supprimer » : seulement une zone vide (sans sous-zone ni compte).

**Règle** : une structure de santé est une feuille de l'arbre ; aucun compte ne peut y être rattaché.

### 6.9 P-D09 — Produire les indicateurs et les exports

| | |
|---|---|
| **Acteur** | administrateur |
| **Déclencheur** | menu Indicateurs ; rapport mensuel |
| **Résultat** | indicateurs à l'écran, fichiers CSV, fichier ADX pour le DHIS2 |
| **Statut** | Partiel : l'export DHIS2 attend les codes du ministère |

![Écran « Indicateurs »](captures/web/admin-indicateurs.png)

**Étapes**
1. Choisir la période (raccourcis ou dates), et au besoin un agent, une zone ou un secteur. Les filtres restent dans l'adresse de la page, qu'on peut partager.
2. Lire les cartes de synthèse, le détail par rubrique (bénéficiaires, grossesse et CPN, vaccination, PF, alertes), l'évolution par mois et l'activité des agents.
3. **Exports CSV** : indicateurs, par mois, activité des agents, liste des bénéficiaires (identité et rattachement, jamais de données de santé). Chaque export est journalisé.
4. **Export DHIS2 (format ADX)** : choisir le mois, puis « Télécharger le fichier ADX ». Tant que les codes manquent, le bouton est grisé avec « Pas encore prêt. Il manque : … ».

### 6.10 P-D10 — Surveiller la plateforme

| | |
|---|---|
| **Acteur** | administrateur |
| **Déclencheur** | menu Supervision |
| **Statut** | Disponible |

![Écran « État du système »](captures/web/admin-systeme.png)

| Écran | Ce que l'administrateur vérifie |
|---|---|
| État du système | base en ligne et temps de réponse, part du quota gratuit utilisée, dernière sauvegarde, copie hors site, mémoire, échecs de connexion et exports des dernières 24 heures |
| Journal | qui a fait quoi, sur quel compte, quand (et depuis quelle adresse) ; filtres par action, auteur, cible |
| Messages vocaux | messages envoyés depuis l'assistant par des femmes qui n'ont pas encore d'agent |

---

## 7. Parcours de bout en bout

### 7.1 P-T01 — De l'alerte à la prise en charge

**Statut : Disponible.**

```mermaid
sequenceDiagram
  participant F as Bénéficiaire (app)
  participant API as API
  participant AG as Agent (espace agent)
  participant AD as Équipe (admin web)
  F->>API: Signaler un signe (+ vocal)
  API->>API: alerte « nouvelle », attribuée à son agent
  alt la femme a un agent
    API-->>AG: alerte dans Accueil, Mes alertes, À relancer
    AG->>AG: écoute le vocal
    AG->>F: appel téléphonique
    AG->>API: statut « en cours », note
  else la femme n'a pas d'agent
    API-->>AD: alerte avec agent « Aucun »
    AD->>API: statut « en cours », note, rattache un agent
  end
  API-->>F: notification « alerte »
  AG->>API: statut « traitée »
  API-->>F: notification « Votre alerte a été traitée »
  API->>API: délai de traitement compté dans les indicateurs
```

Ce que la femme voit à chaque étape : l'écran de confirmation après l'envoi, puis les notifications de suivi. Elle est toujours invitée à aller au centre de santé sans attendre la réponse de son agent.

### 7.2 P-T02 — Du rendez-vous au rappel

**Statut : Disponible** (sur iOS, le rappel n'apparaît qu'à l'ouverture de l'application).

```mermaid
sequenceDiagram
  participant T as Tâche 07:00 / 17:00
  participant API as API
  participant F as Bénéficiaire (téléphone)
  participant AG as Agent
  T->>API: calcule les rendez-vous (CPN, PF, vaccins des enfants)
  API->>API: notification « veille », « jour J » ou « retard », une seule fois chacune
  F->>API: synchronisation (ouverture, 5 min, ~15 min en arrière-plan)
  API-->>F: nouvelles notifications
  F->>F: notification dans la barre du téléphone
  F->>F: touche la notification : écran concerné
  F->>API: dose ou CPN enregistrée
  Note over AG: si la femme partage son suivi et reste en retard,<br/>elle apparaît dans « À relancer »
```

Règles : une même notification n'est jamais créée deux fois. Les vaccins d'un même enfant prévus le même jour, ou en retard, sont regroupés en une seule notification. Une femme qui a coupé ses rappels n'en reçoit pas.

### 7.3 P-T03 — Du conseil publié à la lecture

**Statut : Disponible** (notification en français seulement).

1. L'administrateur publie un conseil, éventuellement limité à une fenêtre de semaines de grossesse (P-D04).
2. L'API crée une notification « conseil », une seule fois, pour chaque bénéficiaire concernée qui n'a pas coupé ses rappels.
3. La femme touche la notification : l'application ouvre les conseils ; elle peut les écouter.
4. Les traductions du conseil s'affichent dans l'onglet Conseils pour les femmes qui ont choisi cette langue.

### 7.4 P-T04 — L'accord et le partage

**Statut : Disponible.**

```mermaid
stateDiagram-v2
  [*] --> SansAccord: compte créé par l'équipe
  [*] --> Inscrite: inscription dans l'app<br/>ou par un agent
  SansAccord --> Inscrite: « J'accepte »<br/>(écran d'accord)
  Inscrite --> Partage: la femme active le partage<br/>(ou accepte devant l'agent)
  Partage --> Inscrite: la femme retire le partage
  Inscrite --> [*]: suppression du compte
  Partage --> [*]: suppression du compte
  SansAccord: Sans accord enregistré
  Inscrite: Accord d'inscription
  Partage: Accord d'inscription + partage
```

Chaque passage ajoute une ligne au journal des accords de la femme (`inscription`, `partage`, `retrait_partage`), avec le mode (`application`, `oral`, `ecrit`) et la personne qui l'a recueilli. Ce journal ne se modifie pas.

| État | Ce que voit l'agent |
|---|---|
| Sans accord enregistré | rien d'autre que l'identité (et l'application bloque la femme sur l'écran d'accord) |
| Accord d'inscription | identité, téléphone, secteur, alertes |
| Accord d'inscription + partage | en plus : semaine de grossesse, méthode PF, rendez-vous et retards |

### 7.5 P-T05 — Session expirée ou fermée

**Statut : Disponible.**

| Cause | Ce qui se passe |
|---|---|
| Session expirée (7 jours pour une bénéficiaire, 12 heures pour l'équipe) | la prochaine requête répond 401 ; l'application ou le site déconnecte et revient à la connexion |
| Mot de passe changé sur un autre appareil | tous les autres appareils reçoivent 401 à la requête suivante |
| Compte désactivé ou mot de passe réinitialisé par l'équipe | idem |
| Compte supprimé | idem ; l'écran de bienvenue s'affiche |

Dans l'application, la déconnexion vide toutes les données en mémoire et arrête la synchronisation des notifications. Sur le site, la session est aussi perdue à la fermeture de l'onglet.

### 7.6 P-T06 — Compte inactif

**Statut : Disponible.**

1. La tâche des notifications (07:00 et 17:00) repère les bénéficiaires sans connexion depuis 3 ans (à défaut de connexion, depuis la création du compte).
2. Elle les prévient : notification, e-mail si elles en ont un, et leur agent.
3. Une connexion dans les 30 jours annule l'avertissement.
4. Sans connexion, le compte et toutes ses données sont supprimés au bout de 30 jours.

---

## 8. États communs des écrans

Tous les écrans suivent les mêmes règles quand ils attendent, échouent ou n'ont rien à montrer.

| État | Application mobile | Admin web et espace agent |
|---|---|---|
| **Chargement d'une liste** | squelettes animés à la forme du contenu | indicateur de chargement annoncé aux lecteurs d'écran |
| **Attente d'un écran entier ou d'un envoi** | trois points roses animés ; dans un bouton, en blanc, bouton désactivé | bouton désactivé pendant l'envoi |
| **Erreur réseau** | message « problème de connexion » et « Réessayer » ; le formulaire garde sa saisie | message d'erreur annoncé, saisie conservée |
| **Erreur de saisie (422)** | message sous le champ concerné | message sous le champ concerné |
| **Conflit (409)** | message dans le bandeau rouge (numéro déjà inscrit, vocal déjà joint) | message en haut du formulaire |
| **Liste vide** | phrase qui explique et propose l'action suivante (« Aucun enfant enregistré » + « Ajouter un enfant ») | phrase explicative (« Aucun message vocal pour l'instant ») |
| **Session expirée (401)** | retour à la connexion, données effacées | retour à la connexion |
| **Rechargement** | tirer l'écran vers le bas | bouton « Actualiser » sur les tableaux de bord |
| **Confirmation** | fenêtre avant toute action qui efface ou retire (dose, enfant, partage, compte, déconnexion) | fenêtre avant suppression, envoi d'un message, désactivation |

---

## 9. Parcours incomplets et prévus

| Parcours | Ce qui manque | Statut |
|---|---|---|
| Corriger la DDR, déclarer l'accouchement | les routes existent (`PUT /grossesse`, `POST /grossesse/terminer`) ; pas d'écran dans l'application | Prévu |
| Voir ses alertes dans l'application | la route existe ; seules les notifications de suivi sont affichées | Prévu |
| Historique des séances de contractions | la route existe ; non affiché | Prévu |
| Mot de passe oublié dans l'application | aujourd'hui, la femme passe par son agent ou l'équipe | Prévu |
| « Télécharger mes données » | droit d'accès et portabilité ; la façade FHIR en fournit la base | Prévu |
| « Centres de santé » (Plus) | affiche seulement un message ; attend la liste officielle des structures de santé | Prévu |
| « Numéros utiles », « À propos de l'application », « Conditions d'utilisation » (Plus) | les entrées existent mais n'ouvrent rien | Prévu |
| Notifications en arrière-plan sur iOS | récupération seulement à l'ouverture | Prévu |
| Contenus et voix en haoussa et en zarma | la plateforme est prête ; les traductions restent à produire | Partiel |
| Accès par téléphone simple (serveur vocal interactif) | pour les femmes sans smartphone | Prévu |
| Capture de l'écran d'accord | à prendre avec un compte créé depuis l'admin web | Partiel (documentation) |

---

## 10. Annexes

### Annexe A — Index des parcours

| Identifiant | Parcours | Acteur | Statut |
|---|---|---|---|
| P-B01 | Découvrir l'application et s'inscrire | bénéficiaire | Disponible |
| P-B02 | Se connecter | bénéficiaire | Disponible |
| P-B03 | Première connexion d'un compte créé pour elle | bénéficiaire | Partiel |
| P-B04 | Déclarer sa grossesse | bénéficiaire | Partiel |
| P-B05 | Ouvrir l'application au quotidien | bénéficiaire | Disponible |
| P-B06 | Suivre sa grossesse semaine après semaine | bénéficiaire | Disponible |
| P-B07 | Suivre ses consultations prénatales | bénéficiaire | Disponible |
| P-B08 | Enregistrer ses propres vaccins | bénéficiaire | Disponible |
| P-B09 | Ajouter un enfant et suivre ses vaccins | bénéficiaire | Disponible |
| P-B10 | Chronométrer ses contractions | bénéficiaire | Partiel |
| P-B11 | Signaler un signe de danger | bénéficiaire | Partiel |
| P-B12 | Poser une question à l'assistant santé | bénéficiaire | Disponible |
| P-B13 | Choisir, suivre et arrêter une méthode de PF | bénéficiaire | Disponible |
| P-B14 | Recevoir et consulter ses rappels et notifications | bénéficiaire | Partiel |
| P-B15 | Consulter les fiches de nutrition | bénéficiaire | Disponible |
| P-B16 | Choisir sa langue et écouter les textes | bénéficiaire | Partiel |
| P-B17 | Gérer son profil et le partage avec son agent | bénéficiaire | Disponible |
| P-B18 | Supprimer son compte | bénéficiaire | Disponible |
| P-B19 | Mot de passe, thème, déconnexion | bénéficiaire | Disponible |
| P-A01 | Activer son compte et se connecter | agent | Disponible |
| P-A02 | Commencer sa journée | agent | Disponible |
| P-A03 | Inscrire une femme sur le terrain | agent | Disponible |
| P-A04 | Suivre une bénéficiaire et noter un contact | agent | Disponible |
| P-A05 | Traiter une alerte | agent | Disponible |
| P-A06 | Écouter les messages vocaux | agent | Disponible |
| P-D01 | Créer un compte | administrateur | Disponible |
| P-D02 | Gérer un compte existant | administrateur | Disponible |
| P-D03 | Superviser les alertes | administrateur | Disponible |
| P-D04 | Mettre à jour et traduire les contenus | administrateur | Disponible |
| P-D05 | Enregistrer les explications vocales | administrateur | Disponible |
| P-D06 | Améliorer l'assistant santé | administrateur | Disponible |
| P-D07 | Envoyer un message aux bénéficiaires | administrateur | Disponible |
| P-D08 | Organiser les zones | administrateur | Disponible |
| P-D09 | Produire les indicateurs et les exports | administrateur | Partiel |
| P-D10 | Surveiller la plateforme | administrateur | Disponible |
| P-T01 | De l'alerte à la prise en charge | plusieurs | Disponible |
| P-T02 | Du rendez-vous au rappel | plusieurs | Disponible |
| P-T03 | Du conseil publié à la lecture | plusieurs | Disponible |
| P-T04 | L'accord et le partage | plusieurs | Disponible |
| P-T05 | Session expirée ou fermée | plusieurs | Disponible |
| P-T06 | Compte inactif | système | Disponible |

### Annexe B — Fichiers des écrans

| Écran | Fichier |
|---|---|
| Aiguillage au lancement (portes) | `lib/main.dart` (`_AppRoot`, `_SignedIn`) |
| Bienvenue | `lib/onboarding/welcome_page.dart` |
| Connexion, Inscription | `lib/view/sign_in_page.dart`, `lib/view/sign_up_page.dart` |
| Mot de passe, Accord | `lib/features/auth/screens/change_password_page.dart`, `consent_page.dart` |
| Date des dernières règles | `lib/view/ddr_page.dart` |
| Onglets | `lib/view/home_page.dart`, `accueil_page.dart`, `cpn_page.dart`, `vaccin_page.dart`, `contraction_page.dart`, `plus_page.dart` |
| Suivi de grossesse | `lib/view/tab_bar_page.dart` |
| Menu latéral, Urgence | `lib/widgets/drawer_widegt.dart`, `lib/widgets/emergency_sheet.dart` |
| Langue, Apparence | `lib/widgets/settings_dialogs.dart` |
| Enfants | `lib/features/enfant/screens/` |
| Planification familiale | `lib/features/planning_familial/screens/` |
| Rappels, Notifications | `lib/features/rappels/screens/`, `lib/features/notifications/screens/` |
| Nutrition, Assistant, Signes de danger | `lib/features/nutrition/screens/`, `lib/features/assistant_ia/screens/`, `lib/features/alertes/screens/` |
| Profil, Confidentialité | `lib/features/auth/screens/profile_page.dart`, `privacy_page.dart` |
| Admin web : routes par rôle | `admin-web/src/App.tsx`, `admin-web/src/components/Layout.tsx` |
| Admin web : pages | `admin-web/src/pages/` |
| Espace agent : pages | `admin-web/src/pages/agent/` |
| Contenus | `admin-web/src/content/ContentPage.tsx`, `configs.tsx` |
