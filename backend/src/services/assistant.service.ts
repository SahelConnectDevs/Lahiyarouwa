import { createHash } from 'node:crypto';

import type { QueryFilter } from 'mongoose';

import {
  AssistantQuestion,
  type AssistantQuestionDocument,
  type AssistantStatut,
} from '../models/AssistantQuestion';
import type { Langue } from '../models/Conseil';
import { FaqEntry, type FaqEntryDocument } from '../models/FaqEntry';
import { AppError } from '../utils/AppError';
import { addDays } from '../utils/dates';
import { paginated, type Pagination } from '../utils/pagination';
import { mentionsDanger } from './assistant/danger';
import { cosine, getEmbedder, type Embedder } from './assistant/embedder';
import { inverseFrequencies, keywords, overlapScore } from './assistant/text';
import { getReglage, mentionsCustomDanger } from './assistantReglage.service';
import { makeContentService } from './content.service';

// Assistant santé « FAQ intelligente » (option A) : il ne rédige jamais. Il
// retrouve, parmi les questions-réponses validées, celle qui correspond à la
// question posée — par le sens (modèle d'embeddings local) et par les mots —
// et renvoie sa réponse telle quelle. Sinon, il le dit et oriente vers
// l'agent ou le centre de santé. Un signe de danger déclenche toujours
// l'orientation vers le centre de santé et l'alerte.

export const faqAdmin = makeContentService<FaqEntryDocument>(FaqEntry, {
  label: 'Question',
  sort: { categorie: 1, ordre: 1 },
  uniqueField: 'code',
});

/**
 * Seuils de décision. Avec le modèle : similarité cosinus (multilingual-e5,
 * dont les scores sont resserrés : ~0,80 sans rapport, ≥ 0,90 même question)
 * légèrement complétée par les mots-clés. Sans modèle : part des mots retrouvés.
 */
export const THRESHOLDS = {
  semantique: { reponse: 0.888, suggestion: 0.86 },
  lexicale: { reponse: 0.6, suggestion: 0.34 },
};
const MAX_SUGGESTIONS = 3;

interface IndexedEntry {
  id: string;
  question: string;
  reponse: string;
  categorie: string;
  valideePar: string | null;
  phrases: Set<string>[];
  vectors: number[][] | null;
}

interface Index {
  key: string;
  entries: IndexedEntry[];
  idf: Map<string, number>;
}

const indexes = new Map<Langue, Index>();

interface Traduction {
  question?: string | null;
  variantes?: string[] | null;
  reponse?: string | null;
}

/** Texte d'une entrée dans une langue : l'original, sa traduction, ou null. */
function textIn(doc: FaqEntryDocument, langue: Langue) {
  if (doc.langue === langue) {
    return { question: doc.question, variantes: doc.variantes ?? [], reponse: doc.reponse };
  }
  const t = doc.traductions?.get(langue) as Traduction | undefined;
  if (!t?.question || !t.reponse) return null;
  return { question: t.question, variantes: t.variantes ?? [], reponse: t.reponse };
}

/** Filtre Mongo : entrées publiées disponibles dans la langue (originales ou traduites). */
function availableIn(langue: Langue) {
  return {
    publie: true,
    $or: [
      { langue },
      {
        [`traductions.${langue}.question`]: { $nin: [null, ''] },
        [`traductions.${langue}.reponse`]: { $nin: [null, ''] },
      },
    ],
  };
}

function embeddingsKey(embedder: Embedder, phrases: string[]): string {
  return `${embedder.id}:${createHash('sha256').update(phrases.join('\n')).digest('hex').slice(0, 16)}`;
}

/** Vecteurs d'une entrée dans une langue : ceux stockés s'ils sont à jour, sinon calculés et stockés. */
async function vectorsFor(
  doc: FaqEntryDocument,
  langue: Langue,
  phrases: string[],
  embedder: Embedder,
): Promise<number[][]> {
  const expected = embeddingsKey(embedder, phrases);
  const original = doc.langue === langue;
  const stored = original
    ? { cle: doc.embeddingsCle, vecteurs: doc.toObject().embeddings as unknown as number[][] | undefined }
    : (doc.toObject({ flattenMaps: true }).embeddingsTraductions?.[langue] as
        { cle?: string; vecteurs?: number[][] } | undefined);
  if (stored?.cle === expected && stored.vecteurs?.length === phrases.length) return stored.vecteurs;

  const vectors = await embedder.embed(phrases);
  // timestamps: false : ne pas modifier updatedAt (sinon l'index se reconstruirait encore).
  await FaqEntry.updateOne(
    { _id: doc._id },
    {
      $set: original
        ? { embeddings: vectors, embeddingsCle: expected }
        : { [`embeddingsTraductions.${langue}`]: { cle: expected, vecteurs: vectors } },
    },
    { timestamps: false },
  );
  return vectors;
}

/**
 * Index en mémoire des questions publiées d'une langue (originales ou
 * traduites), reconstruit quand la base change (nombre ou date de dernière
 * modification) ou que le modèle change. Les vecteurs manquants sont calculés
 * puis stockés en base.
 */
async function getIndex(langue: Langue, embedder: Embedder | null): Promise<Index> {
  const filter = availableIn(langue);
  const [count, latest] = await Promise.all([
    FaqEntry.countDocuments(filter),
    FaqEntry.findOne(filter, 'updatedAt').sort({ updatedAt: -1 }),
  ]);
  const key = `${count}:${latest?.updatedAt?.getTime() ?? 0}:${embedder?.id ?? 'lexical'}`;
  const cached = indexes.get(langue);
  if (cached?.key === key) return cached;

  const docs = await FaqEntry.find(filter)
    .select('+embeddings +embeddingsCle +embeddingsTraductions')
    .sort({ ordre: 1 });
  const entries: IndexedEntry[] = [];
  for (const doc of docs) {
    const text = textIn(doc, langue);
    if (!text) continue;
    const phrases = [text.question, ...text.variantes];
    entries.push({
      id: doc._id.toString(),
      question: text.question,
      reponse: text.reponse,
      categorie: doc.categorie,
      valideePar: doc.valideePar ?? null,
      phrases: phrases.map((p) => new Set(keywords(p))),
      vectors: embedder ? await vectorsFor(doc, langue, phrases, embedder) : null,
    });
  }
  const index = { key, entries, idf: inverseFrequencies(entries.flatMap((e) => e.phrases)) };
  indexes.set(langue, index);
  return index;
}

export interface AssistantAnswer {
  /** Identifiant de la question enregistrée (pour donner son avis). */
  id: string;
  statut: AssistantStatut;
  urgence: boolean;
  messageUrgence: string | null;
  reponse: { id: string; question: string; reponse: string; categorie: string } | null;
  /** Message quand aucune réponse validée ne correspond. */
  message: string | null;
  /** Autres questions proches, à proposer en un toucher. */
  suggestions: { id: string; question: string }[];
}

/** Répond à une question : réponse validée, suggestions, et orientation en cas de danger. */
export async function ask(question: string, langue: Langue = 'fr'): Promise<AssistantAnswer> {
  const reglage = await getReglage(langue);
  // Les signes de danger en français sont toujours cherchés (beaucoup mélangent les langues).
  const urgence = mentionsDanger(question) || mentionsCustomDanger(question, reglage.motsDanger);
  const embedder = await getEmbedder();
  const index = await getIndex(langue, embedder);
  const queryWords = keywords(question);
  const queryVector = embedder && index.entries.length ? (await embedder.embed([question]))[0]! : null;
  const mode = queryVector ? 'semantique' : 'lexicale';
  const limits = THRESHOLDS[mode];

  const ranked = index.entries
    .map((entry) => {
      const lexical = Math.max(0, ...entry.phrases.map((p) => overlapScore(queryWords, p, index.idf)));
      const semantic =
        queryVector && entry.vectors ? Math.max(...entry.vectors.map((v) => cosine(queryVector, v))) : null;
      // Avec le modèle, les mots-clés départagent seulement (petit bonus).
      const score = semantic === null ? lexical : semantic + 0.02 * lexical;
      return { entry, score };
    })
    .sort((a, b) => b.score - a.score);

  const best = ranked[0];
  const answered = best !== undefined && best.score >= limits.reponse;
  const suggestions = ranked
    .slice(answered ? 1 : 0)
    .filter((r) => r.score >= limits.suggestion)
    .slice(0, MAX_SUGGESTIONS)
    .map((r) => ({ id: r.entry.id, question: r.entry.question }));

  const log = await AssistantQuestion.create({
    question: question.slice(0, 500),
    langue,
    statut: answered ? 'repondu' : 'inconnu',
    urgence,
    faq: answered ? best.entry.id : undefined,
    score: best ? Math.round(best.score * 1000) / 1000 : undefined,
    methode: mode,
  });

  return {
    id: log._id.toString(),
    statut: answered ? 'repondu' : 'inconnu',
    urgence,
    messageUrgence: urgence ? reglage.messageUrgence : null,
    reponse: answered
      ? {
          id: best.entry.id,
          question: best.entry.question,
          reponse: best.entry.reponse,
          categorie: best.entry.categorie,
        }
      : null,
    message: answered ? null : reglage.messageInconnu,
    suggestions,
  };
}

/** « Cette réponse vous a-t-elle aidée ? » — une seule fois par question. */
export async function feedback(questionId: string, utile: boolean): Promise<void> {
  const res = await AssistantQuestion.updateOne(
    { _id: questionId, utile: { $exists: false } },
    { $set: { utile } },
  );
  if (res.matchedCount === 0 && !(await AssistantQuestion.exists({ _id: questionId }))) {
    throw AppError.notFound('Question introuvable.');
  }
}

/** Questions fréquentes proposées à l'ouverture de l'assistant. */
export async function starterQuestions(langue: Langue = 'fr', limit = 6) {
  const docs = await FaqEntry.find(availableIn(langue), 'question langue traductions')
    .sort({ ordre: 1 })
    .limit(limit);
  return docs.map((d) => ({ id: d._id.toString(), question: textIn(d, langue)!.question }));
}

/** Une entrée publiée (suggestion touchée) : enregistrée comme question répondue. */
export async function getPublished(id: string, langue: Langue = 'fr') {
  const doc = await FaqEntry.findOne({ _id: id, publie: true });
  if (!doc) throw AppError.notFound('Question introuvable.');
  // Pas encore traduite : la version d'origine plutôt que rien.
  const text = textIn(doc, langue) ?? { question: doc.question, reponse: doc.reponse };
  return { id: doc._id.toString(), question: text.question, reponse: text.reponse, categorie: doc.categorie };
}

// --- Admin : amélioration de la base ----------------------------------------

export async function stats(jours = 30) {
  const since = addDays(new Date(), -jours);
  const rows = await AssistantQuestion.aggregate<{
    _id: null;
    total: number;
    repondues: number;
    urgences: number;
    utiles: number;
    pasUtiles: number;
  }>([
    { $match: { date: { $gte: since } } },
    {
      $group: {
        _id: null,
        total: { $sum: 1 },
        repondues: { $sum: { $cond: [{ $eq: ['$statut', 'repondu'] }, 1, 0] } },
        urgences: { $sum: { $cond: ['$urgence', 1, 0] } },
        utiles: { $sum: { $cond: [{ $eq: ['$utile', true] }, 1, 0] } },
        pasUtiles: { $sum: { $cond: [{ $eq: ['$utile', false] }, 1, 0] } },
      },
    },
  ]);
  const r = rows[0] ?? { total: 0, repondues: 0, urgences: 0, utiles: 0, pasUtiles: 0 };
  return {
    jours,
    total: r.total,
    repondues: r.repondues,
    sansReponse: r.total - r.repondues,
    urgences: r.urgences,
    utiles: r.utiles,
    pasUtiles: r.pasUtiles,
    tauxReponse: r.total ? Math.round((r.repondues / r.total) * 1000) / 10 : null,
  };
}

/** Questions posées (anonymes) : sans réponse, ou réponses jugées peu utiles. */
export async function listQuestions(
  filter: { statut?: AssistantStatut; utile?: boolean },
  pagination: Pagination,
) {
  const query: QueryFilter<AssistantQuestionDocument> = {};
  if (filter.statut) query.statut = filter.statut;
  if (filter.utile !== undefined) query.utile = filter.utile;
  const [rows, total] = await Promise.all([
    AssistantQuestion.find(query)
      .sort({ date: -1 })
      .skip(pagination.skip)
      .limit(pagination.limit)
      .populate<{ faq: { question: string } | null }>('faq', 'question'),
    AssistantQuestion.countDocuments(query),
  ]);
  return paginated(
    rows.map((r) => ({
      id: r._id.toString(),
      date: r.date,
      question: r.question,
      statut: r.statut,
      urgence: r.urgence,
      score: r.score ?? null,
      methode: r.methode ?? null,
      utile: r.utile ?? null,
      faq: r.faq ? { question: r.faq.question } : null,
    })),
    total,
    pagination,
  );
}

/** Tests : vide le cache des index. */
export function resetIndexCache(): void {
  indexes.clear();
}
