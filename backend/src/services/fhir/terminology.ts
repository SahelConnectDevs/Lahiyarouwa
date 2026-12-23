/**
 * Terminologies standard utilisées par la façade FHIR (voir NORMES.md à la
 * racine du dépôt).
 *
 * Chaque code ci-dessous a été vérifié à sa source officielle le 23/12/2026 :
 * - CVX : table des CDC (www2.cdc.gov/vaccines/iis/iisstandards/vaccines.asp?rpt=cvx) ;
 * - ATC : index de l'OMS (atcddd.fhi.no) ;
 * - LOINC : NLM Clinical Tables (clinicaltables.nlm.nih.gov), libellés officiels.
 * N'ajoutez pas de code « de mémoire » : vérifiez-le à la source et
 * notez-le dans le tableau de NORMES.md.
 */

/** Adresses (URI) des systèmes de codage, telles que les attend FHIR R4. */
export const SYSTEMS = {
  loinc: 'http://loinc.org',
  cvx: 'http://hl7.org/fhir/sid/cvx',
  atc: 'http://www.whocc.no/atc',
  ucum: 'http://unitsofmeasure.org',
  actCode: 'http://terminology.hl7.org/CodeSystem/v3-ActCode',
  roleCode: 'http://terminology.hl7.org/CodeSystem/v3-RoleCode',
  observationCategory: 'http://terminology.hl7.org/CodeSystem/observation-category',
  immunizationOrigin: 'http://terminology.hl7.org/CodeSystem/immunization-origin',
  locationPhysicalType: 'http://terminology.hl7.org/CodeSystem/location-physical-type',
} as const;

/**
 * Codes propres à la plateforme, publiés sous un espace de noms qui lui
 * appartient. Ils accompagnent toujours le code standard quand il existe, et
 * le remplacent quand il n'en existe pas (signes de danger, méthodes de PF…).
 */
const LOCAL_BASE = 'https://lahiyarouwadayaro.com/fhir/CodeSystem';
export const LOCAL_SYSTEMS = {
  vaccin: `${LOCAL_BASE}/vaccin`,
  methodePf: `${LOCAL_BASE}/methode-pf`,
  signeDanger: `${LOCAL_BASE}/signe-danger`,
  consultation: `${LOCAL_BASE}/consultation`,
  episode: `${LOCAL_BASE}/episode`,
  zone: `${LOCAL_BASE}/type-zone`,
} as const;

/** Codes LOINC des observations exposées (libellés officiels LOINC). */
export const LOINC = {
  lastMenstrualPeriod: { code: '8665-2', display: 'Last menstrual period start date' },
  eddFromLmp: { code: '11779-6', display: 'Delivery date Estimated from last menstrual period' },
  gestationalAgeWeeks: { code: '49051-6', display: 'Gestational age in weeks' },
  deliveryDate: { code: '93857-1', display: 'Date and time of obstetric delivery' },
  birthWeight: { code: '8339-4', display: 'Birth weight Measured' },
  birthControlMethod: { code: '8659-5', display: 'Birth control method - Reported' },
} as const;

export interface Coding {
  system: string;
  code: string;
  display?: string;
}

interface VaccineStandardCodes {
  cvx?: { code: string; display: string };
  atc?: { code: string; display: string };
}

/**
 * Correspondance « famille de vaccin » de la plateforme → codes standard.
 * La famille est le code du vaccin sans le numéro de dose : `penta-2` →
 * `penta`. Un vaccin ajouté par l'admin avec une famille inconnue garde
 * seulement son code local (signalé dans NORMES.md, étape « codes »).
 *
 * Choix : on prend le code CVX « formulation non précisée » quand le
 * produit exact (fabricant, valence) n'est pas connu de la plateforme.
 */
export const VACCINE_CODES: Record<string, VaccineStandardCodes> = {
  bcg: {
    cvx: { code: '19', display: 'BCG' },
    atc: { code: 'J07AN01', display: 'tuberculosis, live attenuated' },
  },
  // Polio oral bivalent : seul VPO utilisé en routine depuis le retrait
  // mondial du VPO trivalent (2016).
  vpo: {
    cvx: { code: '178', display: 'OPV bivalent' },
    atc: { code: 'J07BF04', display: 'poliomyelitis oral, bivalent, live attenuated' },
  },
  vpi: {
    cvx: { code: '10', display: 'IPV' },
    atc: { code: 'J07BF03', display: 'poliomyelitis, trivalent, inactivated, whole virus' },
  },
  hepb: {
    cvx: { code: '08', display: 'Hep B, adolescent or pediatric' },
    atc: { code: 'J07BC01', display: 'hepatitis B, purified antigen' },
  },
  penta: {
    cvx: { code: '198', display: 'DTP-hepB-Hib Pentavalent Non-US' },
    atc: { code: 'J07CA11', display: 'diphtheria-haemophilus influenzae B-pertussis-tetanus-hepatitis B' },
  },
  pcv: {
    cvx: { code: '152', display: 'Pneumococcal Conjugate, unspecified formulation' },
    atc: { code: 'J07AL02', display: 'pneumococcus, purified polysaccharides antigen conjugated' },
  },
  rota: {
    cvx: { code: '122', display: 'rotavirus, unspecified formulation' },
    atc: { code: 'J07BH01', display: 'rota virus, live attenuated' },
  },
  rr: {
    cvx: { code: '04', display: 'M/R' },
    atc: { code: 'J07BD53', display: 'measles, combinations with rubella, live attenuated' },
  },
  vaa: {
    cvx: { code: '184', display: 'Yellow fever, unspecified' },
    atc: { code: 'J07BL01', display: 'yellow fever, live attenuated' },
  },
  // MenAfriVac (méningocoque A conjugué) n'a pas de code CVX : ATC seul.
  mena: {
    atc: { code: 'J07AH10', display: 'meningococcus A, purified polysaccharides antigen conjugated' },
  },
  td: {
    cvx: { code: '139', display: 'Td(adult) unspecified formulation' },
    atc: { code: 'J07AM51', display: 'tetanus toxoid, combinations with diphtheria toxoid' },
  },
};

/** `penta-2` → { famille: 'penta', dose: 2 } ; `bcg` → { famille: 'bcg', dose: null }. */
export function splitVaccineCode(code: string): { famille: string; dose: number | null } {
  const [, famille, dose] = /^(.*?)-(\d+)$/.exec(code) ?? [];
  if (famille === undefined || dose === undefined) return { famille: code, dose: null };
  return { famille, dose: Number(dose) };
}

/**
 * Codages d'un vaccin : CVX et ATC quand ils sont connus, puis le code local.
 * Les codes standard passent en premier : beaucoup de systèmes ne lisent que
 * le premier codage, et le validateur HL7 ne vérifie bien le code local
 * qu'à cette place (constaté à l'étape 3 bis de NORMES.md).
 */
export function vaccineCodings(code: string, nom: string): Coding[] {
  const codings: Coding[] = [];
  const standard = VACCINE_CODES[splitVaccineCode(code).famille];
  if (standard?.cvx) codings.push({ system: SYSTEMS.cvx, ...standard.cvx });
  if (standard?.atc) codings.push({ system: SYSTEMS.atc, ...standard.atc });
  codings.push({ system: LOCAL_SYSTEMS.vaccin, code, display: nom });
  return codings;
}

/** « Douleur abdominale intense » → « douleur-abdominale-intense » (code local stable). */
export function slug(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}
