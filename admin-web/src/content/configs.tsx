import type { ReactNode } from 'react';

import type { ContentItem } from '../api/types';
import { Badge } from '../components/ui';
import type { Field, Option } from './contentForm';

export interface ContentConfig {
  /** Segment d'URL, identique côté API (/admin/<path>) et côté admin-web (/contenus/<path>). */
  path: string;
  title: string;
  subtitle: string;
  singular: string;
  /** Article + nom, pour les messages : "ce conseil", "cette méthode". */
  thisOne: string;
  titleField: string;
  fields: Field[];
  columns: { label: string; render(item: ContentItem): ReactNode; className?: string }[];
  filters?: { name: string; label: string; options: Option[] }[];
  /**
   * Contenu traduisible : chaque ligne en français a une action « Traduire »
   * qui crée une copie dans une autre langue, à traduire puis publier.
   */
  translatable?: boolean;
}

const opts = (labels: Record<string, string>): Option[] =>
  Object.entries(labels).map(([value, label]) => ({ value, label }));

const CATEGORIES_CONSEIL = {
  grossesse: 'Grossesse',
  bebe: 'Bébé',
  nutrition: 'Nutrition',
  planning_familial: 'Planification familiale',
  hygiene: 'Hygiène',
  general: 'Général',
};
const LANGUES = { fr: 'Français', ha: 'Hausa', dje: 'Zarma' };
const FAQ_CATEGORIES = {
  grossesse: 'Grossesse',
  accouchement: 'Accouchement',
  bebe: 'Bébé',
  vaccination: 'Vaccination',
  nutrition: 'Nutrition',
  planning_familial: 'Planification familiale',
  hygiene: 'Hygiène',
  general: 'Général',
};
const NUTRITION_PERIODES = { grossesse: 'Grossesse', allaitement: 'Allaitement', enfant: 'Enfant' };
const CIBLES = { maman: 'Maman', enfant: 'Enfant' };
const PF_CATEGORIES = { longue: 'Longue durée', courte: 'Courte durée', urgence: 'Urgence' };
const PF_EFFICACITES = { tres_efficace: 'Très efficace', efficace: 'Efficace', depend_usage: 'Dépend de l’usage' };
const RAPPEL_MODES = {
  aucun: 'Aucun rappel',
  quotidien: 'Quotidien (prise chaque jour)',
  intervalle: 'Intervalle (geste à refaire)',
  echeance: 'Échéance (date de fin)',
};

const label = (labels: Record<string, string>, value: unknown) => labels[String(value)] ?? String(value ?? '—');
const yesNo = (value: unknown, yes: string, no: string) =>
  value ? <Badge tone="green">{yes}</Badge> : <Badge>{no}</Badge>;
const weeks = (min: unknown, max: unknown) =>
  min == null && max == null ? <span className="muted">Toutes</span> : `${min ?? 0} – ${max ?? '…'} SA`;

/** Champs de traduction d'une question-réponse dans une langue. */
function translationFields(code: string, name: string): Field[] {
  return [
    {
      name: `traductions.${code}.question`,
      label: `Question en ${name}`,
      type: 'text',
      max: 300,
      wide: true,
      section: `Traduction en ${name}`,
      sectionHint: `Facultatif. Une fois la question et la réponse traduites, elles sont proposées aux utilisatrices qui ont choisi le ${name} (si la langue est activée dans « Assistant santé › Langues et voix »).`,
    },
    {
      name: `traductions.${code}.variantes`,
      label: `Autres formulations en ${name}`,
      type: 'list',
      hint: 'Une par ligne.',
      wide: true,
    },
    { name: `traductions.${code}.reponse`, label: `Réponse en ${name}`, type: 'textarea', max: 3000, rows: 5, wide: true },
  ];
}

function translationBadges(item: ContentItem) {
  const t = (item.traductions ?? {}) as Record<string, { question?: string | null; reponse?: string | null } | null>;
  const done = (['ha', 'dje'] as const).filter((code) => t[code]?.question && t[code]?.reponse);
  return done.length ? (
    <span className="badges">
      {done.map((code) => (
        <Badge key={code} tone="blue">
          {LANGUES[code]}
        </Badge>
      ))}
    </span>
  ) : (
    <span className="muted">—</span>
  );
}

const CODE_HINT = 'Identifiant stable utilisé par l’app : minuscules, chiffres et tirets. Évitez de le modifier.';

export const CONTENT_CONFIGS: Record<string, ContentConfig> = {
  conseils: {
    path: 'conseils',
    translatable: true,
    title: 'Conseils santé',
    subtitle: 'Les conseils affichés aux femmes dans l’application. Seuls les conseils publiés sont visibles.',
    singular: 'conseil',
    thisOne: 'ce conseil',
    titleField: 'titre',
    fields: [
      { name: 'titre', label: 'Titre', type: 'text', required: true, max: 200, wide: true },
      { name: 'contenu', label: 'Contenu', type: 'textarea', required: true, max: 10000, rows: 6, wide: true },
      { name: 'categorie', label: 'Catégorie', type: 'select', required: true, options: opts(CATEGORIES_CONSEIL) },
      { name: 'langue', label: 'Langue', type: 'select', options: opts(LANGUES), defaultValue: 'fr' },
      {
        name: 'semaineMin',
        label: 'À partir de la semaine',
        type: 'number',
        min: 0,
        max: 45,
        nullable: true,
        hint: 'Semaine de grossesse (facultatif).',
      },
      { name: 'semaineMax', label: 'Jusqu’à la semaine', type: 'number', min: 0, max: 45, nullable: true },
      { name: 'icone', label: 'Icône', type: 'text', max: 60, placeholder: 'water_drop', hint: 'Nom d’icône Material.' },
      { name: 'ordre', label: 'Ordre d’affichage', type: 'number' },
      { name: 'publie', label: 'Publié dans l’application', type: 'checkbox', defaultValue: false, wide: true },
    ],
    columns: [
      { label: 'Titre', render: (c) => <strong>{String(c.titre)}</strong> },
      { label: 'Catégorie', render: (c) => label(CATEGORIES_CONSEIL, c.categorie) },
      { label: 'Langue', render: (c) => label(LANGUES, c.langue) },
      { label: 'Semaines', render: (c) => weeks(c.semaineMin, c.semaineMax), className: 'nowrap' },
      { label: 'État', render: (c) => yesNo(c.publie, 'Publié', 'Brouillon') },
    ],
    filters: [
      { name: 'categorie', label: 'Toutes les catégories', options: opts(CATEGORIES_CONSEIL) },
      { name: 'langue', label: 'Toutes les langues', options: opts(LANGUES) },
    ],
  },

  'assistant-faq': {
    path: 'assistant-faq',
    title: 'Assistant santé : questions-réponses',
    subtitle:
      'L’assistant ne rédige jamais : il renvoie la réponse validée la plus proche de la question posée. Ajoutez plusieurs formulations pour qu’il la retrouve.',
    singular: 'question',
    thisOne: 'cette question',
    titleField: 'question',
    fields: [
      { name: 'question', label: 'Question', type: 'text', required: true, max: 300, wide: true },
      { name: 'code', label: 'Code', type: 'text', required: true, pattern: '[a-z0-9\\-]{2,60}', hint: CODE_HINT },
      { name: 'categorie', label: 'Catégorie', type: 'select', required: true, options: opts(FAQ_CATEGORIES) },
      {
        name: 'variantes',
        label: 'Autres formulations',
        type: 'list',
        hint: 'Une par ligne, avec les mots des femmes (ex. « Mon bébé a la diarrhée »).',
        wide: true,
      },
      { name: 'reponse', label: 'Réponse validée', type: 'textarea', required: true, max: 3000, rows: 6, wide: true },
      {
        name: 'valideePar',
        label: 'Validée par',
        type: 'text',
        max: 120,
        placeholder: 'Nom et fonction du professionnel de santé',
        hint: 'Vide = à faire valider.',
      },
      { name: 'langue', label: 'Langue d’origine', type: 'select', options: opts(LANGUES), defaultValue: 'fr' },
      { name: 'ordre', label: 'Ordre (questions proposées en premier)', type: 'number' },
      { name: 'publie', label: 'Utilisée par l’assistant', type: 'checkbox', defaultValue: false, wide: true },
      ...translationFields('ha', 'Hausa'),
      ...translationFields('dje', 'Zarma'),
    ],
    columns: [
      { label: 'Question', render: (f) => <strong>{String(f.question)}</strong> },
      { label: 'Catégorie', render: (f) => label(FAQ_CATEGORIES, f.categorie) },
      { label: 'Traductions', render: (f) => translationBadges(f) },
      {
        label: 'Validation',
        render: (f) => (f.valideePar ? <Badge tone="green">{String(f.valideePar)}</Badge> : <Badge tone="orange">À valider</Badge>),
      },
      { label: 'État', render: (f) => yesNo(f.publie, 'Publiée', 'Brouillon') },
    ],
    filters: [
      { name: 'categorie', label: 'Toutes les catégories', options: opts(FAQ_CATEGORIES) },
      { name: 'langue', label: 'Toutes les langues', options: opts(LANGUES) },
    ],
  },

  nutrition: {
    path: 'nutrition',
    translatable: true,
    title: 'Fiches nutrition',
    subtitle:
      'Conseils alimentaires pendant la grossesse, l’allaitement et selon l’âge de l’enfant, avec des aliments locaux.',
    singular: 'fiche',
    thisOne: 'cette fiche',
    titleField: 'titre',
    fields: [
      { name: 'titre', label: 'Titre', type: 'text', required: true, max: 200, wide: true },
      { name: 'code', label: 'Code', type: 'text', required: true, pattern: '[a-z0-9\\-]{2,60}', hint: CODE_HINT },
      { name: 'periode', label: 'Pour', type: 'select', required: true, options: opts(NUTRITION_PERIODES) },
      { name: 'contenu', label: 'Contenu', type: 'textarea', required: true, max: 10000, rows: 5, wide: true },
      { name: 'aliments', label: 'Aliments conseillés', type: 'list', hint: 'Un aliment par ligne.', wide: true },
      { name: 'aEviter', label: 'À éviter', type: 'list', hint: 'Un élément par ligne.', wide: true },
      { name: 'semaineMin', label: 'Grossesse : à partir de la semaine', type: 'number', min: 0, max: 45, nullable: true },
      { name: 'semaineMax', label: 'Grossesse : jusqu’à la semaine', type: 'number', min: 0, max: 45, nullable: true },
      {
        name: 'ageMinMois',
        label: 'Enfant : à partir de (mois)',
        type: 'number',
        min: 0,
        max: 60,
        nullable: true,
        hint: 'Âge de l’enfant en mois (facultatif).',
      },
      { name: 'ageMaxMois', label: 'Enfant : jusqu’à (mois)', type: 'number', min: 0, max: 60, nullable: true },
      { name: 'langue', label: 'Langue', type: 'select', options: opts(LANGUES), defaultValue: 'fr' },
      { name: 'icone', label: 'Icône', type: 'text', max: 60, placeholder: 'restaurant', hint: 'Nom d’icône Material.' },
      { name: 'ordre', label: 'Ordre d’affichage', type: 'number' },
      { name: 'publie', label: 'Publiée dans l’application', type: 'checkbox', defaultValue: false, wide: true },
    ],
    columns: [
      { label: 'Titre', render: (f) => <strong>{String(f.titre)}</strong> },
      { label: 'Pour', render: (f) => label(NUTRITION_PERIODES, f.periode) },
      {
        label: 'Fenêtre',
        render: (f) =>
          f.periode === 'enfant'
            ? f.ageMinMois == null && f.ageMaxMois == null
              ? <span className="muted">Tous âges</span>
              : `${f.ageMinMois ?? 0} – ${f.ageMaxMois ?? '…'} mois`
            : f.periode === 'grossesse'
              ? weeks(f.semaineMin, f.semaineMax)
              : <span className="muted">—</span>,
        className: 'nowrap',
      },
      { label: 'Langue', render: (f) => label(LANGUES, f.langue) },
      { label: 'État', render: (f) => yesNo(f.publie, 'Publiée', 'Brouillon') },
    ],
    filters: [
      { name: 'periode', label: 'Toutes les périodes', options: opts(NUTRITION_PERIODES) },
      { name: 'langue', label: 'Toutes les langues', options: opts(LANGUES) },
    ],
  },

  'methodes-pf': {
    path: 'methodes-pf',
    title: 'Méthodes de planification familiale',
    subtitle: 'Le catalogue présenté dans l’app, et la façon dont chaque méthode génère des rappels.',
    singular: 'méthode',
    thisOne: 'cette méthode',
    titleField: 'nom',
    fields: [
      { name: 'nom', label: 'Nom', type: 'text', required: true, max: 120 },
      { name: 'code', label: 'Code', type: 'text', required: true, pattern: '[a-z0-9\\-]{2,40}', hint: CODE_HINT },
      { name: 'categorie', label: 'Catégorie', type: 'select', required: true, options: opts(PF_CATEGORIES) },
      { name: 'efficacite', label: 'Efficacité', type: 'select', required: true, options: opts(PF_EFFICACITES) },
      { name: 'resume', label: 'Résumé', type: 'text', max: 300, wide: true, placeholder: 'Une injection tous les 3 mois' },
      { name: 'dureeProtection', label: 'Durée de protection', type: 'text', max: 120 },
      { name: 'hormonale', label: 'Méthode hormonale', type: 'checkbox' },
      { name: 'avantages', label: 'Avantages', type: 'list', hint: 'Un élément par ligne.', wide: true },
      { name: 'effetsSecondaires', label: 'Effets secondaires possibles', type: 'list', hint: 'Un élément par ligne.', wide: true },
      { name: 'conditions', label: 'Conditions / précautions', type: 'list', hint: 'Un élément par ligne.', wide: true },
      { name: 'rappel.mode', label: 'Type de rappel', type: 'select', options: opts(RAPPEL_MODES), defaultValue: 'aucun' },
      {
        name: 'rappel.intervalleJours',
        label: 'Intervalle (jours)',
        type: 'number',
        min: 1,
        max: 3650,
        nullable: true,
        hint: 'Quotidien : renouvellement de la plaquette. Intervalle : délai entre deux gestes.',
      },
      {
        name: 'rappel.dureeJours',
        label: 'Durée de protection (jours)',
        type: 'number',
        min: 1,
        max: 5000,
        nullable: true,
        hint: 'Échéance : nombre de jours après la pose.',
      },
      {
        name: 'rappel.avanceJours',
        label: 'Prévenir (jours avant)',
        type: 'number',
        min: 0,
        max: 90,
        hint: 'La femme et son agent sont prévenus avant l’échéance.',
      },
      { name: 'ordre', label: 'Ordre d’affichage', type: 'number' },
      { name: 'actif', label: 'Proposée dans l’application', type: 'checkbox', defaultValue: true },
    ],
    columns: [
      { label: 'Méthode', render: (m) => <strong>{String(m.nom)}</strong> },
      { label: 'Catégorie', render: (m) => label(PF_CATEGORIES, m.categorie) },
      { label: 'Efficacité', render: (m) => label(PF_EFFICACITES, m.efficacite) },
      {
        label: 'Rappel',
        render: (m) => label(RAPPEL_MODES, (m.rappel as { mode?: string } | undefined)?.mode ?? 'aucun').split(' (')[0],
      },
      { label: 'État', render: (m) => yesNo(m.actif, 'Active', 'Masquée') },
    ],
    filters: [{ name: 'categorie', label: 'Toutes les catégories', options: opts(PF_CATEGORIES) }],
  },

  vaccins: {
    path: 'vaccins',
    title: 'Calendrier vaccinal',
    subtitle: 'Les vaccins de la maman et de l’enfant, utilisés pour calculer les dates prévues dans l’app.',
    singular: 'vaccin',
    thisOne: 'ce vaccin',
    titleField: 'nom',
    fields: [
      { name: 'nom', label: 'Nom', type: 'text', required: true, max: 120 },
      { name: 'code', label: 'Code', type: 'text', required: true, pattern: '[a-z0-9\\-]{2,40}', hint: CODE_HINT },
      { name: 'cible', label: 'Pour', type: 'select', required: true, options: opts(CIBLES) },
      { name: 'dose', label: 'Dose', type: 'text', max: 60, placeholder: 'Dose 1, Rappel…' },
      { name: 'moment', label: 'Moment recommandé', type: 'text', required: true, max: 120, placeholder: '6 semaines' },
      {
        name: 'ageSemaines',
        label: 'Âge (semaines)',
        type: 'number',
        min: 0,
        max: 520,
        nullable: true,
        hint: 'Enfant : sert à calculer la date prévue depuis la naissance.',
      },
      { name: 'description', label: 'Description', type: 'textarea', max: 2000, rows: 3, wide: true },
      { name: 'ordre', label: 'Ordre d’affichage', type: 'number' },
      { name: 'actif', label: 'Affiché dans l’application', type: 'checkbox', defaultValue: true },
    ],
    columns: [
      { label: 'Vaccin', render: (v) => <strong>{String(v.nom)}</strong> },
      { label: 'Dose', render: (v) => String(v.dose ?? '—') },
      { label: 'Pour', render: (v) => label(CIBLES, v.cible) },
      { label: 'Moment', render: (v) => String(v.moment ?? '—') },
      { label: 'État', render: (v) => yesNo(v.actif, 'Actif', 'Masqué') },
    ],
    filters: [{ name: 'cible', label: 'Maman et enfant', options: opts(CIBLES) }],
  },

  'cpn-etapes': {
    path: 'cpn-etapes',
    title: 'Étapes des consultations prénatales',
    subtitle: 'Le calendrier des CPN : les dates sont calculées pour chaque femme à partir de ses dernières règles.',
    singular: 'étape',
    thisOne: 'cette étape',
    titleField: 'titre',
    fields: [
      { name: 'numero', label: 'Numéro', type: 'number', required: true, min: 1, max: 20 },
      { name: 'titre', label: 'Titre', type: 'text', required: true, max: 120 },
      { name: 'periode', label: 'Période affichée', type: 'text', required: true, max: 120, placeholder: '14 – 20 semaines', wide: true },
      { name: 'semaineDebut', label: 'Semaine de début', type: 'number', min: 0, max: 45, nullable: true, hint: 'Vide pour une consultation après l’accouchement.' },
      { name: 'semaineFin', label: 'Semaine de fin', type: 'number', min: 0, max: 45, nullable: true },
      { name: 'examens', label: 'Examens', type: 'list', hint: 'Un examen par ligne.', wide: true },
      { name: 'aApporter', label: 'À apporter', type: 'list', hint: 'Un élément par ligne.', wide: true },
      { name: 'actif', label: 'Affichée dans l’application', type: 'checkbox', defaultValue: true },
    ],
    columns: [
      { label: 'N°', render: (s) => <strong>{String(s.numero)}</strong>, className: 'num' },
      { label: 'Titre', render: (s) => String(s.titre) },
      { label: 'Période', render: (s) => String(s.periode) },
      { label: 'Examens', render: (s) => (Array.isArray(s.examens) ? s.examens.length : 0), className: 'num' },
      { label: 'État', render: (s) => yesNo(s.actif, 'Active', 'Masquée') },
    ],
  },
};
