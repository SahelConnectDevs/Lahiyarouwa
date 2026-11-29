/**
 * Outils de texte en français pour l'assistant : normalisation, mots
 * significatifs et score de recouvrement (recherche par mots-clés, utilisée
 * seule si le modèle d'embeddings est indisponible, et en appoint sinon).
 */

const STOPWORDS = new Set(
  (
    'a au aux avec ce ces cet cette comment dans de des du elle en est et etre il ils je la le les leur lui ma mais me ' +
    'mes moi mon ne nos notre nous on ou par pas pour qu que quel quelle quelles quels qui sa sans se ses si son sur ta ' +
    'te tes toi ton tu un une vos votre vous y faut peut puis dois doit quoi quand est-ce estce cest ca cela fait faire ' +
    'avoir ai as ont sont suis es sommes etes bien tres plus moins tout tous toute toutes trop deja encore aussi alors ' +
    'fais veux dois peux sais svp merci bonjour'
  ).split(' '),
);

const SPECIAL_LETTERS: Record<string, string> = {
  ɓ: 'b',
  ƙ: 'k',
  ɗ: 'd',
  ƴ: 'y',
  ŋ: 'n',
  ɲ: 'ny',
  ɛ: 'e',
  ɔ: 'o',
};

/** Minuscules, sans accents ni ponctuation, apostrophes retirées. */
export function normalize(text: string): string {
  return (
    text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[’']/g, ' ')
      // Lettres du hausa et du zarma, sinon effacées par le filtre ci-dessous.
      .replace(/[ɓƙɗƴŋɲɛɔ]/g, (c) => SPECIAL_LETTERS[c] ?? c)
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
  );
}

/** Racine grossière : retire pluriels et quelques terminaisons courantes. */
function stem(word: string): string {
  let w = word;
  for (const suffix of ['ements', 'ement', 'ations', 'ation', 'ees', 'ee', 'es', 's', 'x', 'e']) {
    if (w.length > suffix.length + 3 && w.endsWith(suffix)) {
      w = w.slice(0, -suffix.length);
      break;
    }
  }
  return w;
}

/** Mots significatifs (sans mots vides), racinisés. */
export function keywords(text: string): string[] {
  return [
    ...new Set(
      normalize(text)
        .split(' ')
        .filter((w) => w.length > 1 && !STOPWORDS.has(w))
        .map(stem),
    ),
  ];
}

/**
 * Part des mots de la question retrouvés dans le texte candidat, pondérée
 * par la rareté des mots (un mot présent partout compte peu). Entre 0 et 1.
 */
export function overlapScore(query: string[], candidate: Set<string>, idf: Map<string, number>): number {
  if (!query.length) return 0;
  let total = 0;
  let found = 0;
  for (const w of query) {
    const weight = idf.get(w) ?? 1.5;
    total += weight;
    if (candidate.has(w)) found += weight;
  }
  return total ? found / total : 0;
}

/** Poids de rareté des mots sur l'ensemble des formulations. */
export function inverseFrequencies(documents: Set<string>[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const doc of documents) for (const w of doc) counts.set(w, (counts.get(w) ?? 0) + 1);
  const n = documents.length || 1;
  return new Map([...counts].map(([w, c]) => [w, Math.log(1 + n / c)]));
}
