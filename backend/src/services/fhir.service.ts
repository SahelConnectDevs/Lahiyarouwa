/**
 * Façade FHIR R4 en lecture seule (voir NORMES.md, étape 1).
 *
 * Elle expose les données existantes dans un format standard sans rien
 * changer aux collections ni aux autres routes. Les règles d'accès sont
 * exactement celles du reste de l'API :
 * - une femme ne lit que son propre dossier (et celui de ses enfants) ;
 * - un agent (relais) ne lit que les bénéficiaires qui lui sont rattachées
 *   ET qui ont consenti au partage (User.partageRelais) ;
 * - un admin ne lit jamais le suivi de santé (la route lui est fermée) ;
 * - toute autre ressource répond 404, jamais 403 (pas de fuite d'existence).
 */
import { Types } from 'mongoose';

import { Alert } from '../models/Alert';
import { Child } from '../models/Child';
import { ContraceptionRecord } from '../models/ContraceptionRecord';
import { ContraceptiveMethod } from '../models/ContraceptiveMethod';
import { CpnStep } from '../models/CpnStep';
import { Pregnancy } from '../models/Pregnancy';
import { User, type UserDocument } from '../models/User';
import { VaccinationRecord } from '../models/VaccinationRecord';
import { Vaccine } from '../models/Vaccine';
import { Zone } from '../models/Zone';
import { AppError } from '../utils/AppError';
import { searchDirectory, type DirectoryType, type SearchParams } from './fhir/directory';
import { CODE_SYSTEM_IDS, codeSystem, type CodeSystemId } from './fhir/codeSystems';
import { withNarrative } from './fhir/narrative';
import * as fhir from './fhir/resources';
import { MCSD_PROFILES } from './fhir/terminology';
import type { FhirResource } from './fhir/resources';

export const FHIR_VERSION = '4.0.1';

/**
 * Types interrogeables par « ?patient= » : ceux pour qui FHIR R4 définit ce
 * paramètre. Patient se lit par son id ; Practitioner n'apparaît que dans
 * $everything.
 */
export const SEARCHABLE_TYPES = [
  'RelatedPerson',
  'EpisodeOfCare',
  'Encounter',
  'Observation',
  'Immunization',
] as const;
export type SearchableType = (typeof SEARCHABLE_TYPES)[number];

const notFound = () => AppError.notFound('Ressource introuvable.');

/**
 * Retrouve la femme à qui appartient le dossier `patientId` (elle-même ou
 * l'un de ses enfants) et vérifie que `requester` a le droit de le lire.
 */
async function resolveAccessibleMother(requester: UserDocument, patientId: string): Promise<UserDocument> {
  if (!Types.ObjectId.isValid(patientId)) throw notFound();

  let mother = await User.findOne({ _id: patientId, role: 'user' });
  if (!mother) {
    const child = await Child.findById(patientId);
    if (child) mother = await User.findOne({ _id: child.user, role: 'user' });
  }
  if (!mother) throw notFound();

  const requesterId = requester._id.toString();
  if (requester.role === 'user' && mother._id.toString() === requesterId) return mother;
  if (requester.role === 'relais' && mother.relais?.toString() === requesterId && mother.partageRelais)
    return mother;
  throw notFound();
}

/** Toutes les ressources du dossier d'une femme : elle, ses enfants, sa grossesse, ses vaccins… */
async function motherRecord(mother: UserDocument, now: Date): Promise<FhirResource[]> {
  const userId = mother._id;
  const [relais, children, pregnancies, vaccinations, contraceptions, alerts, cpnSteps] = await Promise.all([
    mother.relais ? User.findOne({ _id: mother.relais, role: 'relais' }) : Promise.resolve(null),
    Child.find({ user: userId }).sort({ dateNaissance: 1 }),
    Pregnancy.find({ user: userId }).sort({ ddr: 1 }),
    VaccinationRecord.find({ user: userId }).sort({ date: 1 }),
    ContraceptionRecord.find({ user: userId }).sort({ dateDebut: 1 }),
    Alert.find({ user: userId }).sort({ createdAt: 1 }),
    CpnStep.find({}, { numero: 1, titre: 1 }),
  ]);

  const [vaccines, methods] = await Promise.all([
    Vaccine.find({ _id: { $in: vaccinations.map((v) => v.vaccin) } }, { code: 1, nom: 1 }),
    ContraceptiveMethod.find({ _id: { $in: contraceptions.map((c) => c.methode) } }, { code: 1, nom: 1 }),
  ]);
  const vaccineById = new Map(vaccines.map((v) => [v._id.toString(), v]));
  const methodById = new Map(methods.map((m) => [m._id.toString(), m]));
  const cpnTitles = new Map(cpnSteps.map((s) => [s.numero, s.titre]));
  const motherId = userId.toString();

  const resources: FhirResource[] = [fhir.patientFromUser(mother, relais)];
  if (relais) resources.push(fhir.practitionerFromRelais(relais));

  for (const child of children) {
    resources.push(fhir.patientFromChild(child, mother), fhir.motherOf(child, mother));
    const weight = fhir.birthWeight(child);
    if (weight) resources.push(weight);
  }
  for (const pregnancy of pregnancies) {
    resources.push(...fhir.pregnancyResources(pregnancy, motherId, cpnTitles, now));
  }
  for (const record of vaccinations) {
    const vaccine = vaccineById.get(record.vaccin.toString());
    if (!vaccine) continue;
    resources.push(
      fhir.immunization({
        id: record._id.toString(),
        patientId: record.enfant ? record.enfant.toString() : motherId,
        code: vaccine.code,
        nom: vaccine.nom,
        date: record.date,
        lieu: record.lieu,
        updatedAt: record.updatedAt,
      }),
    );
  }
  for (const record of contraceptions) {
    const method = methodById.get(record.methode.toString());
    resources.push(
      fhir.contraception(record, motherId, method ? { code: method.code, nom: method.nom } : null),
    );
  }
  for (const alert of alerts) resources.push(fhir.dangerSign(alert, motherId));
  return resources.map(withNarrative);
}

/** Identifiant du patient auquel une ressource se rapporte (pour filtrer « ?patient= »). */
function patientOf(resource: FhirResource): string | null {
  if (resource.resourceType === 'Patient') return resource.id;
  const target = (resource.patient ?? resource.subject) as { reference?: string } | undefined;
  return target?.reference?.startsWith('Patient/') ? target.reference.slice('Patient/'.length) : null;
}

/**
 * Patient/:id/$everything : tout le dossier accessible. Pour un enfant, on
 * ne renvoie que ce qui le concerne (lui, sa mère comme personne liée, ses
 * vaccins, son poids de naissance).
 */
export async function everything(requester: UserDocument, patientId: string, now = new Date()) {
  const mother = await resolveAccessibleMother(requester, patientId);
  const all = await motherRecord(mother, now);
  if (patientId === mother._id.toString()) return all;
  return all.filter((r) => patientOf(r) === patientId);
}

export async function readPatient(requester: UserDocument, patientId: string): Promise<FhirResource> {
  const resources = await everything(requester, patientId);
  const patient = resources.find((r) => r.resourceType === 'Patient' && r.id === patientId);
  if (!patient) throw notFound();
  return patient;
}

/** GET /fhir/:type?patient=:id — une partie du dossier, filtrée par type. */
export async function search(requester: UserDocument, type: SearchableType, patientId: string) {
  const resources = await everything(requester, patientId);
  return resources.filter((r) => r.resourceType === type);
}

// --- Annuaire (IHE mCSD) ----------------------------------------------------
// Zones et structures de santé, sans donnée personnelle : lisibles par tout
// compte connecté. Chaque zone donne une Location et une Organization.

export type { DirectoryType };

/** Toutes les ressources de l'annuaire, avec l'état effectif de chaque zone. */
async function directory(): Promise<Record<DirectoryType, FhirResource[]>> {
  const zones = await Zone.find().sort({ type: 1, nom: 1 });
  const byId = new Map(zones.map((z) => [z._id.toString(), z]));
  // Une zone sous une zone désactivée est désactivée aussi (comme dans l'admin).
  const effective = (id: string, seen = new Set<string>()): boolean => {
    const zone = byId.get(id);
    if (!zone || seen.has(id)) return false;
    seen.add(id);
    return zone.actif && (!zone.parent || effective(zone.parent.toString(), seen));
  };
  return {
    Location: zones.map((z) => withNarrative(fhir.location(z, effective(z._id.toString())))),
    Organization: zones.map((z) => withNarrative(fhir.organization(z, effective(z._id.toString())))),
  };
}

/** GET /fhir/Location et /fhir/Organization, avec les paramètres de recherche ITI-90. */
export async function searchDirectoryResources(type: DirectoryType, params: SearchParams) {
  return searchDirectory(type, await directory(), params);
}

export async function readDirectoryResource(type: DirectoryType, id: string): Promise<FhirResource> {
  if (!Types.ObjectId.isValid(id)) throw notFound();
  const found = (await directory())[type].find((r) => r.id === id);
  if (!found) throw notFound();
  return found;
}

/** Systèmes de codes locaux (terminologie publique, sans donnée personnelle). */
export async function listCodeSystems(): Promise<FhirResource[]> {
  const [vaccins, methodesPf, cpn] = await Promise.all([
    Vaccine.find({}, { code: 1, nom: 1, moment: 1 }).sort({ ordre: 1, code: 1 }),
    ContraceptiveMethod.find({}, { code: 1, nom: 1, resume: 1 }).sort({ ordre: 1, code: 1 }),
    CpnStep.find({}, { numero: 1, titre: 1, periode: 1 }).sort({ numero: 1 }),
  ]);
  const sources = { vaccins, methodesPf, cpn };
  return CODE_SYSTEM_IDS.map((id) => withNarrative(codeSystem(id, sources)));
}

export async function readCodeSystem(id: string): Promise<FhirResource> {
  if (!(CODE_SYSTEM_IDS as readonly string[]).includes(id)) throw notFound();
  const all = await listCodeSystems();
  const found = all.find((cs) => cs.id === (id as CodeSystemId));
  if (!found) throw notFound();
  return found;
}

/** Déclaration de ce que sait faire ce serveur FHIR (GET /fhir/metadata). */
export function capabilityStatement(baseUrl: string, now = new Date()): FhirResource {
  const byPatient = [
    { name: 'patient', type: 'reference', documentation: 'Identifiant du Patient (femme ou enfant).' },
  ];
  const param = (name: string, type: string, documentation: string) => ({ name, type, documentation });
  const directoryParams = [
    param('_id', 'token', 'Identifiant de la ressource.'),
    param('_lastUpdated', 'date', 'Date de dernière modification (préfixes eq, ne, gt, lt, ge, le, sa, eb).'),
    param('identifier', 'token', 'Code DHIS2 de l’unité d’organisation.'),
    param('name', 'string', 'Nom (début du nom ; modificateurs :contains et :exact).'),
    param('type', 'token', 'Type mCSD (jurisdiction, facility) ou type de zone local.'),
    param('partof', 'reference', 'Zone parente.'),
  ];
  const resource = (type: string, interactions: string[], searchParam?: typeof byPatient) => ({
    type,
    // FHIR interdit les tableaux vides : pas de propriété si aucune interaction.
    ...(interactions.length ? { interaction: interactions.map((code) => ({ code })) } : {}),
    ...(searchParam ? { searchParam } : {}),
  });
  return withNarrative({
    resourceType: 'CapabilityStatement',
    id: 'lahiyarouwa',
    status: 'active',
    date: now.toISOString().slice(0, 10),
    publisher: 'ONG CCCP AHASKÉ — Lahiyar Ouwa Da Yaro',
    kind: 'instance',
    software: { name: 'Lahiyar Ouwa Da Yaro API' },
    implementation: { description: 'Façade FHIR R4 en lecture seule', url: baseUrl },
    fhirVersion: FHIR_VERSION,
    format: ['application/fhir+json'],
    rest: [
      {
        mode: 'server',
        documentation:
          'Lecture seule. Une bénéficiaire lit son dossier ; un agent lit celui des bénéficiaires ' +
          'qui lui sont rattachées et ont consenti au partage. Les administrateurs ne lisent que l’annuaire ' +
          '(Location, Organization, profils IHE mCSD 4.0.0). CodeSystem est public.',
        security: {
          description:
            'En-tête Authorization: Bearer suivi du jeton JWT obtenu par POST /api/auth/login (double authentification pour les agents).',
        },
        resource: [
          {
            ...resource('Patient', ['read']),
            operation: [
              {
                name: 'everything',
                definition: 'http://hl7.org/fhir/OperationDefinition/Patient-everything',
              },
            ],
          },
          resource('Practitioner', []),
          ...SEARCHABLE_TYPES.map((t) => resource(t, ['search-type'], byPatient)),
          {
            ...resource(
              'Location',
              ['read', 'search-type'],
              [
                ...directoryParams,
                param('status', 'token', 'active ou inactive.'),
                param('organization', 'reference', 'Organization qui gère le lieu.'),
              ],
            ),
            supportedProfile: [MCSD_PROFILES.jurisdictionLocation, MCSD_PROFILES.facilityLocation],
            searchInclude: ['Location:organization'],
          },
          {
            ...resource(
              'Organization',
              ['read', 'search-type'],
              [...directoryParams, param('active', 'token', 'true ou false.')],
            ),
            supportedProfile: [MCSD_PROFILES.jurisdictionOrganization, MCSD_PROFILES.facilityOrganization],
            searchRevInclude: ['Location:organization'],
          },
          resource('CodeSystem', ['read', 'search-type']),
        ],
      },
    ],
  });
}
