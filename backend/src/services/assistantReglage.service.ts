import { AssistantReglage } from '../models/AssistantReglage';
import { LANGUES, type Langue } from '../models/Conseil';
import { FaqEntry } from '../models/FaqEntry';
import { DANGER_MESSAGE } from './assistant/danger';
import { normalize } from './assistant/text';

/** Nom des langues, pour l'app et l'admin-web. */
export const LANGUE_LIBELLES: Record<Langue, string> = { fr: 'Français', ha: 'Hausa', dje: 'Zarma' };

export const UNKNOWN_MESSAGE =
  'Je n’ai pas encore de réponse validée à cette question. Posez-la à votre agent communautaire ou au centre de ' +
  'santé. Elle est transmise (sans votre nom) à l’équipe pour enrichir l’assistant.';

export const INTRO_MESSAGE =
  'Je réponds avec des conseils validés par des professionnels de santé. Je ne remplace pas une consultation : ' +
  'en cas de signe inquiétant, allez au centre de santé.';

/** Voix proposées par défaut (codes compris par les moteurs de synthèse Android et iOS). */
const DEFAULT_VOICES: Record<Langue, string> = { fr: 'fr-FR', ha: 'ha-NG', dje: '' };

export interface Reglage {
  langue: Langue;
  libelle: string;
  actif: boolean;
  nom: string;
  intro: string;
  messageInconnu: string;
  messageUrgence: string;
  motsDanger: string[];
  voix: string | null;
  vitesse: number;
}

/**
 * Réglages d'une langue, complétés par les valeurs par défaut (en français :
 * l'équipe les remplace par leur traduction dans l'admin-web).
 */
function withDefaults(langue: Langue, saved?: Partial<Reglage> | null): Reglage {
  return {
    langue,
    libelle: LANGUE_LIBELLES[langue],
    actif: langue === 'fr' ? true : (saved?.actif ?? false),
    nom: saved?.nom || 'Assistant santé',
    intro: saved?.intro || INTRO_MESSAGE,
    messageInconnu: saved?.messageInconnu || UNKNOWN_MESSAGE,
    messageUrgence: saved?.messageUrgence || DANGER_MESSAGE,
    motsDanger: saved?.motsDanger ?? [],
    voix: saved?.voix || DEFAULT_VOICES[langue] || null,
    vitesse: saved?.vitesse ?? 0.5,
  };
}

export async function getReglage(langue: Langue): Promise<Reglage> {
  const saved = await AssistantReglage.findOne({ langue }).lean<Partial<Reglage>>();
  return withDefaults(langue, saved);
}

/** Langues proposées dans l'app (actives), avec ce qu'il faut pour l'écran et la voix. */
export async function activeLanguages() {
  const saved = await AssistantReglage.find().lean<(Partial<Reglage> & { langue: Langue })[]>();
  return LANGUES.map((l) =>
    withDefaults(
      l,
      saved.find((s) => s.langue === l),
    ),
  )
    .filter((r) => r.actif)
    .map(({ langue, libelle, nom, intro, voix, vitesse }) => ({
      langue,
      libelle,
      nom,
      intro,
      voix,
      vitesse,
    }));
}

/** Admin : les réglages de chaque langue, avec l'avancement des traductions. */
export async function listReglages() {
  const [saved, total, byLang] = await Promise.all([
    AssistantReglage.find().lean<(Partial<Reglage> & { langue: Langue })[]>(),
    FaqEntry.countDocuments({ publie: true }),
    Promise.all(
      LANGUES.map((l) =>
        FaqEntry.countDocuments({
          publie: true,
          $or: [{ langue: l }, { [`traductions.${l}.reponse`]: { $nin: [null, ''] } }],
        }),
      ),
    ),
  ]);
  return LANGUES.map((l, i) => ({
    ...withDefaults(
      l,
      saved.find((s) => s.langue === l),
    ),
    questionsTraduites: byLang[i]!,
    questionsTotal: total,
  }));
}

export async function updateReglage(langue: Langue, input: Partial<Reglage>): Promise<Reglage> {
  const update = { ...input };
  if (langue === 'fr') delete update.actif; // le français reste toujours proposé
  await AssistantReglage.findOneAndUpdate(
    { langue },
    { $set: update },
    { upsert: true, runValidators: true },
  );
  return getReglage(langue);
}

/** Un des mots de danger de la langue apparaît-il dans la question ? */
export function mentionsCustomDanger(question: string, mots: string[]): boolean {
  const text = normalize(question);
  return mots.some((mot) => {
    const m = normalize(mot);
    return m.length > 1 && text.includes(m);
  });
}
