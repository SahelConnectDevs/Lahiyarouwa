/**
 * Publication des systèmes de codes propres à la plateforme (ressources
 * CodeSystem FHIR), pour qu'un partenaire ou le validateur HL7 puisse
 * vérifier nos codes locaux.
 *
 * L'adresse canonique (`url`) reste https://lahiyarouwadayaro.com/fhir/CodeSystem/<nom> :
 * c'est un identifiant permanent, déjà présent dans les ressources émises.
 * Le site vitrine redirige cette adresse vers GET /api/fhir/CodeSystem/<nom>
 * (website/.htaccess).
 */
import { ALERT_SIGNS } from '../../models/Alert';
import { ZONE_TYPES } from '../../models/Zone';
import { LOCAL_SYSTEMS, slug } from './terminology';
import type { FhirResource } from './resources';

export const CODE_SYSTEM_IDS = [
  'vaccin',
  'methode-pf',
  'signe-danger',
  'consultation',
  'episode',
  'type-zone',
] as const;
export type CodeSystemId = (typeof CODE_SYSTEM_IDS)[number];

export interface Concept {
  code: string;
  display: string;
  definition?: string;
}

/** Contenus variables, lus en base par le service (catalogues administrables). */
export interface CodeSystemSources {
  vaccins: { code: string; nom: string; moment?: string | null }[];
  methodesPf: { code: string; nom: string; resume?: string | null }[];
  cpn: { numero: number; titre: string; periode?: string | null }[];
}

/** Libellés des types de zone, repris dans les ressources Location et Organization. */
export const ZONE_LABELS: Record<(typeof ZONE_TYPES)[number], string> = {
  region: 'Région',
  departement: 'Département',
  commune: 'Commune',
  quartier: 'Quartier',
  structure: 'Structure de santé',
};

const META: Record<CodeSystemId, { title: string; description: string; url: string }> = {
  vaccin: {
    title: 'Vaccins et doses',
    description:
      'Doses du calendrier vaccinal de la plateforme (code = famille-numéro de dose). Correspondances CVX et ATC dans les ressources Immunization.',
    url: LOCAL_SYSTEMS.vaccin,
  },
  'methode-pf': {
    title: 'Méthodes de planification familiale',
    description: 'Méthodes contraceptives proposées dans l’application.',
    url: LOCAL_SYSTEMS.methodePf,
  },
  'signe-danger': {
    title: 'Signes de danger',
    description: 'Signes de danger pendant la grossesse que la femme peut signaler depuis l’application.',
    url: LOCAL_SYSTEMS.signeDanger,
  },
  consultation: {
    title: 'Consultations prénatales',
    description: 'Étapes du calendrier des consultations prénatales (CPN) de la plateforme.',
    url: LOCAL_SYSTEMS.consultation,
  },
  episode: {
    title: 'Épisodes de soins',
    description: 'Types d’épisodes de soins suivis par la plateforme.',
    url: LOCAL_SYSTEMS.episode,
  },
  'type-zone': {
    title: 'Types de zone administrative',
    description: 'Niveaux du découpage géographique utilisé pour rattacher les bénéficiaires.',
    url: LOCAL_SYSTEMS.zone,
  },
};

function concepts(id: CodeSystemId, sources: CodeSystemSources): Concept[] {
  switch (id) {
    case 'vaccin':
      return sources.vaccins.map((v) => ({
        code: v.code,
        display: v.nom,
        ...(v.moment ? { definition: v.moment } : {}),
      }));
    case 'methode-pf':
      return sources.methodesPf.map((m) => ({
        code: m.code,
        display: m.nom,
        ...(m.resume ? { definition: m.resume } : {}),
      }));
    case 'signe-danger':
      return ALERT_SIGNS.map((signe) => ({ code: slug(signe), display: signe }));
    case 'consultation':
      return sources.cpn.map((s) => ({
        code: `cpn-${s.numero}`,
        display: s.titre,
        ...(s.periode ? { definition: s.periode } : {}),
      }));
    case 'episode':
      return [{ code: 'grossesse', display: 'Grossesse' }];
    case 'type-zone':
      return ZONE_TYPES.map((type) => ({ code: type, display: ZONE_LABELS[type] }));
  }
}

export function codeSystem(id: CodeSystemId, sources: CodeSystemSources): FhirResource {
  const list = concepts(id, sources);
  const meta = META[id];
  return {
    resourceType: 'CodeSystem',
    id,
    url: meta.url,
    name: id
      .split('-')
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(''),
    title: meta.title,
    status: 'active',
    experimental: false,
    publisher: 'ONG CCCP AHASKÉ — Lahiyar Ouwa Da Yaro',
    description: meta.description,
    caseSensitive: true,
    content: 'complete',
    count: list.length,
    concept: list,
  };
}
