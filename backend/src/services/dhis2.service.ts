import { Types } from 'mongoose';

import { DHIS2_CONFIG, type Dhis2IdScheme } from '../config/dhis2';
import { Zone } from '../models/Zone';
import { AppError } from '../utils/AppError';
import * as indicateursService from './indicateurs.service';

/**
 * Export des indicateurs vers le DHIS2 national au format IHE ADX
 * (NORMES.md, étape 4). Uniquement des agrégats (des nombres par zone et par
 * mois), jamais de données individuelles.
 *
 * Chaque bénéficiaire est comptée une seule fois, dans la zone codée la plus
 * précise qui la contient : une zone codée reçoit ses propres bénéficiaires et
 * celles de ses sous-zones sans code, mais pas celles d'une sous-zone qui a son
 * propre code. DHIS2 refait lui-même les totaux vers le haut de la pyramide.
 * Les bénéficiaires sans zone, ou dans une zone sans code au-dessus d'elle,
 * ne sont pas exportées.
 *
 * Import côté DHIS2 : POST /api/dataValueSets, Content-Type application/adx+xml,
 * avec `idScheme=CODE` si DHIS2_CONFIG.idScheme vaut 'CODE'.
 */

export const ADX_NAMESPACE = 'urn:ihe:qrph:adx:2015';

export interface Dhis2Status {
  dataSet: string | null;
  idScheme: Dhis2IdScheme;
  elements: { cle: string; libelle: string; definition: string; dataElement: string | null }[];
  elementsRelies: number;
  zonesAvecCode: number;
  /** Vrai quand un export ADX peut être produit. */
  pret: boolean;
  /** Ce qui manque, en clair, pour l'admin. */
  manque: string[];
}

/** État de la configuration, affiché dans l'admin. */
export async function status(): Promise<Dhis2Status> {
  const elements = Object.entries(DHIS2_CONFIG.elements).map(([cle, e]) => ({ cle, ...e }));
  const elementsRelies = elements.filter((e) => e.dataElement).length;
  const zonesAvecCode = await Zone.countDocuments({ codeDhis2: { $type: 'string' }, actif: true });
  const manque: string[] = [];
  if (!DHIS2_CONFIG.dataSet) manque.push('le data set DHIS2 (fourni par le Ministère)');
  if (!elementsRelies) manque.push('les data elements DHIS2 des indicateurs (fournis par le Ministère)');
  if (!zonesAvecCode) manque.push('le code DHIS2 d’au moins une zone (page Zones)');
  return {
    dataSet: DHIS2_CONFIG.dataSet,
    idScheme: DHIS2_CONFIG.idScheme,
    elements,
    elementsRelies,
    zonesAvecCode,
    pret: manque.length === 0,
    manque,
  };
}

/** Bornes d'un mois « AAAA-MM » à l'heure du Niger (UTC+1, sans heure d'été). */
export function monthBounds(mois: string): { du: Date; au: Date } {
  const [year, month] = mois.split('-').map(Number) as [number, number];
  const next = month === 12 ? `${year + 1}-01` : `${year}-${String(month + 1).padStart(2, '0')}`;
  return {
    du: new Date(`${mois}-01T00:00:00+01:00`),
    au: new Date(new Date(`${next}-01T00:00:00+01:00`).getTime() - 1),
  };
}

const escapeXml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

/** Valeur d'un indicateur à partir de sa clé « groupe.champ ». */
function valueAt(indicators: indicateursService.Indicators, cle: string): number | null {
  let current: unknown = indicators;
  for (const part of cle.split('.')) {
    if (typeof current !== 'object' || current === null) return null;
    current = (current as Record<string, unknown>)[part];
  }
  return typeof current === 'number' && Number.isFinite(current) ? current : null;
}

/**
 * Pour chaque zone codée, les zones dont elle reçoit les bénéficiaires : elle-même
 * et ses descendantes, sans passer sous une descendante qui a son propre code.
 */
async function codedZones(): Promise<{ code: string; nom: string; zones: Types.ObjectId[] }[]> {
  const all = await Zone.find({}, 'nom parent codeDhis2 actif').lean();
  const children = new Map<string, typeof all>();
  for (const z of all) {
    if (!z.parent) continue;
    const key = String(z.parent);
    children.set(key, [...(children.get(key) ?? []), z]);
  }
  return all
    .filter((z) => z.actif && typeof z.codeDhis2 === 'string' && z.codeDhis2)
    .map((root) => {
      const zones: Types.ObjectId[] = [root._id];
      for (let i = 0; i < zones.length; i += 1) {
        for (const child of children.get(String(zones[i])) ?? []) {
          // Une sous-zone codée active exporte elle-même ; désactivée, elle revient au parent.
          if (!(child.codeDhis2 && child.actif)) zones.push(child._id);
        }
      }
      return { code: root.codeDhis2 as string, nom: root.nom, zones };
    })
    .sort((a, b) => a.code.localeCompare(b.code));
}

/** Document ADX des indicateurs du mois « AAAA-MM », une `group` par zone codée. */
export async function adxExport(mois: string, now = new Date()): Promise<string> {
  const state = await status();
  if (!state.pret) {
    throw AppError.unavailable(`Export DHIS2 pas encore configuré : il manque ${state.manque.join(', ')}.`);
  }
  const { du, au } = monthBounds(mois);
  const mapped = state.elements.filter((e) => e.dataElement);
  const period = `${mois}-01/P1M`;
  const groups: string[] = [];
  for (const zone of await codedZones()) {
    const indicators = await indicateursService.compute({ du, au, zones: zone.zones });
    const values = mapped
      .map((e) => ({ dataElement: e.dataElement as string, value: valueAt(indicators, e.cle) }))
      .filter((v): v is { dataElement: string; value: number } => v.value !== null)
      .map((v) => `    <dataValue dataElement="${escapeXml(v.dataElement)}" value="${v.value}"/>`);
    groups.push(
      [
        `  <!-- ${escapeXml(zone.nom).replace(/--/g, '- -')} -->`,
        `  <group orgUnit="${escapeXml(zone.code)}" period="${period}" dataSet="${escapeXml(state.dataSet as string)}">`,
        ...values,
        '  </group>',
      ].join('\n'),
    );
  }
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<adx xmlns="${ADX_NAMESPACE}" exported="${now.toISOString()}">`,
    ...groups,
    '</adx>',
    '',
  ].join('\n');
}
