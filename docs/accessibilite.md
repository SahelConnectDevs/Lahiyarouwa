# Accessibilité — audit WCAG 2.1 niveau AA

Pour l'équipe technique. Ce document fait partie de l'étape 10 de [NORMES.md](../NORMES.md). Il dit ce qui a été vérifié, comment, ce qui a été corrigé et ce qui reste.

- **Date** : 24 décembre 2026.
- **Périmètre** : le site public (`website/`), l'admin web (espace administrateur et espace agent, `admin-web/`), l'application mobile (`lib/`).
- **Limite** : un outil automatique trouve environ un tiers des problèmes. Un test par des personnes qui utilisent TalkBack, et par des femmes peu alphabétisées, reste nécessaire (voir « Reste à faire »).

## 1. Méthode

| Surface | Outil | Ce qui est vérifié |
|---|---|---|
| Site, admin web | [axe-core](https://github.com/dequelabs/axe-core) 4.11 dans Chrome sans écran (puppeteer-core), règles `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa` | noms des champs et des boutons, structure, langue, ARIA, contraste |
| Site, admin web | mesure du contraste sur le rendu, pour les textes posés sur un dégradé ou une image (qu'axe ne sait pas évaluer) ; calcul depuis les couleurs CSS en cas de doute | contraste 4,5:1 (3:1 pour le grand texte) |
| Site, admin web | parcours au clavier (Tab, Entrée, Échap) dans Chrome | ordre du focus, focus visible, lien d'évitement, menus et fenêtres |
| Admin web | les deux thèmes (clair, sombre) pour chaque page | contraste dans chaque thème |
| Application | `test/accessibility_test.dart` (contrôles intégrés à Flutter), lancé à chaque `flutter test` et donc en CI | zones tactiles (48 × 48 Android, 44 × 44 iOS), libellés pour TalkBack, contraste du texte, texte agrandi à 200 % sans débordement, thèmes clair et sombre |

**Pages auditées**
- Site : accueil, politique de confidentialité, suppression du compte, page 404.
- Admin web, hors connexion : connexion, mot de passe oublié, réinitialisation, définition du mot de passe.
- Admin web, espace administrateur (20 pages) : tableau de bord, alertes, vocaux, indicateurs, zones, messages, assistant, explications, journal, système, utilisatrices, fiche d'une utilisatrice, agents, les six types de contenus, mon compte.
- Admin web, espace agent (8 pages) : accueil, à relancer, bénéficiaires, nouvelle bénéficiaire, fiche, alertes, vocaux, mon compte.
- Application (27 écrans, avec des données de test réalistes : grossesse en cours, un enfant, des rappels, une notification…) :
  - avant la connexion : bienvenue, connexion, inscription, date des dernières règles, accord aux données de santé ;
  - les 5 onglets : accueil, CPN, vaccin, contraction, plus ;
  - infos bébé, infos maman, conseils, signes de danger, signalement depuis l'onglet Contraction, assistant, notifications, rappels, nutrition ;
  - mes enfants, fiche d'un enfant, ajout d'un enfant, planification familiale, fiche d'une méthode ;
  - profil, mot de passe, confidentialité.

L'admin web a été audité avec l'API de démo (`npm run dev:memory`). Le script d'audit est dans [tools/a11y/](../tools/a11y/).

## 2. Résultat

Après corrections : **aucune violation automatique** sur les 4 pages du site et les 32 pages de l'admin web (dans les deux thèmes), et les 81 contrôles de l'application passent (27 écrans : deux thèmes et texte à 200 %).

### Corrigé

**Site public**
- Bouton principal blanc sur dégradé rose : 3,57:1. Le rose clair du dégradé (`--pink-500`) passe de `#ff2b7a` à `#e21f66` : 4,54:1. Le titre en dégradé passe de 2,99 à 3,8:1 (grand texte, minimum 3).
- Texte gris secondaire (`--ink-500`) sur le fond rosé : 4,02:1. Il passe de `#697382` à `#616a78` : 4,58:1.
- Déjà conformes : langue, lien « Aller au contenu », focus visible, menu mobile avec `aria-expanded` et touche Échap, carrousel avec bouton pause et respect de « réduire les animations ».

**Admin web**
- Thème sombre : texte blanc sur les boutons roses et rouges (3,05 et 2,71:1). Une variable `--on-accent` (blanc en clair, quasi noir en sombre) donne 5,6:1 et plus.
- Thème clair : l'orange des badges « À valider » et des encadrés passe de `#e65100` à `#bf360c` (3,45 → 5,1:1). Les liens roses dans les encadrés bleus prennent la couleur de l'encadré, soulignés (4,33:1 avant).
- Contour de focus translucide (rose à 35 %), sous les 3:1 demandés pour un indicateur de focus (1.4.11) : il est maintenant plein.
- Lien « Aller au contenu » ajouté (2.4.1) : la barre latérale compte une vingtaine de liens.
- Titre d'onglet propre à chaque page (2.4.2).
- Au passage : « Ajouter un fiche » devient « Ajouter une fiche ».
- Déjà conformes : fenêtres modales natives (`<dialog>`, focus piégé et touche Échap), erreurs annoncées (`role="alert"`), chargements (`role="status"`), libellés de champs.

**Application**
- Boutons « œil » des mots de passe et bouton retour de l'écran CPN sans libellé pour TalkBack : libellés ajoutés.
- Bouton « Écouter » de 40 px de haut : 48 px.
- Texte gris secondaire (`Colors.grey`, 2,68:1) dans les écrans de connexion, d'inscription, de bienvenue, le menu et les onglets : `#666670` (au moins 4,7:1, y compris sur les fonds rosés). `AppColors.textMuted` passe de `#777780` (4,44:1) à `#666670`.
- Thème sombre : le rose de la marque employé comme texte restait identique (environ 3,4:1 sur fond sombre). `Palette.fg` l'éclaircit maintenant, sans changer sa teinte, jusqu'à 4,5:1 sur le fond sombre le plus clair. `AppColors.primaryText` sert aux textes et icônes roses.
- Écran de bienvenue :
  - « Passer » et le titre sont assombris sur le dégradé ;
  - le bouton « Commencer » quitte `Colors.pink` (blanc dessus : 4,35:1) pour le rose de la marque ;
  - le haut du dégradé ne restait pas sombre en thème sombre : corrigé ;
  - les points de pagination sont annoncés « Page 1 sur 2 » au lieu d'un bouton sans nom.
- Texte agrandi à 200 % : la page de bienvenue défile au lieu de déborder, et les boutons « Se connecter » et « S'inscrire » passent à la ligne.
- Au passage : « Creer » devient « Créer », « a chaque étape » devient « à chaque étape ».
- Deuxième passage, sur les 18 écrans ajoutés au test :
  - **zones tactiles de 48 px** : le haut-parleur « Comment ça marche ? » de chaque onglet faisait 40 px, le choix de la langue 20 px de haut, et les suggestions de l'assistant 37 px ;
  - l'interrupteur « Rappels sur le téléphone » (onglet Plus) n'avait pas de libellé pour TalkBack ;
  - **contrastes** :
    - le libellé de l'onglet actif dans la barre du bas était à 2,99:1, il passe en rose foncé ;
    - les gris secondaires des onglets CPN, Vaccin, Contraction et Plus (environ 3,5 à 4,3:1) passent à 4,5:1 ou plus, et s'éclaircissent en thème sombre ;
    - le rose des boutons « Renseigner la date » (CPN, accueil), « Vaccin reçu » (fiche d'un enfant) et du badge de semaine (infos bébé) est assombri ;
    - en thème sombre, l'encadré « Prêt à commencer » restait blanc avec un texte clair (1,48:1) ;
  - **texte à 200 %** : le centre de l'anneau de progression (infos maman) débordait. Il rétrécit maintenant pour tenir dans l'anneau.

### Exception notée
- Le calendrier de l'écran « Date des dernières règles » est le composant standard de Flutter (`CalendarDatePicker`). Ses cases font 42 px de haut : au-dessus des 24 px de WCAG 2.2 (2.5.8, niveau AA), sous les 48 px recommandés par Android. Le critère 2.5.5 de WCAG 2.1 (44 px) est de niveau AAA. Laissé tel quel.

## 3. Reste à faire

1. **Test avec des utilisatrices** : TalkBack sur un vrai téléphone Android, et un test d'usage avec des femmes peu alphabétisées (icônes, voix, parcours du signalement), avec l'équipe terrain.
2. ~~Écrans de l'app non couverts par le test automatique~~ : fait. Tous les écrans de l'app sont couverts. Il reste des états qui ne sont vus que dans un seul cas (liste vide, erreur, conversation en cours avec l'assistant, minuteur de contractions lancé) et les fenêtres de dialogue (ajout d'une dose, arrêt d'une méthode…).
3. **Fenêtres modales de l'admin web** (création de compte, contenus) : non auditées par axe, car il faut les ouvrir. Le composant est natif et accessible, mais il faut vérifier les formulaires qu'elles contiennent.
4. Refaire l'audit à chaque changement visuel important (commandes dans `tools/a11y/README.md`).
