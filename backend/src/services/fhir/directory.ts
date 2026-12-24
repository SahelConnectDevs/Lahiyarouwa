/**
 * Recherche dans l'annuaire des zones et structures de santé, selon la
 * transaction IHE mCSD ITI-90 « Find Matching Care Services » (mCSD 4.0.0).
 *
 * Paramètres pris en charge (ce que le Directory SHALL/SHOULD prendre en charge) :
 * - tous : `_id`, `_lastUpdated` (préfixes eq, ne, gt, lt, ge, le, sa, eb) ;
 * - Location : `identifier`, `name` (`:contains`, `:exact`), `organization`,
 *   `status`, `type`, `partof`, `_include=Location:organization` ;
 * - Organization : `active`, `identifier`, `name` (`:contains`, `:exact`),
 *   `type`, `partof`, `_revinclude=Location:organization`.
 *   `_include=Organization:endpoint` et les `_revinclude` d'OrganizationAffiliation
 *   sont acceptés mais ne renvoient rien : la plateforme n'a pas ces ressources.
 *
 * Une valeur avec des virgules veut dire « l'une ou l'autre » ; un paramètre
 * répété veut dire « les deux ». Les paramètres inconnus sont ignorés, comme le
 * prévoit FHIR par défaut. L'annuaire compte quelques centaines de zones au
 * plus : le filtrage se fait en mémoire, sur les ressources déjà construites.
 */
import { AppError } from '../../utils/AppError';
import type { FhirResource } from './resources';

export type DirectoryType = 'Location' | 'Organization';
export type SearchParams = Record<string, unknown>;

interface Coding {
  system?: string;
  code?: string;
}
type Concept = { coding?: Coding[] };

const COMMON = ['_id', '_lastUpdated'];
const ALLOWED: Record<DirectoryType, string[]> = {
  Location: [...COMMON, 'identifier', 'name', 'organization', 'status', 'type', 'partof'],
  Organization: [...COMMON, 'active', 'identifier', 'name', 'type', 'partof'],
};
const INCLUDES: Record<DirectoryType, { include: string[]; revinclude: string[] }> = {
  Location: { include: ['Location:organization'], revinclude: [] },
  Organization: {
    include: ['Organization:endpoint'],
    revinclude: [
      'Location:organization',
      'OrganizationAffiliation:participating-organization',
      'OrganizationAffiliation:primary-organization',
    ],
  },
};

const bad = (message: string) => AppError.badRequest(message);

/** Casse et accents ignorés, comme le veut la recherche FHIR sur les chaînes. */
const fold = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

const asList = (value: unknown): string[] =>
  (Array.isArray(value) ? value : [value]).filter((v): v is string => typeof v === 'string');

/** « Location/abc », « https://…/Location/abc » ou « abc » → « abc ». */
const refId = (value: string) => value.split('/').pop() ?? value;

function matchToken(codings: Coding[], value: string): boolean {
  const pipe = value.indexOf('|');
  if (pipe < 0) return codings.some((c) => c.code === value);
  const system = value.slice(0, pipe);
  const code = value.slice(pipe + 1);
  return codings.some((c) => (system ? c.system === system : !c.system) && (!code || c.code === code));
}

function matchString(text: string, value: string, modifier: string | undefined): boolean {
  if (modifier === 'exact') return text === value;
  const words = fold(text);
  const needle = fold(value);
  return modifier === 'contains' ? words.includes(needle) : words.startsWith(needle);
}

/** Intervalle [début, fin[ couvert par une date FHIR selon sa précision. */
function dateRange(value: string): [number, number] {
  const m = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(value);
  if (m) {
    const [, y, mo, d] = m;
    const year = Number(y);
    if (!mo) return [Date.UTC(year, 0, 1), Date.UTC(year + 1, 0, 1)];
    if (!d) return [Date.UTC(year, Number(mo) - 1, 1), Date.UTC(year, Number(mo), 1)];
    const start = Date.UTC(year, Number(mo) - 1, Number(d));
    return [start, start + 86_400_000];
  }
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.test(value)) {
    throw bad(`Date invalide pour _lastUpdated : ${value}`);
  }
  const start = Date.parse(value);
  if (Number.isNaN(start)) throw bad(`Date invalide pour _lastUpdated : ${value}`);
  const precision = value.includes('.') ? 1 : /T\d{2}:\d{2}:\d{2}/.test(value) ? 1000 : 60_000;
  return [start, start + precision];
}

function matchDate(instant: string | undefined, raw: string): boolean {
  const prefix = /^(eq|ne|gt|lt|ge|le|sa|eb)/.exec(raw)?.[1] ?? 'eq';
  const [start, end] = dateRange(raw.replace(/^(eq|ne|gt|lt|ge|le|sa|eb)/, ''));
  if (!instant) return false;
  const t = Date.parse(instant);
  switch (prefix) {
    case 'ne':
      return t < start || t >= end;
    case 'gt':
    case 'sa':
      return t >= end;
    case 'lt':
    case 'eb':
      return t < start;
    case 'ge':
      return t >= start;
    case 'le':
      return t < end;
    default:
      return t >= start && t < end;
  }
}

/** Une ressource satisfait-elle une valeur (déjà découpée aux virgules) d'un paramètre ? */
function matchOne(r: FhirResource, name: string, modifier: string | undefined, value: string): boolean {
  const meta = r.meta as { lastUpdated?: string } | undefined;
  const codings = (key: string) => ((r[key] as Concept[] | undefined) ?? []).flatMap((c) => c.coding ?? []);
  const reference = (key: string) => (r[key] as { reference?: string } | undefined)?.reference;
  switch (name) {
    case '_id':
      return r.id === value;
    case '_lastUpdated':
      return matchDate(meta?.lastUpdated, value);
    case 'identifier':
      return matchToken(
        (r.identifier as Coding[] | undefined)?.map((i) => ({
          system: i.system,
          code: (i as { value?: string }).value,
        })) ?? [],
        value,
      );
    case 'name':
      return matchString(String(r.name ?? ''), value, modifier);
    case 'status':
      return r.status === value;
    case 'active':
      if (value !== 'true' && value !== 'false') throw bad('active vaut true ou false.');
      return String(r.active) === value;
    case 'type':
      return matchToken(codings('type'), value);
    case 'partof': {
      const target = reference('partOf');
      return Boolean(target) && refId(target!) === refId(value);
    }
    case 'organization': {
      const target = reference('managingOrganization');
      return Boolean(target) && refId(target!) === refId(value);
    }
    default:
      return true;
  }
}

/** Valeurs de `_include` / `_revinclude` demandées, vérifiées. */
function includeValues(type: DirectoryType, params: SearchParams, key: '_include' | '_revinclude'): string[] {
  const values = asList(params[key]).flatMap((v) => v.split(','));
  const allowed = INCLUDES[type][key === '_include' ? 'include' : 'revinclude'];
  for (const value of values) {
    if (!allowed.includes(value)) throw bad(`${key}=${value} n'est pas pris en charge pour ${type}.`);
  }
  return values;
}

export interface DirectoryResult {
  matches: FhirResource[];
  included: FhirResource[];
}

/**
 * Filtre `resources[type]` selon `params` et ajoute les ressources liées
 * demandées par `_include` / `_revinclude`.
 */
export function searchDirectory(
  type: DirectoryType,
  resources: Record<DirectoryType, FhirResource[]>,
  params: SearchParams,
): DirectoryResult {
  const filters: { name: string; modifier?: string; values: string[] }[] = [];
  for (const [key, raw] of Object.entries(params)) {
    const [name = '', modifier] = key.split(':');
    if (!ALLOWED[type].includes(name)) continue;
    if (modifier && !(name === 'name' && (modifier === 'contains' || modifier === 'exact'))) {
      throw bad(`Modificateur :${modifier} non pris en charge pour ${name}.`);
    }
    for (const value of asList(raw)) {
      const values = value.split(',').filter(Boolean);
      if (values.length) filters.push({ name, modifier, values });
    }
  }
  const include = includeValues(type, params, '_include');
  const revinclude = includeValues(type, params, '_revinclude');

  const matches = resources[type].filter((r) =>
    filters.every((f) => f.values.some((v) => matchOne(r, f.name, f.modifier, v))),
  );

  const ids = new Set(matches.map((r) => r.id));
  const included: FhirResource[] = [];
  if (include.includes('Location:organization')) {
    const orgIds = new Set(
      matches
        .map((r) => (r.managingOrganization as { reference?: string } | undefined)?.reference)
        .filter(Boolean)
        .map((ref) => refId(ref!)),
    );
    included.push(...resources.Organization.filter((o) => orgIds.has(o.id)));
  }
  if (revinclude.includes('Location:organization')) {
    included.push(
      ...resources.Location.filter((l) => {
        const ref = (l.managingOrganization as { reference?: string } | undefined)?.reference;
        return ref && ids.has(refId(ref));
      }),
    );
  }
  return { matches, included };
}
