/**
 * Narratif FHIR (Resource.text) : un court résumé lisible par un humain,
 * recommandé par la contrainte dom-6 de la spécification.
 *
 * Il est déduit de la ressource déjà construite, en un seul endroit, pour ne
 * pas alourdir chaque conversion. Toute valeur est échappée : un nom ou une
 * note saisis par une utilisatrice ne peuvent pas injecter de HTML.
 */
import type { FhirResource } from './resources';

type Concept = { text?: string; coding?: { display?: string; code?: string }[] };
type Quantity = { value?: number; unit?: string };

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const label = (c: unknown): string => {
  const concept = c as Concept | undefined;
  return concept?.text ?? concept?.coding?.[0]?.display ?? concept?.coding?.[0]?.code ?? '';
};

const firstName = (r: FhirResource): string => {
  const names = r.name as { text?: string }[] | string | undefined;
  return typeof names === 'string' ? names : (names?.[0]?.text ?? '');
};

function observationValue(r: FhirResource): string {
  if (typeof r.valueDateTime === 'string') return r.valueDateTime;
  const quantity = r.valueQuantity as Quantity | undefined;
  if (quantity) return `${quantity.value ?? ''} ${quantity.unit ?? ''}`.trim();
  if (r.valueCodeableConcept) return label(r.valueCodeableConcept);
  return '';
}

/** Résumé en français d'une ressource, en une ligne. */
export function summarize(r: FhirResource): string {
  switch (r.resourceType) {
    case 'Patient':
      return [firstName(r), r.birthDate ? `né(e) le ${String(r.birthDate)}` : ''].filter(Boolean).join(', ');
    case 'RelatedPerson':
      return `Mère de ${(r.patient as { display?: string } | undefined)?.display ?? "l'enfant"} : ${firstName(r)}`;
    case 'Practitioner':
      return `Agent de santé communautaire : ${firstName(r)}`;
    case 'EpisodeOfCare': {
      const period = r.period as { start?: string; end?: string } | undefined;
      return `Grossesse (dernières règles le ${period?.start ?? '?'}${period?.end ? `, accouchement le ${period.end}` : ''})`;
    }
    case 'Encounter':
      return `${label((r.type as unknown[] | undefined)?.[0])} le ${(r.period as { start?: string } | undefined)?.start ?? '?'}`;
    case 'Observation': {
      const value = observationValue(r);
      return `${label(r.code)}${value ? ` : ${value}` : ''}`;
    }
    case 'Immunization':
      return `${label(r.vaccineCode)} le ${String(r.occurrenceDateTime ?? '?')}`;
    case 'Location':
    case 'Organization':
      // Le premier type est celui de mCSD (« Jurisdiction »), le second le type de zone.
      return `${firstName(r)} (${label((r.type as unknown[] | undefined)?.[1] ?? (r.type as unknown[] | undefined)?.[0])})`;
    case 'CapabilityStatement':
      return 'Serveur FHIR R4 en lecture seule de Lahiyar Ouwa Da Yaro';
    case 'CodeSystem':
      return `${String(r.title ?? r.name ?? '')} : ${String(r.count ?? 0)} codes`;
    default:
      return r.resourceType;
  }
}

/** Ajoute (ou remplace) le narratif généré d'une ressource. */
export function withNarrative<T extends FhirResource>(resource: T): T {
  return {
    ...resource,
    text: {
      status: 'generated',
      div: `<div xmlns="http://www.w3.org/1999/xhtml"><p>${escapeHtml(summarize(resource))}</p></div>`,
    },
  };
}
