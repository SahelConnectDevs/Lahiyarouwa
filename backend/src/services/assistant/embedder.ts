/* eslint-disable no-console -- journal de chargement du modèle */

/**
 * Modèle d'embeddings exécuté **sur le VPS** (aucun service externe à chaque
 * question) : transforme une phrase en vecteur de sens, pour retrouver une
 * question validée même formulée autrement. Modèle multilingue léger
 * (multilingual-e5-small, ~120 Mo, ~80 ms par question sur CPU), téléchargé
 * une seule fois dans ASSISTANT_MODEL_DIR puis gardé en cache.
 *
 * Désactivé en test et si ASSISTANT_SEMANTIC=off : l'assistant utilise alors
 * la recherche par mots-clés seule.
 */
export interface Embedder {
  /** Identifiant du modèle : les vecteurs stockés sont recalculés s'il change. */
  readonly id: string;
  /** Un vecteur normalisé (norme 1) par texte. */
  embed(texts: string[]): Promise<number[][]>;
}

export const DEFAULT_MODEL = 'Xenova/multilingual-e5-small';

let override: Embedder | null | undefined;
let loading: Promise<Embedder | null> | null = null;

/** Tests : remplace le modèle (null = pas de modèle). */
export function setEmbedderForTests(embedder: Embedder | null | undefined): void {
  override = embedder;
}

function enabled(): boolean {
  return process.env.NODE_ENV !== 'test' && process.env.ASSISTANT_SEMANTIC !== 'off';
}

async function load(): Promise<Embedder | null> {
  const model = process.env.ASSISTANT_MODEL || DEFAULT_MODEL;
  try {
    const started = Date.now();
    const { pipeline, env } = await import('@huggingface/transformers');
    if (process.env.ASSISTANT_MODEL_DIR) env.cacheDir = process.env.ASSISTANT_MODEL_DIR;
    const extractor = await pipeline('feature-extraction', model, { dtype: 'q8' });
    console.log(`Assistant : modèle ${model} chargé en ${Date.now() - started} ms.`);
    return {
      id: `${model}:q8`,
      async embed(texts) {
        // Préfixe « query: » des deux côtés : on compare des questions entre elles.
        const output = await extractor(
          texts.map((t) => `query: ${t}`),
          { pooling: 'mean', normalize: true },
        );
        return output.tolist() as number[][];
      },
    };
  } catch (error) {
    console.error('Assistant : modèle indisponible, recherche par mots-clés seule.', error);
    loading = null; // nouvel essai à la prochaine question
    return null;
  }
}

/** Le modèle (chargé au premier appel), ou null s'il est désactivé ou indisponible. */
export async function getEmbedder(): Promise<Embedder | null> {
  if (override !== undefined) return override;
  if (!enabled()) return null;
  loading ??= load();
  return loading;
}

/** Charge le modèle en arrière-plan au démarrage, pour que la première question soit rapide. */
export function warmUp(): void {
  void getEmbedder();
}

export function cosine(a: number[], b: number[]): number {
  let dot = 0;
  for (let i = 0; i < a.length; i += 1) dot += a[i]! * b[i]!;
  return dot;
}
