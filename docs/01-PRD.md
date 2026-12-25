# PRD — Document des exigences produit

**Plateforme Lahiyar Ouwa Da Yaro** — suivi de la santé maternelle et infantile et de la planification familiale

| | |
|---|---|
| **Document** | PRD (Product Requirements Document), 1ᵉʳ des six documents techniques : PRD, TRD, APF, DBD, BSD, IPD |
| **Version** | 1.0 (projet à valider) |
| **Date** | 25 décembre 2026 |
| **Produit décrit** | application mobile, espace agent, admin web et site vitrine du dépôt `SahelConnectDevs/Lahiyarouwa` |
| **Public** | direction de SahelConnect, équipe produit, équipe de santé, partenaires et financeurs, jury ; équipe technique |
| **Langue** | français |

> Ce document dit **pourquoi** la plateforme existe, **pour qui**, **ce qu'elle doit faire** et **comment on saura qu'elle réussit**. Il décrit le produit tel qu'il est construit aujourd'hui et ce qui reste à faire. Chaque exigence porte :
> - un **statut** : **Disponible** (en service dans le code), **Partiel** (en partie, précisé), **Prévu** (à faire) ;
> - une **priorité proposée** : **Essentielle**, **Importante** ou **Souhaitable**.
>
> Les éléments marqués **« À valider »** sont des décisions de la direction ou de l'équipe de santé : cibles chiffrées, priorités, calendrier, nom officiel. Ils ne sont pas inventés ici ; la liste complète est en section 13.

## Sommaire

1. [Introduction](#1-introduction)
2. [Le problème](#2-le-problème)
3. [Vision et objectifs](#3-vision-et-objectifs)
4. [Utilisateurs](#4-utilisateurs)
5. [Périmètre](#5-périmètre)
6. [Exigences fonctionnelles](#6-exigences-fonctionnelles)
7. [Exigences transverses](#7-exigences-transverses)
8. [Contenus et gouvernance médicale](#8-contenus-et-gouvernance-médicale)
9. [Mesure du succès](#9-mesure-du-succès)
10. [Hypothèses et dépendances](#10-hypothèses-et-dépendances)
11. [Risques produit](#11-risques-produit)
12. [Étapes du produit](#12-étapes-du-produit)
13. [Décisions à prendre](#13-décisions-à-prendre)
14. [Annexes](#14-annexes)

---

## 1. Introduction

### 1.1 Objet

Lahiyar Ouwa Da Yaro (« la santé de la mère et de l'enfant » en haoussa) est une plateforme numérique éditée par **SahelConnect**. Elle accompagne les femmes enceintes et les jeunes mères au Niger, de la grossesse aux premières années de l'enfant, et relie ces femmes aux **agents de santé communautaires** qui les suivent sur le terrain.

Ce PRD est la référence produit : toute fonction nouvelle doit pouvoir se rattacher à un objectif (section 3) et à un utilisateur (section 4) décrits ici.

### 1.2 Les autres documents

| Document | Contenu | Lien avec le PRD |
|---|---|---|
| TRD — exigences techniques | architecture, sécurité, performance, normes | traduit les exigences produit en exigences techniques (`EX-…`) |
| APF — parcours de l'application | 41 parcours, écran par écran | montre comment chaque exigence produit se vit |
| DBD — cadrage du design | identité, couleurs, composants, voix, ton | fixe l'apparence |
| BSD — schéma du serveur | API, données, écrans avec leur code | décrit la réalisation |
| IPD — plan de mise en œuvre | étapes, calendrier, déploiement, formation | dit quand et comment livrer ce qui est Prévu |

### 1.3 Vocabulaire

| Terme | Sens |
|---|---|
| **Bénéficiaire** | femme qui utilise l'application (enceinte, jeune mère, ou qui suit une méthode de planification familiale) |
| **Agent** (agent relais, agent de santé communautaire) | personne de terrain qui suit un groupe de bénéficiaires ; rôle `relais` dans le code |
| **Administrateur** | membre de l'équipe du projet qui gère les comptes, les contenus et les indicateurs |
| **CPN** | consultation prénatale |
| **DDR** | date des dernières règles, d'où l'application calcule le terme |
| **PF** | planification familiale |
| **SA** | semaine d'aménorrhée (semaines depuis la DDR) |
| **Signe de danger** | symptôme pendant la grossesse ou après l'accouchement qui impose d'aller au centre de santé sans attendre |
| **Accord de partage** | choix de la bénéficiaire de laisser son agent voir son suivi de santé (`partageRelais`) |
| **DSRSE** | direction de la santé de la reproduction et de la santé de l'enfant, qui valide les contenus médicaux |
| **DHIS2** | logiciel national d'information sanitaire, où remontent les indicateurs |

---

## 2. Le problème

### 2.1 Constat

> Les chiffres nationaux (mortalité maternelle et néonatale, couverture des CPN et de la vaccination) sont à reprendre des sources officielles du Ministère de la Santé et de l'OMS. **À valider** : ce document ne cite aucun chiffre de mémoire.

Les difficultés que la plateforme veut réduire, telles qu'elles ressortent de sa conception :

| # | Difficulté | Conséquence |
|---|---|---|
| D1 | La femme ne sait pas toujours quand faire ses CPN ni quels vaccins sont dus, pour elle et pour son enfant | CPN tardives ou incomplètes, doses manquées |
| D2 | Les signes de danger ne sont pas toujours reconnus, ou la femme attend avant de consulter | retard de prise en charge |
| D3 | Beaucoup de femmes lisent peu ou pas le français ; elles parlent haoussa ou zarma | les outils écrits en français ne les atteignent pas |
| D4 | L'agent communautaire suit de nombreuses femmes sans outil pour savoir qui relancer | rendez-vous manqués non repérés, alertes non suivies |
| D5 | Les renouvellements de contraception sont oubliés | interruption non voulue de la méthode |
| D6 | Les responsables n'ont pas de vue à jour de l'activité et des résultats par zone | pilotage difficile, remontée DHIS2 manuelle |
| D7 | Les données de santé reproductive sont très sensibles, souvent sur des téléphones partagés | risque pour la femme si elles sont vues par un proche |

### 2.2 Ce que la plateforme apporte

| Difficulté | Réponse du produit |
|---|---|
| D1 | calendrier des CPN et des vaccins calculé à partir de la DDR et de la naissance ; rappels la veille, le jour même et en cas de retard |
| D2 | écran des signes de danger illustré, lu à voix haute ; signalement en un geste, par écrit ou par la voix, transmis à l'agent |
| D3 | lecture à voix haute de chaque contenu, explication parlée de chaque écran, vraies voix enregistrées en haoussa et en zarma, messages vocaux |
| D4 | espace agent : liste de ses bénéficiaires, « à relancer » (retards et alertes), appel en un geste, notes de suivi |
| D5 | méthode de PF suivie avec rappel de renouvellement |
| D6 | indicateurs agrégés par période, zone et agent ; exports CSV ; export DHIS2 (ADX) |
| D7 | accord de partage distinct et révocable ; aucune donnée de santé visible par l'administration ; suppression du compte dans l'application |

### 2.3 Ce que la plateforme n'est pas

- **Pas un outil de diagnostic.** Elle informe, rappelle et oriente ; elle ne remplace ni la sage-femme, ni le médecin, ni les CPN. Cette phrase figure dans l'application, l'assistant et le site.
- **Pas un dossier médical du centre de santé.** Elle ne reçoit pas encore de données des structures de santé (FHIR en écriture : Prévu, TRD).
- **Pas un outil de téléconsultation**, ni de paiement, ni de géolocalisation.

---

## 3. Vision et objectifs

### 3.1 Vision

> Que chaque femme suivie au Niger, qu'elle sache lire ou non, sache **quand** consulter, **reconnaisse** un signe de danger et soit **rappelée** par quelqu'un de proche, et que les responsables de santé voient, zone par zone, ce qui progresse.

### 3.2 Objectifs

| N° | Objectif | Pour qui | Mesuré par (section 9) |
|---|---|---|---|
| O1 | Augmenter le nombre de CPN faites, et faites tôt | bénéficiaires | CPN1, CPN1 précoce (≤ 12 SA), CPN4 et plus |
| O2 | Améliorer la vaccination des enfants et de la mère | bénéficiaires, enfants | Penta3, RR1, complètement vaccinés (12–23 mois), Td2 et plus |
| O3 | Raccourcir le délai entre un signe de danger et une réponse | bénéficiaires, agents | délai médian de traitement des alertes, taux d'alertes traitées |
| O4 | Soutenir la continuité de la contraception choisie | bénéficiaires | utilisatrices actives, arrêts, renouvellements |
| O5 | Rendre le service utilisable sans savoir lire | bénéficiaires peu alphabétisées | écoutes, messages vocaux, langues actives, tests d'usage |
| O6 | Outiller les agents pour suivre et relancer | agents | suivis enregistrés par agent, relances faites |
| O7 | Donner aux responsables des indicateurs fiables et une remontée DHIS2 | administration, Ministère | indicateurs disponibles, export ADX accepté |
| O8 | Gagner et garder la confiance : données protégées, consentement prouvé | tous | taux de consentement au partage, incidents, formalités HAPDP |

Les **valeurs cibles** de chaque objectif (par exemple « CPN1 précoce : x % des grossesses suivies à 12 mois ») sont **À valider** par la direction et l'équipe de santé.

### 3.3 Principes produit

1. **La sécurité de la femme d'abord** : un signe de danger mène toujours au conseil « allez au centre de santé ».
2. **Comprendre sans lire** : tout ce qui compte s'écoute.
3. **Simple** : une action principale par écran, peu de saisie.
4. **Respect et confiance** : la femme décide de ce que son agent voit ; rien n'est vendu ni utilisé pour la publicité.
5. **Sobre** : fonctionne sur un téléphone d'entrée de gamme et une connexion lente.
6. **Aligné sur le système de santé** : calendriers nationaux, contenus validés, normes (FHIR, DHIS2, mCSD).

---

## 4. Utilisateurs

### 4.1 Vue d'ensemble

```mermaid
flowchart TB
    F["Bénéficiaire<br/>application mobile"]
    A["Agent communautaire<br/>espace agent (web, téléphone)"]
    D["Administrateur<br/>admin web"]
    S["Équipe de santé / DSRSE<br/>valide les contenus"]
    M["Ministère de la Santé<br/>DHIS2"]
    V["Visiteur<br/>site vitrine"]
    P(("Plateforme<br/>Lahiyar Ouwa Da Yaro"))
    F -- "suivi, alertes, questions" --> P
    P -- "rappels, conseils, réponses" --> F
    A -- "inscriptions, notes, traitement des alertes" --> P
    P -- "bénéficiaires, à relancer, alertes" --> A
    D -- "comptes, contenus, zones, messages" --> P
    P -- "indicateurs, journal, état du système" --> D
    S -. "textes validés" .-> D
    P -- "export ADX mensuel" --> M
    V -- "découvre, lit la politique" --> P
```

### 4.2 La bénéficiaire

**Qui** : femme enceinte, jeune mère d'un enfant de moins de 5 ans, ou femme qui utilise une méthode de planification familiale. Elle peut s'inscrire seule dans l'application ou être inscrite par son agent.

| Caractéristique | Conséquence pour le produit |
|---|---|
| lit peu ou pas, parle souvent haoussa ou zarma | voix partout ; contenus traduits ; interface simple et illustrée |
| téléphone Android d'entrée de gamme, parfois partagé dans le foyer | application légère ; session protégée par mot de passe ; notifications sobres |
| connexion lente ou coûteuse | peu d'échanges ; audios téléchargés une seule fois et gardés |
| peut être mineure | accompagnement par un adulte recommandé ; conduite à tenir pour les agents **À valider** (DSRSE) |

**Ce qu'elle veut** : savoir où elle en est, ne pas oublier ses rendez-vous et les vaccins de son enfant, savoir si un symptôme est grave, être rassurée, garder sa vie privée.

*Exemple de situation (illustratif)* : Aïcha, 24 ans, enceinte de 10 semaines, lit un peu le français mais préfère le haoussa. Son agent l'a inscrite lors d'une visite. Elle écoute chaque semaine le conseil du jour, reçoit un rappel la veille de sa CPN, et le jour où elle a de fortes maux de tête, elle touche « Signaler » et enregistre un message vocal ; son agent la rappelle.

### 4.3 L'agent communautaire

**Qui** : agent de santé communautaire rattaché à une zone, qui suit un groupe de bénéficiaires. Il se connecte à l'**espace agent** du site web (pensé pour le téléphone), avec un e-mail et un code reçu par e-mail.

**Ce qu'il veut** : savoir qui relancer aujourd'hui, être prévenu des signes de danger, inscrire une femme sur le terrain, noter ses visites, appeler en un geste.

**Limites voulues** : il ne voit que **ses** bénéficiaires, et leur suivi de santé **seulement avec leur accord**.

### 4.4 L'administrateur

**Qui** : membre de l'équipe du projet (SahelConnect ou partenaire). Il se connecte à l'admin web avec un e-mail et un code.

**Ce qu'il veut** : créer et gérer les comptes, rattacher les femmes aux agents et aux zones, publier et traduire les contenus, envoyer des messages, suivre les indicateurs, exporter, surveiller le système et le journal.

**Limite voulue** : il ne voit **jamais** le suivi de santé individuel d'une bénéficiaire ; il voit des identités, des rattachements et des **agrégats**.

### 4.5 Les autres parties prenantes

| Partie prenante | Attente |
|---|---|
| Équipe de santé, DSRSE | contenus médicaux exacts et conformes au calendrier national ; validation avant publication |
| Ministère de la Santé | indicateurs compatibles DHIS2 ; zones et structures de santé alignées sur les référentiels officiels |
| HAPDP (autorité de protection des données) | formalités, registre, analyse d'impact, droits des personnes |
| Google Play | politique de confidentialité, page de suppression de compte, déclaration des données |
| Partenaires et financeurs | preuves d'usage et de résultats |

---

## 5. Périmètre

### 5.1 Dans le périmètre

| Domaine | Interface |
|---|---|
| Compte, connexion, consentement, confidentialité | application, espace agent, admin web |
| Suivi de grossesse et CPN | application ; espace agent (avec accord) |
| Vaccination de la mère et des enfants | application ; espace agent (avec accord) |
| Planification familiale | application ; espace agent (avec accord) |
| Signes de danger et alertes | application ; espace agent ; admin web (gestion) |
| Compteur de contractions | application |
| Conseils et nutrition | application ; admin web (rédaction, traduction) |
| Assistant santé (questions fréquentes) | application ; admin web (réponses validées) |
| Rappels et notifications | application ; admin web (messages) |
| Langues et voix | application ; admin web (traductions, enregistrements) |
| Suivi communautaire | espace agent |
| Comptes, zones, contenus, indicateurs, exports, supervision | admin web |
| Présentation publique, politique de confidentialité, suppression de compte | site vitrine |

### 5.2 Hors périmètre (pour cette version)

| Sujet | Raison |
|---|---|
| Diagnostic, prescription, téléconsultation | hors du rôle d'un outil d'accompagnement ; responsabilité médicale |
| Dossier médical du centre de santé, saisie par les soignants | dépend d'une intégration avec les structures (FHIR en écriture, Prévu) |
| Paiement, assurance, transport | hors sujet |
| Géolocalisation, contacts, photos | non nécessaires ; promesse de la politique de confidentialité |
| Publicité, traceurs | exclus par principe |
| Application iPhone publiée | le code est multi-plateforme, la publication vise Android d'abord (**À valider**) |
| Interface traduite (boutons, menus) | seuls les contenus changent de langue ; l'interface reste en français |

---

## 6. Exigences fonctionnelles

Identifiant : `EP-<DOMAINE>-NN`. Les exigences techniques correspondantes sont dans le TRD ; les parcours dans l'APF (colonne « Parcours »).

### 6.1 Compte et accès (CPT)

| ID | Exigence | Utilisateur | Priorité proposée | Statut | Parcours |
|---|---|---|---|---|---|
| EP-CPT-01 | Une femme crée son compte avec son nom, son téléphone et un mot de passe, et donne son accord explicite au traitement de ses données de santé | bénéficiaire | Essentielle | Disponible | P-B01 |
| EP-CPT-02 | Elle se connecte avec son téléphone et son mot de passe ; sa session reste ouverte sur son téléphone | bénéficiaire | Essentielle | Disponible | P-B02 |
| EP-CPT-03 | Un compte créé pour elle (par un agent ou l'équipe) l'oblige à choisir son mot de passe à la première connexion | bénéficiaire | Essentielle | Disponible | P-B03 |
| EP-CPT-04 | Un compte ancien sans accord enregistré affiche l'écran d'accord avant tout le reste | bénéficiaire | Essentielle | Disponible | P-T04 |
| EP-CPT-05 | Elle modifie son profil, son mot de passe, ses préférences de rappels | bénéficiaire | Importante | Disponible | P-B17, P-B19 |
| EP-CPT-06 | Elle supprime son compte et toutes ses données depuis l'application ; une page web explique la démarche | bénéficiaire | Essentielle | Disponible | P-B18 |
| EP-CPT-07 | Elle récupère un mot de passe oublié depuis l'application | bénéficiaire | Importante | Prévu (aujourd'hui : par son agent ou l'équipe) | §9 APF |
| EP-CPT-08 | Elle télécharge ses données (droit d'accès, portabilité) | bénéficiaire | Importante | Prévu | §9 APF |
| EP-CPT-09 | Les agents et les administrateurs se connectent avec un e-mail, un mot de passe et un code reçu par e-mail ; mot de passe oublié par lien | agent, admin | Essentielle | Disponible | P-A01, P-D01 |
| EP-CPT-10 | Un compte inactif depuis 3 ans est prévenu puis supprimé 30 jours après | bénéficiaire | Importante | Disponible | P-T06 |

### 6.2 Grossesse et CPN (GRO)

| ID | Exigence | Utilisateur | Priorité proposée | Statut | Parcours |
|---|---|---|---|---|---|
| EP-GRO-01 | La femme saisit sa DDR ; l'application calcule l'âge de la grossesse et la date prévue d'accouchement, en rappelant que le soignant pourra l'ajuster | bénéficiaire | Essentielle | Disponible | P-B04 |
| EP-GRO-02 | L'accueil montre la semaine en cours, la progression et l'évolution du bébé | bénéficiaire | Essentielle | Disponible | P-B06 |
| EP-GRO-03 | Le calendrier des CPN est calculé selon le calendrier national ; la femme note une CPN faite | bénéficiaire | Essentielle | Disponible | P-B07 |
| EP-GRO-04 | Elle peut remettre la saisie de la DDR à plus tard | bénéficiaire | Souhaitable | Partiel (le choix n'est pas gardé après redémarrage) | P-B04 |
| EP-GRO-05 | Elle corrige sa DDR et déclare son accouchement dans l'application | bénéficiaire | Importante | Prévu (le serveur le permet) | §9 APF |
| EP-GRO-06 | Avec son accord, son agent voit sa grossesse et ses CPN | agent | Essentielle | Disponible | P-A04 |

### 6.3 Vaccination (VAC)

| ID | Exigence | Utilisateur | Priorité proposée | Statut | Parcours |
|---|---|---|---|---|---|
| EP-VAC-01 | La femme voit son calendrier de vaccins (Td) et note une dose reçue | bénéficiaire | Essentielle | Disponible | P-B08 |
| EP-VAC-02 | Elle ajoute ses enfants ; chacun a son calendrier selon le PEV national, avec les doses reçues, à venir et en retard | bénéficiaire | Essentielle | Disponible | P-B09 |
| EP-VAC-03 | Les vaccins dus le même jour pour un enfant sont regroupés dans un seul rappel | bénéficiaire | Importante | Disponible | P-T02 |
| EP-VAC-04 | Le calendrier vaccinal est modifiable par l'équipe, sans mise à jour de l'application | admin | Importante | Disponible | P-D04 |

### 6.4 Planification familiale (PF)

| ID | Exigence | Utilisateur | Priorité proposée | Statut | Parcours |
|---|---|---|---|---|---|
| EP-PF-01 | La femme consulte les méthodes (implant, DIU, injectable, pilule, préservatif…) avec des explications claires | bénéficiaire | Importante | Disponible | P-B13 |
| EP-PF-02 | Elle indique la méthode qu'elle utilise ; l'application calcule le prochain renouvellement et le lui rappelle | bénéficiaire | Importante | Disponible | P-B13 |
| EP-PF-03 | Elle renouvelle ou arrête sa méthode | bénéficiaire | Importante | Disponible | P-B13 |
| EP-PF-04 | Avec son accord, son agent voit sa méthode et ses rappels | agent | Importante | Disponible | P-A04 |

### 6.5 Signes de danger et alertes (ALR)

| ID | Exigence | Utilisateur | Priorité proposée | Statut | Parcours |
|---|---|---|---|---|---|
| EP-ALR-01 | La femme voit les signes de danger illustrés et lus à voix haute, avec la consigne d'aller au centre de santé | bénéficiaire | Essentielle | Disponible | P-B11 |
| EP-ALR-02 | Elle signale un signe en un geste, avec un texte ou un message vocal | bénéficiaire | Essentielle | Disponible | P-B11 |
| EP-ALR-03 | L'alerte arrive à son agent (même sans accord de partage) ; il la prend en charge et la clôt | agent | Essentielle | Disponible | P-A05, P-T01 |
| EP-ALR-04 | La femme est notifiée quand son alerte change d'état | bénéficiaire | Importante | Disponible | P-T01 |
| EP-ALR-05 | L'équipe voit toutes les alertes et leur état ; une alerte d'une femme sans agent lui revient | admin | Essentielle | Disponible | P-D03 |
| EP-ALR-06 | La femme retrouve la liste de ses alertes dans l'application | bénéficiaire | Souhaitable | Prévu | §9 APF |
| EP-ALR-07 | Une feuille « Urgence » dit quoi faire tout de suite, mène aux signes de danger et donne le nom et le numéro de son agent (à copier) | bénéficiaire | Importante | Partiel (appel direct et « Numéros utiles » du menu Plus : Prévu) | — |

### 6.6 Contractions (CTR)

| ID | Exigence | Utilisateur | Priorité proposée | Statut | Parcours |
|---|---|---|---|---|---|
| EP-CTR-01 | La femme chronomètre ses contractions (durée, fréquence) et sait quand partir au centre de santé | bénéficiaire | Importante | Disponible | P-B10 |
| EP-CTR-02 | Elle enregistre une séance | bénéficiaire | Souhaitable | Disponible | P-B10 |
| EP-CTR-03 | Elle revoit ses séances passées | bénéficiaire | Souhaitable | Prévu | §9 APF |

### 6.7 Conseils, nutrition et assistant (INF)

| ID | Exigence | Utilisateur | Priorité proposée | Statut | Parcours |
|---|---|---|---|---|---|
| EP-INF-01 | La femme reçoit des conseils adaptés à sa semaine de grossesse, dans sa langue, lisibles à voix haute | bénéficiaire | Essentielle | Disponible | P-T03 |
| EP-INF-02 | Elle consulte des fiches de nutrition personnalisées | bénéficiaire | Importante | Disponible | P-B15 |
| EP-INF-03 | Elle pose une question à l'assistant, par écrit ou à voix haute ; l'assistant répond **seulement par une réponse validée** par l'équipe de santé, jamais par un texte inventé | bénéficiaire | Importante | Disponible | P-B12 |
| EP-INF-04 | Si la question évoque un danger, l'assistant renvoie toujours vers le centre de santé et propose de signaler | bénéficiaire | Essentielle | Disponible | P-B12 |
| EP-INF-05 | Si l'assistant ne sait pas, il le dit et propose d'envoyer la question en vocal à son agent | bénéficiaire | Importante | Disponible | P-B12 |
| EP-INF-06 | L'équipe rédige, traduit et publie conseils, fiches et réponses ; un conseil publié est notifié aux femmes concernées | admin | Essentielle | Disponible | P-D04, P-T03 |
| EP-INF-07 | L'équipe voit les questions posées sans réponse, pour enrichir les réponses | admin | Importante | Disponible | P-D06 |

### 6.8 Rappels et notifications (RAP)

| ID | Exigence | Utilisateur | Priorité proposée | Statut | Parcours |
|---|---|---|---|---|---|
| EP-RAP-01 | L'accueil regroupe les prochains rappels (CPN, vaccins, PF) | bénéficiaire | Essentielle | Disponible | P-B14 |
| EP-RAP-02 | Des notifications arrivent la veille, le jour même et en cas de retard, deux fois par jour | bénéficiaire | Essentielle | Disponible | P-T02 |
| EP-RAP-03 | La femme peut couper les rappels | bénéficiaire | Importante | Disponible | P-B17 |
| EP-RAP-04 | L'équipe envoie un message à toutes, à une zone, ou aux bénéficiaires d'un agent | admin | Importante | Disponible | P-D07 |
| EP-RAP-05 | Les notifications arrivent même application fermée, sur Android | bénéficiaire | Importante | Disponible (Android, toutes les 15 min environ) ; Prévu sur iPhone | — |

### 6.9 Langues et voix (LNG)

| ID | Exigence | Utilisateur | Priorité proposée | Statut | Parcours |
|---|---|---|---|---|---|
| EP-LNG-01 | La femme choisit la langue des contenus : français, haoussa, zarma | bénéficiaire | Essentielle | Disponible | P-B16 |
| EP-LNG-02 | Chaque contenu s'écoute ; la voix correspond à la langue du texte | bénéficiaire | Essentielle | Disponible | — |
| EP-LNG-03 | Chaque onglet a une explication parlée « Comment ça marche ? », enregistrée par une vraie voix | bénéficiaire | Essentielle | Partiel (plateforme prête ; enregistrements haoussa et zarma à faire) | P-D05 |
| EP-LNG-04 | Les contenus sont traduits en haoussa et en zarma | bénéficiaire | Essentielle | Partiel (outils prêts ; traductions à produire) | P-D04 |
| EP-LNG-05 | Une femme sans smartphone accède aux rappels et conseils par téléphone simple (serveur vocal interactif) | bénéficiaire | Importante | Prévu | — |

### 6.10 Suivi communautaire (AGT)

| ID | Exigence | Utilisateur | Priorité proposée | Statut | Parcours |
|---|---|---|---|---|---|
| EP-AGT-01 | L'agent voit ses rappels de la semaine et ses alertes ouvertes dès l'accueil | agent | Essentielle | Disponible | P-A02 |
| EP-AGT-02 | Il voit la liste de ses bénéficiaires et les appelle en un geste | agent | Essentielle | Disponible | P-A04 |
| EP-AGT-03 | Il voit la liste « à relancer » : rendez-vous en retard et alertes ouvertes | agent | Essentielle | Disponible | P-A02 |
| EP-AGT-04 | Il inscrit une femme sur le terrain en notant son accord (oral, écrit ou dans l'application) | agent | Essentielle | Disponible | P-A03 |
| EP-AGT-05 | Il note ses visites et suivis | agent | Importante | Disponible | P-A04 |
| EP-AGT-06 | Il écoute les messages vocaux qui lui sont adressés | agent | Importante | Disponible | P-A06 |
| EP-AGT-07 | Il travaille sans connexion et synchronise ensuite | agent | Souhaitable | Prévu (**À valider** selon le terrain) | — |

### 6.11 Administration et pilotage (ADM)

| ID | Exigence | Utilisateur | Priorité proposée | Statut | Parcours |
|---|---|---|---|---|---|
| EP-ADM-01 | Créer des comptes (bénéficiaire, agent, administrateur) ; l'invitation part par e-mail, ou un mot de passe temporaire est remis | admin | Essentielle | Disponible | P-D01 |
| EP-ADM-02 | Rattacher une femme à un agent et à une zone ; réaffecter | admin | Essentielle | Disponible | P-D02 |
| EP-ADM-03 | Gérer l'arbre des zones (région › département › commune › quartier, structures de santé) | admin | Importante | Disponible | P-D08 |
| EP-ADM-04 | Voir les indicateurs par période, zone et agent, avec leur évolution mensuelle | admin | Essentielle | Disponible | P-D09 |
| EP-ADM-05 | Exporter en CSV (indicateurs, activité des agents, liste des bénéficiaires sans données de santé) | admin | Importante | Disponible | P-D09 |
| EP-ADM-06 | Produire l'export mensuel DHIS2 (ADX) | admin, Ministère | Importante | Partiel (export prêt ; codes du Ministère à saisir) | P-D09 |
| EP-ADM-07 | Consulter le journal des actions sensibles et l'état du système (base, sauvegardes) | admin | Importante | Disponible | P-D10 |
| EP-ADM-08 | Envoi automatique vers DHIS2 | admin, Ministère | Souhaitable | Prévu | — |

### 6.12 Site vitrine (WEB)

| ID | Exigence | Priorité proposée | Statut |
|---|---|---|---|
| EP-WEB-01 | Présenter l'application, ses fonctions, la protection des données et le téléchargement | Importante | Disponible (lien Google Play à activer à la publication) |
| EP-WEB-02 | Publier la politique de confidentialité et la page de suppression de compte exigées par Google Play | Essentielle | Disponible |
| EP-WEB-03 | Aucune ressource tierce (police, statistiques, réseau social) | Essentielle | Disponible |

---

## 7. Exigences transverses

| ID | Exigence | Priorité proposée | Statut |
|---|---|---|---|
| EP-TR-01 | **Confidentialité** : la femme seule voit son suivi ; son agent avec son accord ; l'administration jamais le suivi individuel | Essentielle | Disponible |
| EP-TR-02 | **Consentement prouvé** : chaque accord (inscription, partage, retrait) est inscrit dans un journal jamais réécrit, avec sa forme et la personne qui l'a recueilli | Essentielle | Disponible |
| EP-TR-03 | **Accessibilité** WCAG 2.1 AA : contrastes, zones tactiles, texte agrandi, lecteurs d'écran | Essentielle | Disponible (test avec des utilisatrices : Prévu) |
| EP-TR-04 | **Sobriété** : téléphone d'entrée de gamme, connexion lente ; audios gardés sur le téléphone | Essentielle | Disponible |
| EP-TR-05 | **Thème clair et sombre** | Souhaitable | Disponible |
| EP-TR-06 | **Interopérabilité** : FHIR R4 en lecture, DHIS2/ADX, annuaire mCSD, codes officiels | Importante | Partiel (voir NORMES.md) |
| EP-TR-07 | **Sécurité** : OWASP ASVS niveau 2 ; double authentification du personnel ; journal d'audit | Essentielle | Partiel (test d'intrusion à faire) |
| EP-TR-08 | **Continuité** : sauvegarde chaque nuit ; copie chiffrée hors du serveur | Essentielle | Partiel (copie hors serveur : fournisseur à choisir) |
| EP-TR-09 | **Protection sur téléphone partagé** : verrouillage de l'application par code, notifications discrètes | Importante | Prévu (à étudier avec le terrain) |
| EP-TR-10 | **Conformité** : formalités HAPDP, registre des traitements, analyse d'impact | Essentielle | Partiel (registre et analyse en projet ; formalités à faire) |

---

## 8. Contenus et gouvernance médicale

Le produit vaut ce que valent ses contenus. Les règles :

| Règle | Détail |
|---|---|
| Source | calendriers nationaux (CPN, PEV), recommandations de l'OMS ; les codes de terminologie sont vérifiés à la source officielle |
| Validation | tout contenu médical (calendrier, signes de danger, conseils, réponses de l'assistant) est validé par l'équipe de santé ; le calendrier et les signes de danger relèvent de la DSRSE |
| Publication | dans l'admin web, un contenu n'est visible qu'une fois « publié » ; la publication d'un conseil le notifie |
| Traduction | les traducteurs travaillent dans l'admin web, contenu par contenu ; un texte non traduit est montré en français |
| Voix | les explications des écrans sont enregistrées par de vraies voix en haoussa et en zarma ; la synthèse vocale sert de secours |
| Assistant | il ne produit jamais de texte : il choisit la réponse validée la plus proche ; ce qu'il ne sait pas remonte à l'équipe |
| Mise à jour | les contenus se changent sans nouvelle version de l'application |

**Rôles À valider** : qui rédige, qui valide (nom et fonction à la DSRSE), qui traduit et enregistre, à quel rythme les contenus sont revus.

---

## 9. Mesure du succès

### 9.1 Indicateurs de santé (calculés par la plateforme)

Ces indicateurs existent déjà dans l'admin web (`/indicateurs`) ; ils portent sur les bénéficiaires suivies, pas sur toute la population.

| Indicateur | Définition dans le code | Objectif | Cible |
|---|---|---|---|
| CPN1 | grossesses suivies sur la période avec une 1ʳᵉ CPN | O1 | À valider |
| CPN1 précoce | 1ʳᵉ CPN faite au plus tard 12 semaines après la DDR | O1 | À valider |
| CPN4 et plus | grossesses terminées avec au moins 4 CPN | O1 | À valider |
| Penta3 | enfants de 12 à 23 mois ayant reçu la 3ᵉ dose de pentavalent | O2 | À valider |
| RR1 | enfants de 12 à 23 mois ayant reçu la 1ʳᵉ dose de rougeole-rubéole | O2 | À valider |
| Complètement vaccinés | enfants de 12 à 23 mois ayant tous les vaccins prévus avant 9 mois | O2 | À valider |
| Td2 et plus | mères suivies ayant au moins 2 doses de Td | O2 | À valider |
| Utilisatrices de PF | femmes avec une méthode active ; répartition par méthode ; arrêts | O4 | À valider |
| Alertes traitées | part des alertes traitées ; délai médian de traitement en heures | O3 | À valider |

### 9.2 Indicateurs d'usage

| Indicateur | Source | Objectif | Statut de la mesure |
|---|---|---|---|
| Nouvelles bénéficiaires par mois | indicateurs (série mensuelle) | adoption | Disponible |
| Taux d'accord de partage | indicateurs | O8 | Disponible |
| Suivis enregistrés par agent | activité des agents | O6 | Disponible |
| Questions à l'assistant, part sans réponse | statistiques de l'assistant | O5 | Disponible |
| Bénéficiaires actives (connexion sur 30 jours) | — | adoption | Prévu |
| Écoutes des contenus et des explications | — | O5 | Prévu (sans suivi individuel) |

### 9.3 Indicateurs de qualité

| Indicateur | Cible proposée |
|---|---|
| Disponibilité de l'API | À valider |
| Incidents de sécurité ou de données | 0 ; chacun traité selon `docs/procedure-incident.md` |
| Satisfaction des bénéficiaires et des agents (enquête terrain) | À valider |
| Réussite des tests d'usage (une femme peu alphabétisée signale un danger seule) | À valider |

---

## 10. Hypothèses et dépendances

### 10.1 Hypothèses

| # | Hypothèse | Comment la vérifier |
|---|---|---|
| H1 | Les bénéficiaires visées ont accès à un smartphone Android, le leur ou celui du foyer | enquête de terrain ; sinon le serveur vocal (EP-LNG-05) |
| H2 | La voix suffit à rendre l'application utilisable sans savoir lire | tests d'usage avec des femmes peu alphabétisées |
| H3 | Les agents ont un téléphone avec un navigateur et un e-mail | recensement des agents |
| H4 | Les rappels augmentent les CPN et les vaccins faits | suivi des indicateurs avant et après |
| H5 | Les femmes acceptent de partager leur suivi avec leur agent | taux d'accord de partage |

### 10.2 Dépendances

| Dépendance | Pour | Responsable |
|---|---|---|
| Validation des contenus par la DSRSE | EP-INF, calendriers | équipe de santé |
| Traductions et enregistrements haoussa / zarma | EP-LNG-03, EP-LNG-04 | équipe contenus |
| Codes DHIS2 du Ministère | EP-ADM-06 | Ministère |
| Liste officielle des structures de santé | annuaire mCSD, « Centres de santé » | Ministère |
| Formalités HAPDP | EP-TR-10, mise en service | direction + juriste |
| Compte Google Play et fiche de l'application | publication | direction |
| Fournisseur de stockage pour la copie hors serveur | EP-TR-08 | direction |
| Formation des agents | EP-AGT | équipe terrain |

---

## 11. Risques produit

| # | Risque | Effet | Mesure |
|---|---|---|---|
| RP1 | Contenus non traduits ni enregistrés au lancement | les femmes qui ne lisent pas le français décrochent | prioriser les explications des écrans et les signes de danger |
| RP2 | Agents peu disponibles ou non formés | alertes non traitées, perte de confiance | formation, liste « à relancer », alertes sans agent remontées à l'équipe |
| RP3 | Téléphone partagé | grossesse ou contraception révélée à un proche | verrouillage par code et notifications discrètes (EP-TR-09) |
| RP4 | La femme prend l'application pour un avis médical | retard de consultation | messages clairs « ne remplace pas une consultation », renvoi systématique au centre de santé |
| RP5 | Indicateurs mal interprétés (petits effectifs, seulement les inscrites) | mauvaises décisions | préciser le périmètre ; seuil de masquage des petits effectifs (**À valider**) |
| RP6 | Coût des données mobiles | usage abandonné | sobriété, audios en cache |
| RP7 | Retard des partenaires (codes DHIS2, structures, HAPDP) | fonctions bloquées | fonctions préparées pour être activées dès réception |

---

## 12. Étapes du produit

Le calendrier précis est l'objet de l'IPD. Les grandes étapes, à partir de l'état actuel :

```mermaid
flowchart TB
    E1["1. Socle construit<br/>application, espace agent,<br/>admin web, site"]
    E2["2. Préparation du pilote<br/>contenus validés et traduits,<br/>voix, formalités, Google Play"]
    E3["3. Pilote terrain<br/>une zone, quelques agents,<br/>tests d'usage"]
    E4["4. Ajustements<br/>parcours manquants,<br/>retours du pilote"]
    E5["5. Extension<br/>nouvelles zones, DHIS2,<br/>serveur vocal"]
    E1 --> E2 --> E3 --> E4 --> E5
```

| Étape | Contenu | État |
|---|---|---|
| 1. Socle | toutes les exigences « Disponible » de ce document | Fait |
| 2. Préparation du pilote | contenus validés DSRSE, traductions et voix (EP-LNG-03/04), formalités HAPDP, publication Google Play, copie hors serveur | À faire |
| 3. Pilote | zone, nombre d'agents et de bénéficiaires, durée : **À valider** | À faire |
| 4. Ajustements | EP-CPT-07/08, EP-GRO-05, EP-ALR-06/07, EP-CTR-03, EP-TR-09 et retours du pilote | À faire |
| 5. Extension | EP-ADM-08 (DHIS2 automatique), EP-LNG-05 (serveur vocal), EP-AGT-07 (hors connexion), iPhone | À faire |

---

## 13. Décisions à prendre

| # | Décision | Qui | Lié à |
|---|---|---|---|
| 1 | Nom officiel du produit : forme longue et forme courte (aujourd'hui « Da Yaro », « Da Yara », « Lahiyar Ouwa », « Lahiya Ouwa ») | direction | DBD §3.1 |
| 2 | Valeurs cibles des objectifs O1 à O8 et des indicateurs de la section 9 | direction + équipe de santé | §3, §9 |
| 3 | Validation des priorités proposées des exigences | direction | §6, §7 |
| 4 | Zone, taille et durée du pilote | direction + terrain | §12 |
| 5 | Chiffres de contexte officiels à citer | équipe de santé | §2.1 |
| 6 | Rôles de rédaction, validation, traduction et enregistrement des contenus | direction + DSRSE | §8 |
| 7 | Conduite à tenir pour une bénéficiaire mineure | direction + DSRSE | §4.2 |
| 8 | Publication iPhone, et à quel moment | direction | §5.2 |
| 9 | Travail hors connexion pour les agents : nécessaire ou non | terrain | EP-AGT-07 |
| 10 | Seuil de masquage des petits effectifs dans les indicateurs | direction + Ministère | RP5 |
| 11 | Verrouillage de l'application et forme des notifications sur téléphone partagé | direction + terrain | EP-TR-09 |

---

## 14. Annexes

### Annexe A — Index des exigences produit

| Domaine | Exigences | Disponible | Partiel | Prévu |
|---|---|---|---|---|
| Compte et accès (CPT) | 10 | 8 | 0 | 2 |
| Grossesse et CPN (GRO) | 6 | 4 | 1 | 1 |
| Vaccination (VAC) | 4 | 4 | 0 | 0 |
| Planification familiale (PF) | 4 | 4 | 0 | 0 |
| Signes de danger et alertes (ALR) | 7 | 5 | 1 | 1 |
| Contractions (CTR) | 3 | 2 | 0 | 1 |
| Conseils, nutrition, assistant (INF) | 7 | 7 | 0 | 0 |
| Rappels et notifications (RAP) | 5 | 5 | 0 | 0 |
| Langues et voix (LNG) | 5 | 2 | 2 | 1 |
| Suivi communautaire (AGT) | 7 | 6 | 0 | 1 |
| Administration et pilotage (ADM) | 8 | 6 | 1 | 1 |
| Site vitrine (WEB) | 3 | 3 | 0 | 0 |
| Transverses (TR) | 10 | 5 | 4 | 1 |
| **Total** | **79** | **61** | **9** | **9** |

EP-RAP-05 est compté Disponible (Android) ; sa partie iPhone est dans l'étape 5.

### Annexe B — Documents de référence

| Document | Contenu |
|---|---|
| `docs/02-TRD.md` | exigences techniques |
| `docs/03-APF.md` | parcours de l'application |
| `docs/04-DBD.md` | cadrage du design |
| `docs/05-BSD.md` | schéma du serveur |
| `NORMES.md` | normes d'interopérabilité, de sécurité et de protection des données |
| `docs/registre-traitements.md`, `docs/analyse-impact.md` | protection des données |
| `docs/securite-asvs.md`, `docs/procedure-incident.md` | sécurité |
| `docs/accessibilite.md` | audit WCAG 2.1 AA |
| `website/confidentialite.html`, `website/suppression-compte.html` | engagements publics |
