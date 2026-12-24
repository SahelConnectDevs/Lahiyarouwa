# Audit d'accessibilité du site et de l'admin web

Script utilisé pour l'audit WCAG 2.1 AA décrit dans [docs/accessibilite.md](../../docs/accessibilite.md). L'application mobile, elle, est vérifiée par `test/accessibility_test.dart`, à chaque `flutter test`.

Les dépendances (axe-core, puppeteer-core) **ne font pas partie du projet**. Installez-les dans ce dossier le temps de l'audit : `.gitignore` y exclut `node_modules/`, `package.json` et les résultats `*.json`. Le script pilote le Chrome déjà installé : variable `CHROME` pour un autre chemin.

```bash
cd tools/a11y
npm init -y > /dev/null && npm install axe-core@4.11 puppeteer-core@24
```

## Site public

```bash
cd website && python -m http.server 8088 --bind 127.0.0.1   # dans un autre terminal
node audit.mjs site.json - http://127.0.0.1:8088/ http://127.0.0.1:8088/confidentialite.html \
  http://127.0.0.1:8088/suppression-compte.html http://127.0.0.1:8088/404.html
```

## Admin web

1. Lancez l'API de démo (`npm run dev:memory` dans `backend/`) et l'admin web (`npm run dev` dans `admin-web/`).
2. Obtenez un jeton de démo :
   - `POST /api/auth/login` avec `admin@demo.local` (ou `agent@demo.local`) et `demo-password` ;
   - puis `POST /api/auth/login/verify` avec le code affiché dans la console de l'API.
3. Auditez les pages :

```bash
node audit.mjs admin.json "$JETON" http://localhost:5173/ http://localhost:5173/utilisateurs ...
```

**Limite de débit** : l'API accepte 300 requêtes par 15 minutes. Au-delà de 10 pages environ, une ligne « ⚠ erreur(s) API » signale qu'une page n'a pas été chargée normalement. Redémarrez alors l'API de démo et reconnectez-vous.

Les éléments listés dans `incomplete` sont à vérifier à la main. Ce sont souvent des textes posés sur un dégradé : calculez leur contraste depuis les couleurs CSS (4,5:1, ou 3:1 pour un texte d'au moins 24 px, ou 18,66 px en gras).
