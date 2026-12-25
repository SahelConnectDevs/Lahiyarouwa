# DBD — Document de cadrage du design

**Plateforme Lahiyar Ouwa Da Yaro** — suivi de la santé maternelle et infantile et de la planification familiale

| | |
|---|---|
| **Document** | DBD (Design Brief Document), 4ᵉ des six documents techniques : PRD, TRD, APF, DBD, BSD, IPD |
| **Version** | 1.0 |
| **Date** | 25 décembre 2026 |
| **Code décrit** | dépôt `SahelConnectDevs/Lahiyarouwa`, branche `main` : application mobile (`lib/`), admin web et espace agent (`admin-web/`), site vitrine (`website/`) |
| **Public** | designers, développeurs, rédacteurs de contenu, traducteurs ; jury et partenaires |
| **Langue** | français |

> Ce document fixe **les règles de design** de la plateforme : identité, couleurs, typographie, icônes, thèmes, mise en page, composants, voix et ton des textes. Il décrit ce qui est **en place dans le code**, avec les valeurs exactes, et signale les écarts. Chaque règle porte un statut :
> - **Disponible** : appliquée dans le code ;
> - **Partiel** : appliquée en partie (précisé) ;
> - **Prévu** : à faire.
>
> Les couleurs et les mesures ont été relevées dans les fichiers sources. Les planches de couleurs sont générées à partir de ces valeurs.

## Sommaire

1. [Introduction](#1-introduction)
2. [Principes de design](#2-principes-de-design)
3. [Identité](#3-identité)
4. [Couleurs](#4-couleurs)
5. [Typographie](#5-typographie)
6. [Icônes et illustrations](#6-icônes-et-illustrations)
7. [Thèmes clair et sombre](#7-thèmes-clair-et-sombre)
8. [Mise en page et navigation](#8-mise-en-page-et-navigation)
9. [Composants](#9-composants)
10. [Voix, son et langues](#10-voix-son-et-langues)
11. [Rédaction et ton](#11-rédaction-et-ton)
12. [Accessibilité dans le design](#12-accessibilité-dans-le-design)
13. [Écarts et évolutions prévues](#13-écarts-et-évolutions-prévues)
14. [Annexes](#14-annexes)

---

## 1. Introduction

### 1.1 Objet

La plateforme a trois interfaces, faites pour des publics très différents :

| Interface | Public | Contexte d'usage |
|---|---|---|
| Application mobile | femmes enceintes et jeunes mères, souvent peu alphabétisées, parlant haoussa ou zarma | téléphone Android d'entrée de gamme, en plein soleil ou le soir, parfois partagé, connexion lente |
| Espace agent (site web) | agents de santé communautaires | téléphone, sur le terrain, entre deux visites |
| Admin web | équipe du projet | ordinateur, au bureau |
| Site vitrine | public, Google Play, partenaires | téléphone ou ordinateur |

Ce document dit comment ces interfaces doivent se présenter pour rester **cohérentes entre elles** et **adaptées à leur public**. Il sert de référence à toute nouvelle page ou tout nouvel écran.

### 1.2 Ce qui n'est pas dans ce document

| Sujet | Document |
|---|---|
| Ce que la plateforme doit faire et pour qui | PRD |
| Exigences techniques, dont la vérification WCAG 2.1 AA | TRD, §10 |
| Enchaînement des écrans | APF |
| Contenu de chaque écran, avec son code | BSD, section 5 |

### 1.3 Fichiers de référence

| Interface | Couleurs et styles | Composants |
|---|---|---|
| Application mobile | `lib/core/theme/palette.dart`, `AppColors` dans `lib/widgets/feature_ui.dart` | `lib/widgets/` |
| Admin web, espace agent | `admin-web/src/index.css` (variables CSS) | `admin-web/src/components/` |
| Site vitrine | `website/assets/css/style.css` (variables CSS) | `website/index.html` |

---

## 2. Principes de design

Ces principes guident tous les choix qui suivent. Quand deux règles se contredisent, on applique le principe le plus haut dans la liste.

| # | Principe | Ce qu'il veut dire concrètement | Statut |
|---|---|---|---|
| 1 | **La sécurité de la femme d'abord** | Un signe de danger mène toujours, en un ou deux gestes, au conseil « allez au centre de santé » et au signalement. Le rouge est réservé au danger et aux retards. | Disponible |
| 2 | **Comprendre sans lire** | Chaque texte s'écoute ; chaque onglet s'explique à voix haute ; les icônes et les illustrations portent le sens autant que les mots ; la femme peut parler au lieu d'écrire. | Disponible (voix en langues locales à enregistrer) |
| 3 | **Une chose importante par écran** | Un écran a une action principale, visible et large (« Enregistrer », « Signaler », « Ajouter un enfant »). Les actions secondaires sont plus discrètes. | Disponible |
| 4 | **Rassurer, sans infantiliser** | Ton chaleureux, vouvoiement, phrases courtes ; jamais d'alarme inutile ; les rappels disent quoi faire, pas seulement ce qui manque. | Disponible |
| 5 | **Une même marque partout** | Même rose, même logo, mêmes mots dans l'application, l'espace agent, l'admin web et le site. | Partiel (le nom du produit varie, §3.1) |
| 6 | **Lisible pour tous** | Contraste WCAG AA dans les deux thèmes, zones tactiles de 48 px, texte agrandi à 200 % sans débordement. | Disponible |
| 7 | **Rien de l'extérieur** | Aucune police, image ou bibliothèque chargée depuis un autre domaine : la politique de sécurité (CSP) l'interdit, et la politique de confidentialité le promet. | Disponible |
| 8 | **Économe** | Écrans légers, images compressées (WebP sur le site), audios téléchargés une seule fois. | Disponible |

---

## 3. Identité

### 3.1 Nom

« Lahiyar Ouwa Da Yaro » signifie en haoussa « la santé de la mère et de l'enfant ». Le domaine est `lahiyarouwadayaro.com`.

**Statut : Partiel.** Le nom est écrit de plusieurs façons dans le code :

| Variante | Où |
|---|---|
| Lahiyar Ouwa Da Yaro | documentation, admin web (texte alternatif du logo, consignes de l'écran d'inscription des agents) |
| Lahiyar Ouwa Da Yara | site vitrine (titre, logo, politique de confidentialité) |
| Lahiyar Ouwa | nom de l'application sur le téléphone (`android:label`), titre de l'admin web |
| Lahiya Ouwa | écran de bienvenue et onglet Plus de l'application |

Règle à appliquer quand la forme officielle sera confirmée par l'équipe : **un nom long** (titres, documents, site, consignes) et **un nom court** (icône du téléphone, onglet du navigateur), écrits partout de la même façon.

### 3.2 Logo

![Logo de la plateforme](../website/assets/img/logo.png)

Le logo représente une **mère qui tient son bébé contre elle**, dessinée en blanc dans un **cœur rose** en dégradé (du rose vif en bas à gauche vers un rose plus clair en haut à droite). Il dit en une image ce que fait la plateforme : protéger la mère et l'enfant.

| Fichier | Usage |
|---|---|
| `assets/logo_fem.png`, `assets/icon/logo_fem.png` | application : écran de bienvenue, icône du téléphone (générée par `flutter_launcher_icons`) |
| `admin-web/public/logo.png` | admin web : connexion, mot de passe, mon compte |
| `admin-web/public/logo-fond.png` | admin web : filigrane derrière le contenu (opacité 7 % en clair, 5 % en sombre) |
| `website/assets/img/logo.webp`, `logo-full.webp`, `logo-fond.webp`, `logo.png` | site vitrine : en-tête, pied de page, fond du haut de page |
| `website/assets/img/apple-touch-icon.png`, `website/favicon.ico` | icônes de favoris |
| `website/assets/img/og-image.jpg` | aperçu lors d'un partage de lien |

**Règles d'usage**
- Le logo se pose sur un fond blanc ou très clair ; sur un fond sombre, il garde ses couleurs (le cœur rose reste lisible).
- On ne le déforme pas, on ne change pas ses couleurs, on ne l'entoure pas d'un cadre.
- À côté du nom, le logo est à gauche, le nom à droite.
- Dans les documents, il figure sur la couverture et dans l'en-tête de chaque page.

### 3.3 Bande tricolore

Le site vitrine porte en haut de page une **bande de 4 px en trois tiers : vert, blanc cassé, orange** (`.tricolor`, `--brand-green` `#3A9A35`, `#F1F1F1`, `--brand-orange` `#F28C1C`). Elle reprend le soulignement du logo d'origine et évoque les couleurs du drapeau nigérien. Dans le nom du site, « Da Yara » est en vert. **Statut : Disponible** sur le site seulement ; l'application et l'admin web ne l'utilisent pas.

![Site vitrine sur ordinateur : bande tricolore, logo et rose de la marque](captures/design/site-bureau.png)

---

## 4. Couleurs

### 4.1 Rôle des couleurs

Une couleur a **un seul sens** dans toute la plateforme. C'est ce qui permet à une femme qui lit peu de comprendre l'état d'un élément d'un coup d'œil.

| Couleur | Sens | Exemples |
|---|---|---|
| **Rose** | la marque ; l'action principale ; l'élément actif | bouton « Enregistrer », onglet actif, carte de grossesse, liens |
| **Vert** | fait, reçu, traité, tout va bien | vaccin « Reçu », alerte traitée, onglet Vaccin |
| **Orange** | à venir, à surveiller, en cours | vaccin « À venir », alerte « en cours », badge « À valider » |
| **Rouge** | danger, retard, erreur | « En retard », signes de danger, nouvelle alerte, message d'erreur, suppression |
| **Bleu** | information neutre | encadrés d'information, centres de santé |
| **Gris** | texte secondaire, bordures | dates, légendes |

**Statut : Disponible.**

### 4.2 Application mobile

![Couleurs de l'application mobile](captures/design/palette-mobile.png)

| Nom dans le code | Valeur | Usage |
|---|---|---|
| `AppColors.primary` | `#D81B60` | boutons, barre de navigation active, graine du thème Material (`ColorScheme.fromSeed`) |
| `AppColors.primaryText` | `#D81B60`, éclairci en sombre | textes et icônes roses |
| `AppColors.pink` | `#F34D68` | accents, onglet Contraction |
| dégradé de l'accueil | `#E91663` → `#FF7189` | carte de grossesse |
| `AppColors.background` / `Palette.background` | `#FFFBFC` | fond des pages |
| `Palette.surface` | `#FFFFFF` | cartes, en-têtes, champs |
| `AppColors.border` | `#F1E7EA` | bordures des cartes |
| `AppColors.textDark` | `#25242A` | texte principal |
| `AppColors.textMuted` | `#666670` | texte secondaire (au moins 4,7:1 sur les fonds clairs et rosés) |
| `AppColors.success` | `#278451` | vaccin « Reçu », éléments positifs |
| `AppColors.warning` | `#E58A2B` | vaccin « À venir », notifications de conseil |
| `AppColors.danger` | `#C62828` | « En retard », erreurs, danger |
| dégradé de l'onglet Vaccin | `#57B77B` → `#23804C` | en-tête de l'onglet Vaccin |

Les écrans plus anciens (`lib/view/`) écrivent encore leurs couleurs en hexadécimal, toujours à travers `Palette.c()`, `Palette.bg()` ou `Palette.fg()` (§7.1). **Règle pour un nouvel écran** : utiliser `AppColors`, et `Palette` pour tout le reste ; jamais `Colors.white` comme fond ni `Colors.grey` comme texte.

### 4.3 Admin web et espace agent

![Couleurs de l'admin web, thème clair](captures/design/palette-web.png)

![Couleurs de l'admin web, thème sombre](captures/design/palette-web-sombre.png)

| Variable | Clair | Sombre | Usage |
|---|---|---|---|
| `--pink` | `#D81B60` | `#F06292` | boutons principaux, liens, élément actif du menu |
| `--pink-dark` | `#AD1457` | `#F48FB1` | survol |
| `--pink-soft` | `#FCE4EC` | `#3A1F2B` | fond des pastilles roses et des encadrés |
| `--green` / `--green-soft` | `#2E7D32` / `#E8F5E9` | `#81C784` / `#1D3322` | traité, actif |
| `--orange` / `--orange-soft` | `#BF360C` / `#FFF3E0` | `#FFB74D` / `#3A2B17` | en cours, à valider |
| `--red` / `--red-soft` | `#C62828` / `#FFEBEE` | `#EF7A78` / `#3D2020` | nouvelle alerte, erreur |
| `--red-dark` | `#A31515` | `#F4A09E` | bouton de suppression |
| `--blue` / `--blue-soft` / `--blue-text` | `#1565C0` / `#E3F2FD` / `#0D3C78` | `#7FB8F0` / `#1B2A3D` / `#A9CFF7` | encadrés d'information |
| `--on-accent` | `#FFFFFF` | `#141215` | texte posé sur un fond rose ou rouge |
| `--bg` | `#F6F4F5` | `#141215` | fond des pages |
| `--surface` | `#FFFFFF` | `#1E1B1F` | cartes, tableaux, fenêtres |
| `--surface-2` | `#FAF8F9` | `#262227` | en-têtes de tableau, zones secondaires |
| `--text` | `#1F1A1C` | `#F1ECEF` | texte principal |
| `--muted` | `#6B6266` | `#AAA0A6` | texte secondaire |
| `--border` | `#E7E1E4` | `#3A3439` | bordures |

Les fonds sombres de l'admin web (`#141215`, `#1E1B1F`) sont les mêmes que ceux de l'application : les deux produits se ressemblent dans les deux thèmes.

### 4.4 Site vitrine

![Couleurs du site vitrine](captures/design/palette-site.png)

| Variable | Valeur | Usage |
|---|---|---|
| `--pink-600` | `#D81B60` | rose de la marque |
| `--pink-500` | `#E21F66` | boutons (blanc dessus : 4,5:1) |
| `--pink-400` | `#FF5C97` | dégradés |
| `--pink-100`, `--pink-50` | `#FFE4EE`, `#FFF5F8` | fonds rosés |
| `--ink-900`, `--ink-700`, `--ink-500` | `#252333`, `#4A4759`, `#616A78` | titres, texte, texte secondaire |
| `--line` | `#F1DDE5` | filets |
| `--green` | `#2E9E6A` | coches, éléments positifs |
| `--brand-green`, `--brand-orange` | `#3A9A35`, `#F28C1C` | bande tricolore, mot mis en valeur |

### 4.5 Contrastes

Tous les couples texte-fond respectent **4,5:1** (3:1 pour le grand texte et les contours de focus), dans les deux thèmes. Les valeurs ci-dessus tiennent déjà compte des corrections de l'audit du 24 décembre 2026 : par exemple, `--orange` est passé de `#E65100` à `#BF360C`, `textMuted` de `#777780` à `#666670`, `--pink-500` de `#FF2B7A` à `#E21F66`. **Statut : Disponible.** Toute nouvelle couleur de texte doit être vérifiée avant d'être utilisée.

---

## 5. Typographie

### 5.1 Polices

**Règle : aucune police téléchargée.** Chaque interface utilise la police du système, qui est déjà sur l'appareil, ne coûte aucune donnée et ne fait appel à aucun serveur extérieur.

| Interface | Police | Statut |
|---|---|---|
| Application mobile | police du système (Roboto sur Android) | Disponible (l'écran de bienvenue demandait `Nunito`, qui n'était pas fournie : la demande a été retirée le 25 décembre 2026) |
| Admin web | `system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif` | Disponible |
| Site vitrine | même pile (`--font`) | Disponible |

### 5.2 Échelle des tailles

**Application mobile** (tailles relevées dans le code, en points logiques ; elles suivent le réglage de taille du texte du téléphone) :

| Rôle | Taille | Graisse |
|---|---|---|
| Titre d'écran | 17 à 18 | 800 |
| Titre de carte, valeur mise en avant | 15 à 16 | 700 à 800 |
| Texte courant | 13 à 14 | 400 à 500 |
| Texte secondaire, date | 12 | 400 à 600 |
| Pastille, légende | 11 | 700 |

**Admin web** : texte courant 15 px, interligne 1,5 ; titre de page 1,6 rem ; titres avec un interligne de 1,25 ; largeur de lecture des sous-titres limitée à 70 caractères.

**Règles**
- Pas plus de quatre tailles sur un même écran.
- La hiérarchie passe d'abord par la **graisse** et la **couleur**, ensuite par la taille.
- Aucune taille fixe qui empêche l'agrandissement du texte : à 200 %, les écrans doivent défiler, pas déborder (§12).

---

## 6. Icônes et illustrations

### 6.1 Icônes

| Interface | Jeu d'icônes | Règle | Statut |
|---|---|---|---|
| Application mobile | Material Icons de Flutter, en variante **arrondie** (`*_rounded`) le plus souvent | une icône dans une pastille de couleur claire, à gauche du texte ; la couleur suit le sens (§4.1) | Disponible |
| Admin web | icônes **Lucide** (licence ISC) recopiées dans le code (`components/Icon.tsx`), en SVG à trait | trait uniforme, taille du texte ; aucune icône chargée de l'extérieur | Disponible |
| Site vitrine | SVG intégrés dans la page | idem | Disponible |

Toute icône qui agit seule (sans texte) a un **libellé** : `tooltip` dans l'application (lu par TalkBack), `aria-label` ou `title` sur le web.

### 6.2 Illustrations et images

| Image | Où | Rôle |
|---|---|---|
| Femmes enceintes et mères (`assets/img_fem*.png`, `fem1.png`, `img2.png`) | écran de bienvenue de l'application | accueillir, montrer à qui s'adresse l'application |
| Bébé (`assets/img_bebe.png`) | suivi de grossesse | illustrer la croissance |
| Illustrations des signes de danger | écran « Signes de danger » | reconnaître un signe sans lire |
| Femme enceinte en tenue rose (`website/assets/img/maman-hero.webp`) | haut du site vitrine | identification, chaleur |
| Captures de l'application (`website/assets/img/screens/*.webp`) | carrousel du site | montrer l'application réelle |

**Règles**
- Les personnes représentées ressemblent aux utilisatrices : femmes du Sahel, tenues et contextes familiers.
- Les illustrations médicales restent simples, sans détail choquant.
- Sur le site, les images sont en **WebP** ; dans l'application, en PNG.

---

## 7. Thèmes clair et sombre

### 7.1 Application mobile

La femme choisit **Clair**, **Sombre** ou **Système** (Plus › Apparence, ou Menu › Apparence). Le choix est gardé sur le téléphone et appliqué dès le démarrage. **Statut : Disponible.**

Les écrans ont d'abord été dessinés en clair, avec des couleurs écrites en dur. Plutôt que de les redessiner, chaque couleur passe par `Palette` (`lib/core/theme/palette.dart`), qui la transforme en thème sombre selon son rôle :

| Fonction | Pour | En thème sombre |
|---|---|---|
| `Palette.bg(…)` | un fond | les tons très clairs deviennent sombres ; les couleurs d'accent ne changent pas |
| `Palette.fg(…)` | un texte ou une icône | les tons sombres deviennent clairs ; une couleur d'accent trop peu contrastée (le rose, par exemple) est éclaircie, **sans changer de teinte**, jusqu'à 4,5:1 |
| `Palette.c(…)` | une couleur dont le rôle n'est pas connu | les deux transformations |
| `Palette.surface`, `Palette.background` | fonds des cartes et des pages | `#1E1B1F`, `#141215` |

Les ombres et voiles translucides ne changent pas. Au changement de thème, toute l'arborescence de l'écran est reconstruite (`rebuildAllChildren`).

### 7.2 Admin web

Clair, Sombre ou Système, choisi en bas du menu (`ThemeSwitcher`) ; l'attribut `data-theme` de la page porte le choix, et le thème système suit `prefers-color-scheme`. Chaque variable de couleur a sa valeur sombre (§4.3). **Statut : Disponible.**

### 7.3 Site vitrine

**Clair seulement. Statut : Prévu** si l'équipe le souhaite ; aucune règle `prefers-color-scheme` n'existe aujourd'hui.

---

## 8. Mise en page et navigation

### 8.1 Application mobile

![Accueil de l'application : carte de grossesse, cases, rappels et barre de navigation flottante](captures/mobile/mobile-accueil.png)

| Élément | Règle |
|---|---|
| Navigation principale | barre flottante en bas, 5 onglets (Accueil, Cpn, Vaccin, Contraction, Plus), fond `Palette.surface`, coins arrondis de 24, marges de 12 sur les côtés ; l'onglet actif est sur fond rose clair, libellé en rose foncé |
| En-tête | salutation ou titre, haut-parleur « Comment ça marche ? », cloche des notifications ; menu ☰ sur l'accueil |
| Contenu | une colonne, des **cartes** blanches bordées (coins de 18, marge intérieure de 14) ; titres de section en gras au-dessus des groupes de cartes |
| Action principale | bouton plein rose, pleine largeur, 50 de haut, coins de 14 |
| Écran de détail | ouvert par-dessus, avec un bouton retour en haut à gauche |
| Fenêtres | en bas de l'écran (feuille), coins supérieurs de 24, pour les choix et l'urgence |
| Rayons d'angle | 12 à 24 selon la taille de l'élément ; 14, 16 et 18 sont les plus courants |

### 8.2 Admin web

![Tableau de bord de l'admin web : menu latéral, en-tête de page, cartes de chiffres](captures/web/admin-tableau-de-bord.png)

| Élément | Règle |
|---|---|
| Navigation | menu latéral de 264 px à gauche, groupé par rubriques (Pilotage, Comptes, Contenus de l'app, Supervision) ; thème, nom de la personne et déconnexion en bas |
| En-dessous de 900 px | le menu se replie et s'ouvre avec le bouton ☰ |
| En-tête de page | titre (1,6 rem), sous-titre, actions à droite (`PageHeader`) ; le titre devient aussi celui de l'onglet du navigateur |
| Contenu | cartes (coins de 12, ombre légère), tableaux paginés, filtres gardés dans l'adresse |
| Filigrane | le logo, très pâle, derrière le contenu |
| Lien d'évitement | « Aller au contenu », premier élément atteint au clavier |

### 8.3 Espace agent

Même site, pensé pour le **téléphone** : menu replié (☰), **listes en cartes** (`.item-list`) au lieu de tableaux, un bouton « Appeler » (`tel:`) sur chaque femme, pastilles d'état en couleur.

![Accueil de l'espace agent, au format téléphone](captures/web/agent-accueil.png)

### 8.4 Site vitrine

Une seule page, largeur de contenu de 1 160 px au plus, coins de 12, 18 et 28 px, ombres douces teintées de rose. Points de rupture à 1 024, 860 et 560 px : en dessous de 860 px, le menu se replie et les blocs passent en une colonne. Les animations sont coupées quand l'appareil demande moins de mouvement (`prefers-reduced-motion`).

![Site vitrine sur téléphone](captures/design/site-telephone.png)

---

## 9. Composants

### 9.1 Application mobile

Le petit kit commun est dans `lib/widgets/feature_ui.dart` ; les autres composants partagés sont dans `lib/widgets/`.

| Composant | Fichier | Description | Règle |
|---|---|---|---|
| `SurfaceCard` | `feature_ui.dart` | carte blanche bordée, coins de 18, marge de 14 | un bloc d'information par carte |
| `StatusPill` | `feature_ui.dart` | pastille : texte de 11 en gras, couleur du sens sur fond de la même couleur à 12 % | « Reçu », « En retard », « À venir » |
| `SectionLabel` | `feature_ui.dart` | titre de section (14, gras) | au-dessus d'un groupe de cartes |
| `EmptyState` | `feature_ui.dart` | icône, phrase et action quand une liste est vide | toujours proposer l'action suivante |
| `LoadErrorView` | `feature_ui.dart` | message d'erreur et « Réessayer » | jamais d'écran vide après une erreur |
| `PrimaryButton` | `feature_ui.dart` | bouton plein rose, 50 de haut, coins de 14 | une seule action principale par écran |
| `AppLoader` | `app_loader.dart` | trois points roses qui rebondissent l'un après l'autre ; en blanc, taille 22, dans un bouton | remplace l'indicateur circulaire de Flutter, jamais utilisé |
| `SkeletonList`, `Skeleton` | `skeleton.dart` | formes grises avec un reflet qui passe (« shimmer »), à la forme du contenu attendu | pour toute liste qui se charge |
| `ListenButton` | `listen_button.dart` | « Écouter » / « Arrêter », zone tactile de 48 × 48 | sur chaque texte de contenu |
| `TabGuideButton` | `tab_guide_button.dart` | haut-parleur « Comment ça marche ? » de l'en-tête | sur chaque onglet |
| `LanguageMenuButton` | `language_menu_button.dart` | bouton « FR » de choix de la langue des contenus | dans la barre des écrans de contenu |
| `VoiceNoteRecorder` | `voice_note_recorder.dart` | enregistrement d'un message vocal | alerte, assistant |
| Feuille d'urgence | `emergency_sheet.dart` | fenêtre « Urgence / Besoin d'aide » | accessible depuis le menu |
| `ErrorBannerWidget` | `error_banner_widget.dart` | bandeau d'erreur rouge en haut d'un formulaire | erreurs générales (409, réseau) |

![Exemples de composants : cartes, pastilles « Reçu » et « En retard », barre de progression](captures/mobile/mobile-fiche-enfant.png)

### 9.2 Admin web et espace agent

| Composant | Fichier | Description |
|---|---|---|
| `PageHeader` | `components/ui.tsx` | titre, sous-titre, actions ; pose le titre de l'onglet |
| `StatCard` | `components/ui.tsx` | carte de chiffre, avec une teinte (rose, vert, orange, bleu) |
| `Badge` | `components/ui.tsx` | pastille en six teintes : neutre, vert, orange, rouge, bleu, rose |
| `Modal` | `components/ui.tsx` | fenêtre native `<dialog>` : focus gardé dedans, fermeture par Échap |
| `Pagination` | `components/ui.tsx` | pages des tableaux |
| `Loading`, `ErrorBox`, `Empty` | `components/ui.tsx` | chargement (annoncé aux lecteurs d'écran), erreur avec « Réessayer », liste vide |
| Boutons | `index.css` | `.btn` (bordé, coins de 8), `.btn-primary` (rose), `.btn-danger` (rouge), `.btn-ghost` (sans bordure), `.btn-small`, `.btn-block` ; désactivé à 55 % d'opacité |
| `VoicePlayer` | `components/VoicePlayer.tsx` | bouton « Écouter » d'un message vocal |
| `AudioRecorder` | `components/AudioRecorder.tsx` | enregistrement au micro ou choix d'un fichier |
| `ThemeSwitcher` | `components/ThemeSwitcher.tsx` | clair, sombre, système |
| `ZoneSelect` | `components/ZoneSelect.tsx` | choix d'une zone dans l'arbre |
| `Icon` | `components/Icon.tsx` | icônes Lucide |

**Règle** : une nouvelle page utilise ces composants, pas de nouveau style. Un nouveau type de contenu ne crée pas de page : il s'ajoute à `ContentPage` par une déclaration dans `content/configs.tsx`.

![Exemples de composants web : en-tête de page, onglets, tableau, pastilles d'état](captures/web/admin-alertes.png)

### 9.3 États des composants

| État | Application mobile | Web |
|---|---|---|
| Chargement d'une liste | `SkeletonList` | `Loading` |
| Envoi en cours | `AppLoader` blanc dans le bouton, bouton désactivé | bouton désactivé |
| Erreur | `LoadErrorView` ou bandeau rouge | `ErrorBox` |
| Vide | `EmptyState` | `Empty` |
| Désactivé | grisé, non touchable | opacité 55 %, curseur interdit |
| Focus clavier | — | contour plein rose, au moins 3:1 |

---

## 10. Voix, son et langues

La voix fait partie du design : pour beaucoup de femmes, c'est **la** façon d'utiliser l'application.

| Règle | Détail | Statut |
|---|---|---|
| Tout texte de contenu s'écoute | bouton « Écouter » à côté de chaque bloc | Disponible |
| Chaque onglet s'explique | haut-parleur dans l'en-tête ; vraie voix enregistrée par l'équipe, synthèse vocale en secours | Disponible (enregistrements haoussa et zarma à faire) |
| Un seul son à la fois | lancer une lecture arrête la précédente | Disponible |
| La voix correspond au texte | chaque contenu porte sa langue ; un texte non traduit est lu en français | Disponible |
| Parler au lieu d'écrire | micro pour signaler un signe ou poser une question à son agent | Disponible |
| Voix enregistrées lisibles partout | conversion dans le navigateur en WAV 16 kHz mono ; 2 min 40 au plus | Disponible |
| Interface en français | seuls les contenus changent de langue ; les boutons et les titres restent en français | Disponible |

Les langues proposées sont **Français**, **Hausa** et **Zarma** ; une langue que l'équipe n'a pas encore activée est affichée « (bientôt) ».

---

## 11. Rédaction et ton

### 11.1 Ton

| Règle | Exemple tiré de l'application |
|---|---|
| Vouvoyer, avec chaleur | « Nous sommes avec vous à chaque étape. » |
| Phrases courtes, un message par phrase | « Un de ces signes ? N'attendez pas. » |
| Dire quoi faire | « Allez tout de suite au centre de santé le plus proche. » |
| Rester modeste sur le médical | « Je ne remplace pas une consultation. » ; « Votre professionnel de santé pourra l'ajuster après l'échographie. » |
| Mots de tous les jours, sigles expliqués | « consultations prénatales (CPN) » la première fois |
| Pas de culpabilisation | « Rien à prévoir » plutôt que « Vous n'avez rien fait » |

### 11.2 Libellés

- Les boutons commencent par un **verbe** à l'infinitif ou à l'impératif : « Enregistrer », « Ajouter un enfant », « Signaler », « Réessayer », « J'utilise cette méthode ».
- Une action qui efface demande toujours une **confirmation** qui dit ce qui sera perdu (« J'ai compris, je veux tout supprimer »).
- Les messages d'erreur disent **ce qui s'est passé** et **quoi faire** ; les erreurs de saisie s'affichent sous le champ concerné.
- Les dates sont écrites en français (« 6 août 2027 », « Dans 30 jours »), les nombres avec une virgule décimale (« 2,50 kg »).
- Les guillemets sont les guillemets français (« … »), avec espaces.

### 11.3 Contenu médical

Les textes médicaux (calendrier des CPN et des vaccins, signes de danger, réponses de l'assistant) sont **validés par l'équipe de santé** ; le calendrier et les signes de danger relèvent d'une décision de la DSRSE. Un designer ou un développeur ne les reformule pas sans cette validation.

---

## 12. Accessibilité dans le design

Le détail de l'audit WCAG 2.1 AA est dans `docs/accessibilite.md` et le TRD (§10). Les règles de design qui en découlent :

| Règle | Valeur | Statut |
|---|---|---|
| Zone tactile minimale | 48 × 48 (Android) | Disponible |
| Contraste du texte | 4,5:1 ; 3:1 pour le grand texte | Disponible |
| Contour de focus (web) | plein, au moins 3:1 | Disponible |
| Texte agrandi à 200 % | les écrans défilent, rien ne déborde ni ne se coupe | Disponible |
| Icône seule | toujours un libellé (`tooltip`, `aria-label`) | Disponible |
| La couleur ne porte jamais seule le sens | une pastille a un texte (« En retard »), pas seulement une couleur | Disponible |
| Mouvement | animations coupées si l'appareil le demande (site, admin web) ; carrousel du site avec bouton pause | Disponible |
| Langue des pages web | déclarée (`lang="fr"`) | Disponible |
| Test avec des utilisatrices | TalkBack, femmes peu alphabétisées | Prévu |

Une exception est notée : le calendrier de l'écran des dernières règles est le composant standard de Flutter, dont les cases font 42 px de haut (au-dessus du minimum WCAG 2.2 de 24 px, en dessous des 48 px recommandés par Android).

---

## 13. Écarts et évolutions prévues

| # | Écart | Règle concernée | Proposition | Statut |
|---|---|---|---|---|
| 1 | Le nom du produit s'écrit de quatre façons (Da Yaro, Da Yara, Lahiyar Ouwa, Lahiya Ouwa) | §3.1 | fixer un nom long et un nom court, puis les appliquer partout | Prévu (décision de l'équipe) |
| 2 | Fautes sur l'écran de bienvenue : « Sante maternelle et infantile », « Nous sommes la pour vous accompagner », « conseil santé » | §11 | « Santé », « là », « conseils santé » | Disponible (corrigé le 25 décembre 2026) |
| 3 | `Nunito` demandée par l'écran de bienvenue mais non fournie | §5.1 | demande retirée : police du système partout | Disponible (corrigé le 25 décembre 2026) |
| 4 | Les écrans anciens (`lib/view/`) écrivent leurs couleurs en hexadécimal au lieu d'`AppColors` | §4.2 | les ramener à `AppColors` au fil des modifications | Partiel |
| 5 | Site vitrine sans thème sombre | §7.3 | ajouter les valeurs sombres des variables si souhaité | Prévu |
| 6 | Bande tricolore et vert de la marque présents sur le site seulement | §3.3 | décider s'ils font partie de l'identité de l'application et de l'admin web | Prévu (décision de l'équipe) |
| 7 | Entrées du menu Plus sans écran (« Numéros utiles », « À propos », « Conditions d'utilisation ») | §2, principe 3 | les masquer tant qu'elles ne mènent à rien, ou créer les écrans | Prévu |
| 8 | Voix en haoussa et en zarma pas encore enregistrées | §10 | enregistrer les explications des 6 écrans, puis les contenus | Partiel |
| 9 | La balise `theme-color` du site (couleur de la barre du navigateur sur téléphone) vaut encore l'ancien rose `#FF2B7A` | §4.4 | la passer à `#E21F66` ou `#D81B60` | Prévu |
| 10 | Test d'usage avec des femmes peu alphabétisées | §12 | avec l'équipe terrain, sur les parcours de signalement et de rappel | Prévu |

---

## 14. Annexes

### Annexe A — Jetons de design communs

Les valeurs qui doivent rester identiques entre l'application et le web :

| Jeton | Application | Admin web | Site |
|---|---|---|---|
| Rose de la marque | `#D81B60` | `--pink` `#D81B60` | `--pink-600` `#D81B60` |
| Rouge danger | `#C62828` | `--red` `#C62828` | — |
| Fond des pages, sombre | `#141215` | `--bg` `#141215` | — |
| Surface, sombre | `#1E1B1F` | `--surface` `#1E1B1F` | — |
| Police | système | système | système |

### Annexe B — Rayons d'angle et espacements

| Élément | Application | Admin web | Site |
|---|---|---|---|
| Carte | 18 | 12 (`--radius`) | 18 (`--radius-md`) |
| Bouton | 14 | 8 | pilule |
| Pastille | 20 | 99 px (pilule) | pilule |
| Fenêtre / feuille | 24 (haut) | 12 | — |
| Grande carte, bloc de mise en avant | 22 à 24 | — | 28 (`--radius-lg`) |

### Annexe C — Visuels de ce document

| Fichier | Contenu | Production |
|---|---|---|
| `docs/captures/design/palette-*.png` | planches de couleurs | générées à partir des valeurs du code |
| `docs/captures/design/site-*.png` | site vitrine sur ordinateur et sur téléphone | capture locale des fichiers du dépôt |
| `docs/captures/mobile/*.png` | écrans de l'application | téléphone en mode debug, numéros masqués |
| `docs/captures/web/*.png` | écrans de l'admin web et de l'espace agent | démo locale, données fictives |
