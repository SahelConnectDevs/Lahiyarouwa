import type { PipelineStage, Types } from 'mongoose';

import { Alert } from '../models/Alert';
import { Child } from '../models/Child';
import { ContraceptionRecord } from '../models/ContraceptionRecord';
import { ContraceptiveMethod } from '../models/ContraceptiveMethod';
import { FollowUp } from '../models/FollowUp';
import { Pregnancy } from '../models/Pregnancy';
import { User } from '../models/User';
import { VaccinationRecord } from '../models/VaccinationRecord';
import { Vaccine } from '../models/Vaccine';
import { addDays } from '../utils/dates';
import { nextReminder } from './pf.service';
import * as zoneService from './zone.service';

// Indicateurs agrégés pour l'ONG et les bailleurs : uniquement des comptes et
// des taux, jamais une donnée de santé individuelle. Filtrables par période,
// par agent communautaire et par secteur (lieu de résidence).

export const TIMEZONE = 'Africa/Niamey';
const WEEK = 7;
const CPN1_PRECOCE_SEMAINES = 12;

export interface IndicatorFilter {
  du: Date;
  au: Date;
  /** Bénéficiaires d'un agent. */
  relais?: string;
  /** Bénéficiaires dont le secteur contient ce texte (insensible à la casse). */
  secteur?: string;
  /** Zone de la liste, sous-zones comprises. */
  zone?: string;
  /** Liste exacte de zones, sans y ajouter leurs sous-zones (export DHIS2). */
  zones?: Types.ObjectId[];
}

/** Période par défaut : les 12 derniers mois jusqu'à aujourd'hui. */
export function defaultPeriod(now = new Date()): { du: Date; au: Date } {
  const du = new Date(now);
  du.setMonth(du.getMonth() - 12);
  return { du, au: now };
}

const rate = (num: number, den: number): number | null =>
  den > 0 ? Math.round((num / den) * 1000) / 10 : null;

const median = (values: number[]): number | null => {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
};

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Bénéficiaires concernées par le filtre (null = toutes, pas de restriction). */
async function population(filter: IndicatorFilter): Promise<Types.ObjectId[] | null> {
  if (!filter.relais && !filter.secteur && !filter.zone && !filter.zones) return null;
  const zones = filter.zones ?? (filter.zone ? await zoneService.withDescendants(filter.zone) : null);
  return User.find({
    role: 'user',
    ...(zones ? { zone: { $in: zones } } : {}),
    ...(filter.relais ? { relais: filter.relais } : {}),
    ...(filter.secteur ? { secteur: new RegExp(escapeRegex(filter.secteur), 'i') } : {}),
  }).distinct('_id');
}

/** Clé « AAAA-MM » d'une date, à l'heure du Niger. */
function monthKey(date: Date): string {
  return new Intl.DateTimeFormat('fr-CA', { timeZone: TIMEZONE, year: 'numeric', month: '2-digit' })
    .format(date)
    .slice(0, 7);
}

function monthsBetween(du: Date, au: Date): string[] {
  const keys: string[] = [];
  const cursor = new Date(du);
  cursor.setDate(1);
  while (cursor <= au) {
    keys.push(monthKey(cursor));
    cursor.setMonth(cursor.getMonth() + 1);
  }
  return [...new Set([...keys, monthKey(au)])];
}

/** Compte par mois (heure du Niger) des documents dont `field` tombe dans la période. */
async function perMonth(
  model: { aggregate: (pipeline: PipelineStage[]) => Promise<{ _id: string; n: number }[]> },
  field: string,
  match: Record<string, unknown>,
  filter: IndicatorFilter,
): Promise<Record<string, number>> {
  const rows = await model.aggregate([
    { $match: { ...match, [field]: { $gte: filter.du, $lte: filter.au } } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m', date: `$${field}`, timezone: TIMEZONE } },
        n: { $sum: 1 },
      },
    },
  ]);
  return Object.fromEntries(rows.map((r) => [r._id, r.n]));
}

/** Tous les indicateurs de la période. */
export async function compute(filter: IndicatorFilter) {
  const { du, au } = filter;
  const ids = await population(filter);
  const byUser = ids ? { user: { $in: ids } } : {};
  const inPeriod = { $gte: du, $lte: au };

  // --- Bénéficiaires -------------------------------------------------------
  const userScope = { role: 'user' as const, ...(ids ? { _id: { $in: ids } } : {}) };
  const [total, nouvelles, inscritesParAgent, avecAgent, consentantes, actives] = await Promise.all([
    User.countDocuments({ ...userScope, isActive: true, createdAt: { $lte: au } }),
    User.countDocuments({ ...userScope, createdAt: inPeriod }),
    User.countDocuments({ ...userScope, createdAt: inPeriod, inscritPar: { $exists: true } }),
    User.countDocuments({ ...userScope, isActive: true, relais: { $exists: true } }),
    User.countDocuments({ ...userScope, isActive: true, partageRelais: true }),
    User.countDocuments({ ...userScope, lastLoginAt: inPeriod }),
  ]);

  // --- Grossesse et CPN ----------------------------------------------------
  // Suivies : en cours pendant au moins une partie de la période.
  const pregnancies = await Pregnancy.find({
    ...byUser,
    ddr: { $lte: au },
    $or: [{ status: 'en_cours' }, { dateAccouchement: { $gte: du } }],
  });
  const terminees = pregnancies.filter(
    (p) => p.dateAccouchement && p.dateAccouchement >= du && p.dateAccouchement <= au,
  );
  const withCpn1 = pregnancies.filter((p) => p.cpn.some((v) => v.numero === 1));
  const cpn1Precoce = pregnancies.filter((p) =>
    p.cpn.some((v) => v.numero === 1 && v.effectueeLe <= addDays(p.ddr, CPN1_PRECOCE_SEMAINES * WEEK)),
  );
  const cpn4Plus = terminees.filter((p) => p.cpn.length >= 4);
  const visitesCpn = pregnancies.reduce(
    (sum, p) => sum + p.cpn.filter((v) => v.effectueeLe >= du && v.effectueeLe <= au).length,
    0,
  );

  // --- Vaccination ---------------------------------------------------------
  const vaccines = await Vaccine.find({ actif: true });
  const code = (c: string) => vaccines.find((v) => v.code === c)?._id;
  // Cible classique des enquêtes de couverture : enfants de 12 à 23 mois à la fin de la période.
  const enfants1223 = await Child.find({
    ...byUser,
    dateNaissance: { $gt: addDays(au, -730), $lte: addDays(au, -365) },
  });
  const childIds = enfants1223.map((c) => c._id);
  const childDoses = await VaccinationRecord.find(
    { enfant: { $in: childIds }, date: { $lte: au } },
    'enfant vaccin',
  );
  const dosesOf = (childId: Types.ObjectId) =>
    new Set(childDoses.filter((d) => d.enfant?.equals(childId)).map((d) => d.vaccin.toString()));
  // « Complètement vacciné » : tous les vaccins de l'enfant prévus avant 9 mois (antigènes du PEV de base).
  const baseSchedule = vaccines.filter(
    (v) => v.cible === 'enfant' && v.ageSemaines != null && v.ageSemaines <= 39,
  );
  const has = (childId: Types.ObjectId, vaccineId?: Types.ObjectId) =>
    Boolean(vaccineId && dosesOf(childId).has(vaccineId.toString()));
  const penta3 = enfants1223.filter((c) => has(c._id, code('penta-3'))).length;
  const rr1 = enfants1223.filter((c) => has(c._id, code('rr-1'))).length;
  const complets = baseSchedule.length
    ? enfants1223.filter((c) => baseSchedule.every((v) => dosesOf(c._id).has(v._id.toString()))).length
    : 0;

  const tdIds = vaccines.filter((v) => v.code.startsWith('td-')).map((v) => v._id);
  const mothersWithTd = await VaccinationRecord.aggregate<{ _id: unknown; n: number }>([
    {
      $match: {
        user: { $in: pregnancies.map((p) => p.user) },
        enfant: { $exists: false },
        vaccin: { $in: tdIds },
        date: { $lte: au },
      },
    },
    { $group: { _id: '$user', n: { $sum: 1 } } },
  ]);
  const td2Plus = mothersWithTd.filter((m) => m.n >= 2).length;
  const [dosesEnfants, dosesMamans] = await Promise.all([
    VaccinationRecord.countDocuments({ ...byUser, enfant: { $exists: true }, date: inPeriod }),
    VaccinationRecord.countDocuments({ ...byUser, enfant: { $exists: false }, date: inPeriod }),
  ]);

  // --- Planification familiale --------------------------------------------
  const methods = await ContraceptiveMethod.find();
  const methodName = (id: unknown) =>
    methods.find((m) => m._id.equals(id as string))?.nom ?? 'Méthode supprimée';
  const activeRecords = await ContraceptionRecord.find({
    ...byUser,
    dateDebut: { $lte: au },
    $or: [{ statut: 'en_cours' }, { dateFin: { $gte: du } }],
  });
  const activeUsers = new Set(activeRecords.map((r) => r.user.toString()));
  const startedInPeriod = await ContraceptionRecord.find(
    { ...byUser, dateDebut: inPeriod },
    'user dateDebut',
  );
  const earlier = await ContraceptionRecord.find(
    { user: { $in: startedInPeriod.map((r) => r.user) }, dateDebut: { $lt: du } },
    'user',
  ).distinct('user');
  const earlierSet = new Set(earlier.map(String));
  const nouvellesUtilisatrices = new Set(
    startedInPeriod.map((r) => r.user.toString()).filter((u) => !earlierSet.has(u)),
  ).size;
  const parMethode: Record<string, number> = {};
  for (const r of activeRecords)
    parMethode[methodName(r.methode)] = (parMethode[methodName(r.methode)] ?? 0) + 1;
  const stopped = await ContraceptionRecord.find(
    { ...byUser, statut: 'arretee', dateFin: inPeriod },
    'raisonArret',
  );
  const raisonsArret: Record<string, number> = {};
  for (const r of stopped) {
    const key = r.raisonArret || 'Non précisée';
    raisonsArret[key] = (raisonsArret[key] ?? 0) + 1;
  }
  const current = activeRecords.filter((r) => r.statut === 'en_cours');
  const renouvellementsEnRetard = current.filter((r) => {
    const method = methods.find((m) => m._id.equals(r.methode));
    return method ? nextReminder(r, method, au)?.enRetard : false;
  }).length;

  // --- Alertes -------------------------------------------------------------
  const alerts = await Alert.find({ ...byUser, createdAt: inPeriod }, 'signe statut createdAt traiteeLe');
  const parSigne: Record<string, number> = {};
  const parStatut: Record<string, number> = { nouvelle: 0, en_cours: 0, traitee: 0 };
  const delais: number[] = [];
  for (const a of alerts) {
    parSigne[a.signe] = (parSigne[a.signe] ?? 0) + 1;
    parStatut[a.statut] = (parStatut[a.statut] ?? 0) + 1;
    if (a.statut === 'traitee' && a.traiteeLe)
      delais.push((a.traiteeLe.getTime() - a.createdAt.getTime()) / 3_600_000);
  }
  const delaiMedian = median(delais);

  // --- Activité des agents -------------------------------------------------
  const suivis = await FollowUp.aggregate<{ _id: string; n: number }>([
    { $match: { ...(ids ? { beneficiaire: { $in: ids } } : {}), date: inPeriod } },
    { $group: { _id: '$type', n: { $sum: 1 } } },
  ]);

  // --- Série mensuelle -----------------------------------------------------
  const userMonth = { role: 'user' as const, ...(ids ? { _id: { $in: ids } } : {}) };
  const [mNouvelles, mDosesEnfants, mPf, mAlertes, mSuivis] = await Promise.all([
    perMonth(User, 'createdAt', userMonth, filter),
    perMonth(VaccinationRecord, 'date', { ...byUser, enfant: { $exists: true } }, filter),
    perMonth(ContraceptionRecord, 'dateDebut', byUser, filter),
    perMonth(Alert, 'createdAt', byUser, filter),
    perMonth(FollowUp, 'date', ids ? { beneficiaire: { $in: ids } } : {}, filter),
  ]);
  const mCpn: Record<string, number> = {};
  for (const p of pregnancies) {
    for (const v of p.cpn) {
      if (v.effectueeLe >= du && v.effectueeLe <= au)
        mCpn[monthKey(v.effectueeLe)] = (mCpn[monthKey(v.effectueeLe)] ?? 0) + 1;
    }
  }
  const parMois = monthsBetween(du, au).map((mois) => ({
    mois,
    nouvellesBeneficiaires: mNouvelles[mois] ?? 0,
    visitesCpn: mCpn[mois] ?? 0,
    dosesEnfants: mDosesEnfants[mois] ?? 0,
    methodesCommencees: mPf[mois] ?? 0,
    alertes: mAlertes[mois] ?? 0,
    suivisAgents: mSuivis[mois] ?? 0,
  }));

  return {
    periode: { du, au },
    filtre: { relais: filter.relais ?? null, secteur: filter.secteur ?? null, zone: filter.zone ?? null },
    beneficiaires: {
      total,
      nouvelles,
      inscritesParAgent,
      avecAgent,
      consentantes,
      actives,
      tauxConsentement: rate(consentantes, total),
    },
    grossesse: {
      suivies: pregnancies.length,
      terminees: terminees.length,
      avecCpn1: withCpn1.length,
      tauxCpn1: rate(withCpn1.length, pregnancies.length),
      cpn1Precoce: cpn1Precoce.length,
      tauxCpn1Precoce: rate(cpn1Precoce.length, pregnancies.length),
      cpn4Plus: cpn4Plus.length,
      tauxCpn4Plus: rate(cpn4Plus.length, terminees.length),
      visitesCpn,
    },
    vaccination: {
      enfants12a23Mois: enfants1223.length,
      penta3,
      tauxPenta3: rate(penta3, enfants1223.length),
      rr1,
      tauxRr1: rate(rr1, enfants1223.length),
      completementVaccines: complets,
      tauxCompletementVaccines: rate(complets, enfants1223.length),
      mamansTd2Plus: td2Plus,
      tauxTd2Plus: rate(td2Plus, pregnancies.length),
      dosesEnfants,
      dosesMamans,
    },
    planification: {
      utilisatricesActives: activeUsers.size,
      nouvellesUtilisatrices,
      parMethode,
      arrets: stopped.length,
      raisonsArret,
      renouvellementsEnRetard,
    },
    alertes: {
      total: alerts.length,
      parStatut,
      parSigne,
      tauxTraitees: rate(parStatut.traitee ?? 0, alerts.length),
      delaiMedianHeures: delaiMedian === null ? null : Math.round(delaiMedian * 10) / 10,
    },
    agents: {
      suivis: Object.fromEntries(suivis.map((s) => [s._id, s.n])) as Record<string, number>,
    },
    parMois,
  };
}

export type Indicators = Awaited<ReturnType<typeof compute>>;

/** Activité de chaque agent sur la période (pour l'export et le tableau « Agents »). */
export async function agentsActivity(filter: IndicatorFilter) {
  const inPeriod = { $gte: filter.du, $lte: filter.au };
  const zones = filter.zone ? await zoneService.withDescendants(filter.zone) : null;
  const agents = await User.find({
    role: 'relais',
    ...(zones ? { zone: { $in: zones } } : {}),
    ...(filter.relais ? { _id: filter.relais } : {}),
    ...(filter.secteur ? { secteur: new RegExp(escapeRegex(filter.secteur), 'i') } : {}),
  }).sort({ name: 1 });
  return Promise.all(
    agents.map(async (agent) => {
      const [beneficiaires, consentantes, inscrites, suivis, alertes] = await Promise.all([
        User.countDocuments({ relais: agent._id, isActive: true }),
        User.countDocuments({ relais: agent._id, isActive: true, partageRelais: true }),
        User.countDocuments({ inscritPar: agent._id, createdAt: inPeriod }),
        FollowUp.aggregate<{ _id: string; n: number }>([
          { $match: { relais: agent._id, date: inPeriod } },
          { $group: { _id: '$type', n: { $sum: 1 } } },
        ]),
        Alert.find({ relais: agent._id, createdAt: inPeriod }, 'statut createdAt traiteeLe'),
      ]);
      const traitees = alertes.filter((a) => a.statut === 'traitee' && a.traiteeLe);
      const delai = median(traitees.map((a) => (a.traiteeLe!.getTime() - a.createdAt.getTime()) / 3_600_000));
      const byType = Object.fromEntries(suivis.map((s) => [s._id, s.n])) as Record<string, number>;
      return {
        id: agent._id.toString(),
        name: agent.name,
        secteur: agent.secteur ?? null,
        actif: agent.isActive,
        derniereConnexion: agent.lastLoginAt ?? null,
        beneficiaires,
        consentantes,
        inscrites,
        appels: byType.appel ?? 0,
        visites: byType.visite ?? 0,
        orientations: byType.orientation ?? 0,
        autresSuivis: byType.autre ?? 0,
        alertesRecues: alertes.length,
        alertesTraitees: traitees.length,
        delaiMedianHeures: delai === null ? null : Math.round(delai * 10) / 10,
      };
    }),
  );
}
