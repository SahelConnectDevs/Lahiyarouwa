import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { LANGUES, type Langue } from '../models/Conseil';
import { ONGLETS, TabGuide, type Onglet } from '../models/TabGuide';
import { AppError } from '../utils/AppError';
import { LANGUE_LIBELLES } from './assistantReglage.service';
import { absolutePath, checkAudio } from './voice.service';

/** Taille maximale d'un enregistrement d'explication (≈ 5 min en MP3 128 kb/s). */
export const MAX_GUIDE_AUDIO_BYTES = 5 * 1024 * 1024;

/**
 * Chaque écran : son nom, ce que la femme y voit (pour que le traducteur
 * sache de quoi parle le texte) et l'explication française par défaut. La
 * copie hors ligne de ces textes est dans l'app (`features/lecture/tab_guides.dart`).
 */
export const GUIDE_TABS: Record<Onglet, { titre: string; indications: string; texte: string }> = {
  accueil: {
    titre: 'Accueil',
    indications:
      'Premier onglet en bas de l’écran (icône maison). En haut : « Bonjour » et la date, une cloche (notifications). ' +
      'Puis une carte avec la semaine de grossesse, la date prévue de l’accouchement et la taille du bébé ; la carte ' +
      '« Assistant santé » ; trois cases Bébé, Maman, Conseils ; la prochaine CPN et le prochain vaccin ; les rappels ' +
      'et les conseils du jour. Le haut-parleur est à côté de la cloche.',
    texte:
      'Bienvenue sur l’accueil. En haut, vous voyez votre semaine de grossesse, la date prévue de l’accouchement et ' +
      'la taille de votre bébé. Touchez la carte de l’assistant santé pour poser une question, par écrit ou avec ' +
      'votre voix. Les cases Bébé, Maman et Conseils expliquent la croissance de votre bébé, votre santé, et donnent ' +
      'des conseils pour cette semaine. Plus bas, vous voyez votre prochaine consultation prénatale, votre prochain ' +
      'vaccin, vos rappels et les conseils du jour. La cloche en haut à droite montre vos notifications. En bas de ' +
      'l’écran, touchez les onglets pour changer de page.',
  },
  cpn: {
    titre: 'CPN (consultations prénatales)',
    indications:
      'Deuxième onglet (icône calendrier), titre « Calendrier des CPN ». Une carte par visite au centre de santé ' +
      '(CPN 1, CPN 2…) avec sa période et son état : effectuée, en cours, en retard (rouge), à venir. Toucher une ' +
      'carte ouvre le détail : examens prévus, choses à apporter, bouton « Marquer comme effectuée ».',
    texte:
      'Cette page montre vos consultations prénatales, appelées C P N. Ce sont les visites au centre de santé ' +
      'pendant la grossesse. Chaque carte est une visite, avec la période où il faut y aller. Une visite en rouge ' +
      'est en retard : allez au centre de santé dès que possible. Touchez une carte pour voir les examens prévus et ' +
      'ce qu’il faut apporter. Vous pouvez aussi écouter ces explications. Après la visite, touchez « Marquer comme ' +
      'effectuée ». L’application vous envoie un rappel avant chaque visite.',
  },
  vaccins: {
    titre: 'Vaccins',
    indications:
      'Troisième onglet (icône bébé), titre « Mes vaccins », couleur verte. En haut : nombre de vaccins effectués et ' +
      'à suivre. Puis la liste des vaccins de la mère pendant la grossesse (effectué, à venir, en retard). Toucher ' +
      'un vaccin permet de choisir la date où il a été reçu. Les vaccins des enfants sont ailleurs (Plus › Mes enfants).',
    texte:
      'Cette page montre vos vaccins pendant la grossesse. En haut, vous voyez combien de vaccins sont faits et ' +
      'combien restent à faire. Dans la liste, chaque vaccin indique s’il est effectué, à venir ou en retard. Quand ' +
      'vous avez reçu un vaccin, touchez-le et choisissez la date pour l’enregistrer. Gardez toujours votre carnet ' +
      'de santé et apportez-le au centre. Les vaccins de vos enfants se trouvent dans l’onglet Plus, puis Mes enfants.',
  },
  contractions: {
    titre: 'Contractions',
    indications:
      'Quatrième onglet (icône bouclier). Un grand chronomètre (durée de la contraction, temps depuis le début du ' +
      'suivi), deux cases « Intervalle moyen » et « Durée moyenne », un grand bouton rose « Commencer une ' +
      'contraction » (le même bouton l’arrête), et un bouton « Signaler un signe inquiétant » qui prévient l’agent ' +
      'communautaire (avec message vocal possible).',
    texte:
      'Cette page sert à compter vos contractions. Quand une contraction commence, touchez le grand bouton rose ' +
      '« Commencer une contraction ». Quand elle se termine, touchez-le encore pour l’arrêter. Faites la même chose ' +
      'à chaque contraction. L’application calcule la durée moyenne des contractions et le temps moyen entre deux ' +
      'contractions. Si les contractions deviennent fortes, longues et rapprochées, allez au centre de santé. Si ' +
      'vous perdez du sang ou de l’eau, si vous avez de la fièvre ou très mal, touchez « Signaler un signe ' +
      'inquiétant » : votre agent communautaire est prévenu. Vous pouvez aussi lui envoyer un message vocal. Ces ' +
      'mesures ne remplacent pas l’avis d’un professionnel de santé.',
  },
  plus: {
    titre: 'Plus',
    indications:
      'Cinquième onglet (trois points), titre « Mon espace ». Des rubriques : Mon compte (informations, mot de ' +
      'passe, rappels), Mon suivi (assistant, rappels, enfants, planification familiale, nutrition), Santé & ' +
      'assistance (centres de santé, numéros utiles, signes de danger), Paramètres (langue, apparence, ' +
      'confidentialité), À propos.',
    texte:
      'Cette page regroupe tout le reste de l’application. Dans Mon compte, vous changez vos informations et votre ' +
      'mot de passe, et vous activez les rappels sur le téléphone. Dans Mon suivi, vous trouvez l’assistant santé, ' +
      'vos rappels, les vaccins de vos enfants, la planification familiale et la nutrition. Dans Santé et ' +
      'assistance, vous trouvez les centres de santé, les numéros utiles et les signes de danger. Dans Paramètres, ' +
      'vous choisissez la langue de lecture et l’apparence, et vous décidez si votre agent communautaire peut voir ' +
      'votre suivi.',
  },
  signalement: {
    titre: 'Signaler un signe (écran)',
    indications:
      'Écran ouvert par « Signaler un signe inquiétant » (onglet Contractions ou Plus › Signes de danger). Une liste ' +
      'de signes à cocher (saignement, perte des eaux, fièvre…), un champ de détails, un bouton micro pour ' +
      'enregistrer un message vocal, et un bouton d’envoi à l’agent communautaire.',
    texte:
      'Cette page sert à prévenir votre agent communautaire quand quelque chose vous inquiète. Touchez le signe que ' +
      'vous ressentez. Vous pouvez ajouter des détails par écrit, ou enregistrer un message vocal avec le micro. ' +
      'Puis touchez le bouton pour envoyer. Votre agent vous rappellera. En cas d’urgence, allez tout de suite au ' +
      'centre de santé le plus proche.',
  },
};

interface SavedAudio {
  fichier: string;
  mime: string;
  taille: number;
  duree?: number;
}

interface SavedGuide {
  onglet: Onglet;
  langue: Langue;
  texte?: string;
  audio?: SavedAudio;
  publie: boolean;
  updatedAt?: Date;
}

/** Chemin (relatif à la base de l'API) de l'enregistrement publié ; `v` change à chaque modification. */
function audioPath(g: SavedGuide): string {
  return `/guides/${g.onglet}/${g.langue}/audio?v=${g.updatedAt?.getTime() ?? 0}`;
}

export interface AppGuide {
  onglet: Onglet;
  /** Langue du texte (voix de synthèse à utiliser). */
  langue: Langue;
  texte: string;
  /** Enregistrement à faire écouter à la place du texte, s'il y en a un. */
  audio: { url: string; langue: Langue; duree: number | null } | null;
}

/**
 * App : pour chaque écran, l'explication dans la langue demandée si elle est
 * traduite et publiée (texte et/ou enregistrement), sinon en français.
 */
export async function guidesFor(langue: Langue): Promise<AppGuide[]> {
  const saved = await TabGuide.find({ langue: { $in: ['fr', langue] }, publie: true }).lean<SavedGuide[]>();
  return ONGLETS.map((onglet) => {
    const fr = saved.find((g) => g.onglet === onglet && g.langue === 'fr');
    const frTexte = fr?.texte || GUIDE_TABS[onglet].texte;
    const translated =
      langue !== 'fr' ? saved.find((g) => g.onglet === onglet && g.langue === langue) : undefined;
    const source = translated && (translated.texte || translated.audio) ? translated : fr;
    const audio = source?.audio
      ? { url: audioPath(source), langue: source.langue, duree: source.audio.duree ?? null }
      : null;
    if (source === translated && translated?.texte) return { onglet, langue, texte: translated.texte, audio };
    // Enregistrement seul : le texte français reste la solution de repli (hors ligne...).
    return { onglet, langue: 'fr', texte: frTexte, audio };
  });
}

type AdminAudio = { duree: number | null; taille: number; mime: string } | null;
const adminAudio = (g?: SavedGuide | null): AdminAudio =>
  g?.audio ? { duree: g.audio.duree ?? null, taille: g.audio.taille, mime: g.audio.mime } : null;

export interface AdminGuide {
  onglet: Onglet;
  titre: string;
  indications: string;
  /** Texte français lu aujourd'hui (modifié par l'équipe, sinon celui par défaut). */
  francais: string;
  francaisModifie: boolean;
  francaisAudio: AdminAudio;
  traductions: Record<
    Exclude<Langue, 'fr'>,
    { texte: string; publie: boolean; audio: AdminAudio; updatedAt?: Date } | null
  >;
}

/** Admin-web : chaque écran, ses indications, le français de référence et ses traductions. */
export async function listForAdmin(): Promise<{
  langues: { langue: Langue; libelle: string }[];
  guides: AdminGuide[];
}> {
  const saved = await TabGuide.find().lean<SavedGuide[]>();
  const find = (onglet: Onglet, langue: Langue) =>
    saved.find((s) => s.onglet === onglet && s.langue === langue);
  const translation = (onglet: Onglet, langue: Langue) => {
    const g = find(onglet, langue);
    return g
      ? { texte: g.texte ?? '', publie: g.publie, audio: adminAudio(g), updatedAt: g.updatedAt }
      : null;
  };
  return {
    langues: LANGUES.filter((l) => l !== 'fr').map((langue) => ({
      langue,
      libelle: LANGUE_LIBELLES[langue],
    })),
    guides: ONGLETS.map((onglet) => {
      const fr = find(onglet, 'fr');
      return {
        onglet,
        titre: GUIDE_TABS[onglet].titre,
        indications: GUIDE_TABS[onglet].indications,
        francais: fr?.texte || GUIDE_TABS[onglet].texte,
        francaisModifie: Boolean(fr?.texte),
        francaisAudio: adminAudio(fr),
        traductions: { ha: translation(onglet, 'ha'), dje: translation(onglet, 'dje') },
      };
    }),
  };
}

async function removeFile(fichier?: string): Promise<void> {
  if (fichier) await unlink(absolutePath(fichier)).catch(() => undefined);
}

/** Supprime le document s'il ne contient plus ni texte ni enregistrement. */
async function dropIfEmpty(onglet: Onglet, langue: Langue): Promise<void> {
  await TabGuide.deleteOne({ onglet, langue, texte: { $in: [null, ''] }, audio: { $exists: false } });
}

/**
 * Enregistre le texte d'un écran dans une langue et sa publication. Un texte
 * vide retire le texte (en français : retour au texte par défaut) ; sans
 * enregistrement non plus, la traduction disparaît. Le français est toujours publié.
 */
export async function saveGuide(
  adminId: string,
  onglet: Onglet,
  langue: Langue,
  input: { texte?: string; publie?: boolean },
): Promise<void> {
  const texte = input.texte?.trim() ?? '';
  const publie = langue === 'fr' ? true : Boolean(input.publie);
  await TabGuide.findOneAndUpdate(
    { onglet, langue },
    texte
      ? { $set: { texte, publie, modifiePar: adminId } }
      : { $set: { publie, modifiePar: adminId }, $unset: { texte: 1 } },
    { upsert: Boolean(texte), runValidators: true },
  );
  await dropIfEmpty(onglet, langue);
}

/**
 * Enregistrement d'une vraie voix pour un écran et une langue (remplace le
 * précédent). Une nouvelle traduction reste en brouillon jusqu'à publication.
 */
export async function saveGuideAudio(
  adminId: string,
  onglet: Onglet,
  langue: Langue,
  input: { mime: string; data: Buffer; duree?: number },
): Promise<void> {
  const { mime, ext } = checkAudio(
    input.mime,
    input.data,
    MAX_GUIDE_AUDIO_BYTES,
    'Enregistrement trop lourd (5 Mo au maximum, environ 5 minutes).',
  );
  const fichier = `guides/${onglet}-${langue}-${Date.now()}.${ext}`;
  const full = absolutePath(fichier);
  await mkdir(path.dirname(full), { recursive: true, mode: 0o700 });
  await writeFile(full, input.data, { mode: 0o600 });

  const previous = await TabGuide.findOne({ onglet, langue }).lean<SavedGuide>();
  try {
    await TabGuide.findOneAndUpdate(
      { onglet, langue },
      {
        $set: {
          audio: {
            fichier,
            mime,
            taille: input.data.length,
            duree: input.duree ? Math.min(900, Math.max(1, Math.round(input.duree))) : undefined,
          },
          modifiePar: adminId,
        },
        $setOnInsert: { publie: langue === 'fr' },
      },
      { upsert: true, runValidators: true },
    );
  } catch (error) {
    await removeFile(fichier);
    throw error;
  }
  await removeFile(previous?.audio?.fichier);
}

export async function deleteGuideAudio(onglet: Onglet, langue: Langue): Promise<void> {
  const previous = await TabGuide.findOneAndUpdate(
    { onglet, langue },
    { $unset: { audio: 1 } },
  ).lean<SavedGuide>();
  await removeFile(previous?.audio?.fichier);
  await dropIfEmpty(onglet, langue);
}

/**
 * Fichier d'un enregistrement. Public : seulement publié (contenu éditorial,
 * sans donnée personnelle) ; l'admin écoute aussi les brouillons.
 */
export async function openGuideAudio(
  onglet: Onglet,
  langue: Langue,
  { draft = false } = {},
): Promise<{ path: string; mime: string }> {
  const g = await TabGuide.findOne({ onglet, langue }).lean<SavedGuide>();
  if (!g?.audio || (!draft && !g.publie)) throw AppError.notFound('Enregistrement introuvable.');
  return { path: absolutePath(g.audio.fichier), mime: g.audio.mime };
}
