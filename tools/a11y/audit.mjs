// Audit d'accessibilité axe-core (WCAG 2.0/2.1, niveaux A et AA) de pages web,
// en thème clair et en thème sombre. Mode d'emploi : tools/a11y/README.md.
//
//   node audit.mjs <résultat.json> <jeton|-> <url> [url...]
//
// <jeton> : JWT d'un compte admin ou agent de l'API de démo, posé dans le
// sessionStorage de l'admin web ; « - » pour une page publique.
// Variables : CHROME (chemin du navigateur), THEMES (« light,dark » par défaut).
import fs from 'node:fs';
import puppeteer from 'puppeteer-core';

const [out, token, ...urls] = process.argv.slice(2);
if (!out || !urls.length) {
  console.error('Usage : node audit.mjs <résultat.json> <jeton|-> <url> [url...]');
  process.exit(2);
}
const axeSource = fs.readFileSync(new URL('./node_modules/axe-core/axe.min.js', import.meta.url), 'utf8');
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
});

const results = [];
for (const url of urls) {
  for (const theme of (process.env.THEMES ?? 'light,dark').split(',')) {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 900 });
    await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: theme }]);
    // Une page dont l'API a répondu en erreur (429 de la limite de débit,
    // 401...) n'est pas la vraie page : c'est signalé dans le résultat.
    let apiErrors = 0;
    page.on('response', (res) => {
      if (res.url().includes('/api/') && res.status() >= 400) apiErrors += 1;
    });
    if (token && token !== '-') {
      await page.evaluateOnNewDocument((t) => sessionStorage.setItem('lahiyarouwa-admin-token', t), token);
    }
    await page.goto(url, { waitUntil: 'networkidle0', timeout: 60000 });
    await new Promise((resolve) => setTimeout(resolve, 800));
    await page.evaluate(axeSource);
    const r = await page.evaluate(() =>
      // eslint-disable-next-line no-undef
      axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } }),
    );
    results.push({
      url,
      theme,
      apiErrors,
      violations: r.violations.map((v) => ({
        id: v.id,
        impact: v.impact,
        help: v.help,
        nodes: v.nodes.map((n) => ({ target: n.target.join(' '), summary: n.failureSummary, html: n.html.slice(0, 200) })),
      })),
      // À vérifier à la main (souvent : texte sur un dégradé ou une image).
      incomplete: r.incomplete.map((v) => ({
        id: v.id,
        nodes: v.nodes.map((n) => ({ target: n.target.join(' '), why: n.any[0]?.message, html: n.html.slice(0, 120) })),
      })),
    });
    await page.close();
  }
}
await browser.close();

fs.writeFileSync(out, JSON.stringify(results, null, 2));
for (const p of results) {
  const warn = p.apiErrors ? ` — ⚠ ${p.apiErrors} erreur(s) API` : '';
  console.log(`\n# ${p.url} [${p.theme}] — ${p.violations.length} règle(s) en échec${warn}`);
  for (const v of p.violations) console.log(`  [${v.impact}] ${v.id} (${v.nodes.length}) ${v.help}`);
}
