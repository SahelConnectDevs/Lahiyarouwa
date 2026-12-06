import { LANGUES, type Langue } from '../models/Conseil';
import { ONGLETS, TabGuide, type Onglet } from '../models/TabGuide';
import { LANGUE_LIBELLES } from './assistantReglage.service';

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

interface SavedGuide {
  onglet: Onglet;
  langue: Langue;
  texte: string;
  publie: boolean;
  updatedAt?: Date;
}

/**
 * App : l'explication de chaque écran dans la langue demandée si elle est
 * traduite et publiée, sinon en français. `langue` dit avec quelle voix la lire.
 */
export async function guidesFor(
  langue: Langue,
): Promise<{ onglet: Onglet; langue: Langue; texte: string }[]> {
  const saved = await TabGuide.find({ langue: { $in: ['fr', langue] }, publie: true }).lean<SavedGuide[]>();
  return ONGLETS.map((onglet) => {
    const translated = langue !== 'fr' && saved.find((g) => g.onglet === onglet && g.langue === langue);
    if (translated) return { onglet, langue, texte: translated.texte };
    const fr = saved.find((g) => g.onglet === onglet && g.langue === 'fr');
    return { onglet, langue: 'fr' as Langue, texte: fr?.texte ?? GUIDE_TABS[onglet].texte };
  });
}

export interface AdminGuide {
  onglet: Onglet;
  titre: string;
  indications: string;
  /** Texte français lu aujourd'hui (modifié par l'équipe, sinon celui par défaut). */
  francais: string;
  francaisModifie: boolean;
  traductions: Record<Exclude<Langue, 'fr'>, { texte: string; publie: boolean; updatedAt?: Date } | null>;
}

/** Admin-web : chaque écran, ses indications, le français de référence et ses traductions. */
export async function listForAdmin(): Promise<{
  langues: { langue: Langue; libelle: string }[];
  guides: AdminGuide[];
}> {
  const saved = await TabGuide.find().lean<SavedGuide[]>();
  const pick = (onglet: Onglet, langue: Langue) => {
    const g = saved.find((s) => s.onglet === onglet && s.langue === langue);
    return g ? { texte: g.texte, publie: g.publie, updatedAt: g.updatedAt } : null;
  };
  return {
    langues: LANGUES.filter((l) => l !== 'fr').map((langue) => ({
      langue,
      libelle: LANGUE_LIBELLES[langue],
    })),
    guides: ONGLETS.map((onglet) => {
      const fr = pick(onglet, 'fr');
      return {
        onglet,
        titre: GUIDE_TABS[onglet].titre,
        indications: GUIDE_TABS[onglet].indications,
        francais: fr?.texte ?? GUIDE_TABS[onglet].texte,
        francaisModifie: Boolean(fr),
        traductions: { ha: pick(onglet, 'ha'), dje: pick(onglet, 'dje') },
      };
    }),
  };
}

/**
 * Enregistre le texte d'un écran dans une langue. Un texte vide supprime la
 * traduction (ou, en français, revient au texte par défaut). Le français est
 * toujours publié.
 */
export async function saveGuide(
  adminId: string,
  onglet: Onglet,
  langue: Langue,
  input: { texte?: string; publie?: boolean },
): Promise<void> {
  const texte = input.texte?.trim() ?? '';
  if (!texte) {
    await TabGuide.deleteOne({ onglet, langue });
    return;
  }
  await TabGuide.findOneAndUpdate(
    { onglet, langue },
    { $set: { texte, publie: langue === 'fr' ? true : Boolean(input.publie), modifiePar: adminId } },
    { upsert: true, runValidators: true },
  );
}
