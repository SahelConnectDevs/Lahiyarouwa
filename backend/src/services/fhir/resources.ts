/**
 * Conversion des documents de la plateforme en ressources FHIR R4.
 *
 * Fonctions pures : aucune lecture en base, aucun contrôle d'accès — c'est le
 * rôle de services/fhir.service.ts. Correspondances documentées dans
 * NORMES.md (section « Correspondance des données »).
 */
import type { AlertDocument } from '../../models/Alert';
import type { ChildDocument } from '../../models/Child';
import type { ContraceptionRecordDocument } from '../../models/ContraceptionRecord';
import type { PregnancyDocument } from '../../models/Pregnancy';
import type { UserDocument } from '../../models/User';
import type { ZoneDocument } from '../../models/Zone';
import { PREGNANCY_DAYS, addDays, daysBetween } from '../../utils/dates';
import {
  LOCAL_SYSTEMS,
  LOINC,
  SYSTEMS,
  slug,
  splitVaccineCode,
  vaccineCodings,
  type Coding,
} from './terminology';

/** Ressource FHIR, typée de façon minimale (le contenu suit la spécification R4). */
export interface FhirResource {
  resourceType: string;
  id: string;
  [key: string]: unknown;
}

type Ref = { reference: string; display?: string };

const ref = (type: string, id: string, display?: string): Ref => ({
  reference: `${type}/${id}`,
  ...(display ? { display } : {}),
});
/** Date seule (AAAA-MM-JJ), en UTC comme le reste de l'API. */
const day = (date: Date): string => date.toISOString().slice(0, 10);
const instant = (date: Date): string => date.toISOString();
const meta = (doc: { updatedAt?: Date }) =>
  doc.updatedAt ? { meta: { lastUpdated: instant(doc.updatedAt) } } : {};
const concept = (codings: Coding[], text?: string) => ({ coding: codings, ...(text ? { text } : {}) });
const category = (code: string, display: string) => [
  { coding: [{ system: SYSTEMS.observationCategory, code, display }] },
];

/** La femme suivie. `relais` n'est renseigné que si le demandeur a le droit de le voir. */
export function patientFromUser(user: UserDocument, relais?: UserDocument | null): FhirResource {
  return {
    resourceType: 'Patient',
    id: user._id.toString(),
    ...meta(user),
    active: user.isActive,
    name: [{ text: user.name }],
    ...(user.phone ? { telecom: [{ system: 'phone', value: user.phone, use: 'mobile' }] } : {}),
    // La plateforme ne suit que des femmes (santé maternelle).
    gender: 'female',
    ...(user.birthDate ? { birthDate: day(user.birthDate) } : {}),
    ...(user.secteur ? { address: [{ text: user.secteur, country: 'NE' }] } : {}),
    ...(relais ? { generalPractitioner: [ref('Practitioner', relais._id.toString(), relais.name)] } : {}),
  };
}

const CHILD_GENDER = { F: 'female', M: 'male' } as const;

export function patientFromChild(child: ChildDocument, mother: UserDocument): FhirResource {
  return {
    resourceType: 'Patient',
    id: child._id.toString(),
    ...meta(child),
    active: true,
    name: [{ given: [child.prenom], text: child.prenom }],
    gender: child.sexe ? CHILD_GENDER[child.sexe] : 'unknown',
    birthDate: day(child.dateNaissance),
    link: [{ other: ref('RelatedPerson', `${child._id.toString()}-mere`, mother.name), type: 'seealso' }],
  };
}

/** Lien mère-enfant : la mère vue comme « personne liée » à l'enfant. */
export function motherOf(child: ChildDocument, mother: UserDocument): FhirResource {
  return {
    resourceType: 'RelatedPerson',
    id: `${child._id.toString()}-mere`,
    active: true,
    patient: ref('Patient', child._id.toString(), child.prenom),
    relationship: [concept([{ system: SYSTEMS.roleCode, code: 'MTH', display: 'mother' }])],
    name: [{ text: mother.name }],
    ...(mother.phone ? { telecom: [{ system: 'phone', value: mother.phone, use: 'mobile' }] } : {}),
    gender: 'female',
  };
}

/** L'agent de santé communautaire (relais) : nom et téléphone, jamais son e-mail. */
export function practitionerFromRelais(relais: UserDocument): FhirResource {
  return {
    resourceType: 'Practitioner',
    id: relais._id.toString(),
    active: relais.isActive,
    name: [{ text: relais.name }],
    ...(relais.phone ? { telecom: [{ system: 'phone', value: relais.phone, use: 'work' }] } : {}),
  };
}

/** Une grossesse = un épisode de soins, avec ses observations et ses CPN. */
export function pregnancyResources(
  pregnancy: PregnancyDocument,
  patientId: string,
  cpnTitles: Map<number, string>,
  now = new Date(),
): FhirResource[] {
  const id = pregnancy._id.toString();
  const subject = ref('Patient', patientId);
  const episode = ref('EpisodeOfCare', id);
  const enCours = pregnancy.status === 'en_cours';
  // Date à laquelle la femme a saisi ou corrigé ces informations.
  const saisie = pregnancy.updatedAt ?? pregnancy.createdAt ?? now;
  const observation = (
    suffix: string,
    code: { code: string; display: string },
    value: Record<string, unknown>,
  ) => ({
    resourceType: 'Observation',
    id: `${id}-${suffix}`,
    status: 'final',
    code: concept([{ system: SYSTEMS.loinc, ...code }]),
    subject,
    focus: [episode],
    effectiveDateTime: instant(saisie),
    // Déclaré par la femme elle-même dans l'application.
    performer: [subject],
    ...value,
  });

  const resources: FhirResource[] = [
    {
      resourceType: 'EpisodeOfCare',
      id,
      ...meta(pregnancy),
      status: enCours ? 'active' : 'finished',
      type: [
        concept([{ system: LOCAL_SYSTEMS.episode, code: 'grossesse', display: 'Grossesse' }], 'Grossesse'),
      ],
      patient: subject,
      period: {
        start: day(pregnancy.ddr),
        ...(pregnancy.dateAccouchement ? { end: day(pregnancy.dateAccouchement) } : {}),
      },
    },
    observation('ddr', LOINC.lastMenstrualPeriod, { valueDateTime: day(pregnancy.ddr) }),
    observation('terme-prevu', LOINC.eddFromLmp, {
      valueDateTime: day(addDays(pregnancy.ddr, PREGNANCY_DAYS)),
    }),
  ];

  if (enCours) {
    const semaines = Math.floor(Math.max(0, daysBetween(pregnancy.ddr, now)) / 7);
    resources.push(
      observation('age-gestationnel', LOINC.gestationalAgeWeeks, {
        effectiveDateTime: instant(now),
        valueQuantity: { value: semaines, unit: 'wk', system: SYSTEMS.ucum, code: 'wk' },
      }),
    );
  }
  if (pregnancy.dateAccouchement) {
    resources.push(
      observation('accouchement', LOINC.deliveryDate, { valueDateTime: day(pregnancy.dateAccouchement) }),
    );
  }

  for (const visit of pregnancy.cpn) {
    const titre = cpnTitles.get(visit.numero) ?? `CPN ${visit.numero}`;
    resources.push({
      resourceType: 'Encounter',
      id: `${id}-cpn-${visit.numero}`,
      status: 'finished',
      class: { system: SYSTEMS.actCode, code: 'AMB', display: 'ambulatory' },
      type: [
        concept([{ system: LOCAL_SYSTEMS.consultation, code: `cpn-${visit.numero}`, display: titre }], titre),
      ],
      subject,
      episodeOfCare: [episode],
      period: { start: day(visit.effectueeLe) },
    });
  }
  return resources;
}

export interface VaccinationInput {
  id: string;
  patientId: string;
  code: string;
  nom: string;
  date: Date;
  lieu?: string | null;
  updatedAt?: Date;
}

/**
 * Une dose de vaccin. Elle est saisie par la mère dans l'application, pas
 * par le centre de santé : d'où primarySource = false et reportOrigin =
 * « recall » (souvenir ou carnet de la patiente, du parent ou du tuteur).
 */
export function immunization(input: VaccinationInput): FhirResource {
  const { dose } = splitVaccineCode(input.code);
  return {
    resourceType: 'Immunization',
    id: input.id,
    ...meta(input),
    status: 'completed',
    vaccineCode: concept(vaccineCodings(input.code, input.nom), input.nom),
    patient: ref('Patient', input.patientId),
    occurrenceDateTime: day(input.date),
    primarySource: false,
    reportOrigin: concept([
      { system: SYSTEMS.immunizationOrigin, code: 'recall', display: 'Parent/Guardian/Patient Recall' },
    ]),
    ...(input.lieu ? { location: { display: input.lieu } } : {}),
    // positiveInt commence à 1 : la dose « 0 » (naissance) passe en texte.
    ...(dose !== null
      ? {
          protocolApplied: [
            dose >= 1 ? { doseNumberPositiveInt: dose } : { doseNumberString: 'dose de naissance' },
          ],
        }
      : {}),
  };
}

export function birthWeight(child: ChildDocument): FhirResource | null {
  if (!child.poidsNaissanceGrammes) return null;
  return {
    resourceType: 'Observation',
    id: `${child._id.toString()}-poids-naissance`,
    status: 'final',
    code: concept([{ system: SYSTEMS.loinc, ...LOINC.birthWeight }]),
    subject: ref('Patient', child._id.toString()),
    effectiveDateTime: day(child.dateNaissance),
    // Poids saisi par la mère.
    performer: [ref('RelatedPerson', `${child._id.toString()}-mere`)],
    valueQuantity: { value: child.poidsNaissanceGrammes, unit: 'g', system: SYSTEMS.ucum, code: 'g' },
  };
}

/** Méthode de planification familiale déclarée par la femme. */
export function contraception(
  record: ContraceptionRecordDocument,
  patientId: string,
  methode: { code: string; nom: string } | null,
): FhirResource {
  const value = methode
    ? concept([{ system: LOCAL_SYSTEMS.methodePf, code: methode.code, display: methode.nom }], methode.nom)
    : { text: 'Méthode inconnue' };
  return {
    resourceType: 'Observation',
    id: record._id.toString(),
    ...meta(record),
    status: 'final',
    category: category('social-history', 'Social History'),
    code: concept([{ system: SYSTEMS.loinc, ...LOINC.birthControlMethod }]),
    subject: ref('Patient', patientId),
    performer: [ref('Patient', patientId)],
    effectivePeriod: {
      start: day(record.dateDebut),
      ...(record.dateFin ? { end: day(record.dateFin) } : {}),
    },
    valueCodeableConcept: value,
  };
}

/** Signe de danger signalé par la femme (déclaratif, d'où la catégorie « survey »). */
export function dangerSign(alert: AlertDocument, patientId: string): FhirResource {
  return {
    resourceType: 'Observation',
    id: alert._id.toString(),
    ...meta(alert),
    status: alert.statut === 'traitee' ? 'final' : 'preliminary',
    category: category('survey', 'Survey'),
    code: concept(
      [{ system: LOCAL_SYSTEMS.signeDanger, code: slug(alert.signe), display: alert.signe }],
      'Signe de danger signalé',
    ),
    subject: ref('Patient', patientId),
    performer: [ref('Patient', patientId)],
    ...(alert.createdAt ? { effectiveDateTime: instant(alert.createdAt) } : {}),
    valueCodeableConcept: concept([
      { system: LOCAL_SYSTEMS.signeDanger, code: slug(alert.signe), display: alert.signe },
    ]),
    ...(alert.details ? { note: [{ text: alert.details }] } : {}),
  };
}

/** Zone administrative (région › département › commune › quartier) en Location FHIR. */
export function location(zone: ZoneDocument): FhirResource {
  return {
    resourceType: 'Location',
    id: zone._id.toString(),
    ...meta(zone),
    status: zone.actif ? 'active' : 'inactive',
    name: zone.nom,
    mode: 'instance',
    type: [concept([{ system: LOCAL_SYSTEMS.zone, code: zone.type }])],
    physicalType: concept([{ system: SYSTEMS.locationPhysicalType, code: 'jdn', display: 'Jurisdiction' }]),
    ...(zone.parent ? { partOf: ref('Location', zone.parent.toString()) } : {}),
  };
}

/**
 * Bundle de type « searchset », avec des fullUrl absolues comme l'exige FHIR
 * et un lien « self » qui rappelle la requête.
 */
export function searchset(baseUrl: string, resources: FhirResource[], selfUrl?: string): FhirResource {
  return {
    resourceType: 'Bundle',
    id: cryptoRandomId(),
    type: 'searchset',
    ...(selfUrl ? { link: [{ relation: 'self', url: selfUrl }] } : {}),
    total: resources.length,
    entry: resources.map((resource) => ({
      fullUrl: `${baseUrl}/${resource.resourceType}/${resource.id}`,
      resource,
      search: { mode: 'match' },
    })),
  };
}

function cryptoRandomId(): string {
  return globalThis.crypto.randomUUID();
}

/** Réponse d'erreur FHIR (remplace { message } sur les routes /fhir). */
export function operationOutcome(status: number, message: string): FhirResource {
  const code =
    status === 401
      ? 'login'
      : status === 403
        ? 'forbidden'
        : status === 404
          ? 'not-found'
          : status === 429
            ? 'throttled'
            : status < 500
              ? 'invalid'
              : 'exception';
  return {
    resourceType: 'OperationOutcome',
    id: cryptoRandomId(),
    issue: [{ severity: 'error', code, diagnostics: message }],
  };
}
