import { User } from '../models/User';
import { toCsv } from '../utils/csv';
import * as indicateurs from './indicateurs.service';
import * as zoneService from './zone.service';
import type { IndicatorFilter, Indicators } from './indicateurs.service';

// Exports CSV de l'admin-web. Les indicateurs et l'activité des agents sont
// agrégés ; la liste des bénéficiaires ne contient que l'identité et le
// rattachement — jamais de donnée de santé.

/** AAAA-MM-JJ à l'heure du Niger. */
const day = (date: Date) => new Intl.DateTimeFormat('fr-CA', { timeZone: 'Africa/Niamey' }).format(date);

/** « +22791000001 » → « 91 00 00 01 » : lisible dans Excel, et sans « + » pris pour une formule. */
function nationalPhone(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const local = phone.replace(/^\+227/, '');
  return /^\d{8}$/.test(local) ? local.replace(/(\d{2})(?=\d)/g, '$1 ') : phone;
}

export function periodSuffix(filter: IndicatorFilter): string {
  return `${day(filter.du)}_${day(filter.au)}`;
}

/** Tableau « indicateur ; valeur » de toute la période. */
export function indicatorsCsv(data: Indicators): string {
  const pct = (value: number | null) => (value === null ? '' : `${String(value).replace('.', ',')} %`);
  const rows: [string, string, string | number | null][] = [
    ['Période', 'Du', day(data.periode.du)],
    ['Période', 'Au', day(data.periode.au)],
    ['Filtre', 'Agent (id)', data.filtre.relais],
    ['Filtre', 'Secteur', data.filtre.secteur],
    ['Bénéficiaires', 'Inscrites (actives)', data.beneficiaires.total],
    ['Bénéficiaires', 'Nouvelles sur la période', data.beneficiaires.nouvelles],
    ['Bénéficiaires', 'dont inscrites par un agent', data.beneficiaires.inscritesParAgent],
    ['Bénéficiaires', 'Rattachées à un agent', data.beneficiaires.avecAgent],
    ['Bénéficiaires', 'Ont accepté le partage du suivi', data.beneficiaires.consentantes],
    ['Bénéficiaires', 'Taux de consentement au partage', pct(data.beneficiaires.tauxConsentement)],
    ['Bénéficiaires', 'Connectées à l’app sur la période', data.beneficiaires.actives],
    ['Grossesse', 'Grossesses suivies', data.grossesse.suivies],
    ['Grossesse', 'Accouchements sur la période', data.grossesse.terminees],
    ['Grossesse', 'Avec CPN 1', data.grossesse.avecCpn1],
    ['Grossesse', 'Taux CPN 1', pct(data.grossesse.tauxCpn1)],
    ['Grossesse', 'CPN 1 avant 12 semaines', data.grossesse.cpn1Precoce],
    ['Grossesse', 'Taux CPN 1 précoce', pct(data.grossesse.tauxCpn1Precoce)],
    ['Grossesse', '4 CPN ou plus (accouchées)', data.grossesse.cpn4Plus],
    ['Grossesse', 'Taux CPN 4+ (accouchées)', pct(data.grossesse.tauxCpn4Plus)],
    ['Grossesse', 'Visites CPN sur la période', data.grossesse.visitesCpn],
    ['Vaccination', 'Enfants de 12 à 23 mois', data.vaccination.enfants12a23Mois],
    ['Vaccination', 'Penta 3 reçu', data.vaccination.penta3],
    ['Vaccination', 'Couverture Penta 3', pct(data.vaccination.tauxPenta3)],
    ['Vaccination', 'RR 1 reçu', data.vaccination.rr1],
    ['Vaccination', 'Couverture RR 1', pct(data.vaccination.tauxRr1)],
    ['Vaccination', 'Complètement vaccinés', data.vaccination.completementVaccines],
    ['Vaccination', 'Taux complètement vaccinés', pct(data.vaccination.tauxCompletementVaccines)],
    ['Vaccination', 'Mamans avec Td 2+ (grossesses suivies)', data.vaccination.mamansTd2Plus],
    ['Vaccination', 'Taux Td 2+', pct(data.vaccination.tauxTd2Plus)],
    ['Vaccination', 'Doses enfants enregistrées', data.vaccination.dosesEnfants],
    ['Vaccination', 'Doses mamans enregistrées', data.vaccination.dosesMamans],
    ['Planification familiale', 'Utilisatrices actives', data.planification.utilisatricesActives],
    ['Planification familiale', 'Nouvelles utilisatrices', data.planification.nouvellesUtilisatrices],
    ['Planification familiale', 'Arrêts sur la période', data.planification.arrets],
    [
      'Planification familiale',
      'Renouvellements en retard (fin de période)',
      data.planification.renouvellementsEnRetard,
    ],
    ...Object.entries(data.planification.parMethode).map(
      ([nom, n]) => ['Planification familiale', `Méthode : ${nom}`, n] as [string, string, number],
    ),
    ...Object.entries(data.planification.raisonsArret).map(
      ([raison, n]) =>
        ['Planification familiale', `Raison d’arrêt : ${raison}`, n] as [string, string, number],
    ),
    ['Alertes', 'Alertes reçues', data.alertes.total],
    ['Alertes', 'Traitées', data.alertes.parStatut.traitee ?? 0],
    ['Alertes', 'Taux de traitement', pct(data.alertes.tauxTraitees)],
    ['Alertes', 'Délai médian de traitement (heures)', data.alertes.delaiMedianHeures],
    ...Object.entries(data.alertes.parSigne).map(
      ([signe, n]) => ['Alertes', `Signe : ${signe}`, n] as [string, string, number],
    ),
    ...Object.entries(data.agents.suivis).map(
      ([type, n]) => ['Agents', `Suivis : ${type}`, n] as [string, string, number],
    ),
  ];
  return toCsv(['Domaine', 'Indicateur', 'Valeur'], rows);
}

export function monthlyCsv(data: Indicators): string {
  return toCsv(
    [
      'Mois',
      'Nouvelles bénéficiaires',
      'Visites CPN',
      'Doses enfants',
      'Méthodes PF commencées',
      'Alertes',
      'Suivis des agents',
    ],
    data.parMois.map((m) => [
      m.mois,
      m.nouvellesBeneficiaires,
      m.visitesCpn,
      m.dosesEnfants,
      m.methodesCommencees,
      m.alertes,
      m.suivisAgents,
    ]),
  );
}

export async function agentsCsv(filter: IndicatorFilter): Promise<string> {
  const agents = await indicateurs.agentsActivity(filter);
  return toCsv(
    [
      'Agent',
      'Secteur',
      'Actif',
      'Dernière connexion',
      'Bénéficiaires',
      'Partage accepté',
      'Inscrites sur la période',
      'Appels',
      'Visites',
      'Orientations',
      'Autres suivis',
      'Alertes reçues',
      'Alertes traitées',
      'Délai médian (h)',
    ],
    agents.map((a) => [
      a.name,
      a.secteur,
      a.actif,
      a.derniereConnexion,
      a.beneficiaires,
      a.consentantes,
      a.inscrites,
      a.appels,
      a.visites,
      a.orientations,
      a.autresSuivis,
      a.alertesRecues,
      a.alertesTraitees,
      a.delaiMedianHeures,
    ]),
  );
}

/** Liste nominative des bénéficiaires : identité et rattachement, sans aucune donnée de santé. */
export async function beneficiariesCsv(
  filter: Pick<IndicatorFilter, 'relais' | 'secteur' | 'zone'>,
): Promise<string> {
  const zones = filter.zone ? await zoneService.withDescendants(filter.zone) : null;
  const users = await User.find({
    role: 'user',
    ...(zones ? { zone: { $in: zones } } : {}),
    ...(filter.relais ? { relais: filter.relais } : {}),
    ...(filter.secteur
      ? { secteur: new RegExp(filter.secteur.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }
      : {}),
  })
    .sort({ name: 1 })
    .populate<{ relais: { name: string } | null }>('relais', 'name');
  return toCsv(
    [
      'Nom',
      'Téléphone (+227)',
      'Secteur',
      'Agent',
      'Partage du suivi',
      'Inscrite par un agent',
      'Inscrite le',
      'Active',
      'Dernière connexion',
    ],
    users.map((u) => [
      u.name,
      nationalPhone(u.phone),
      u.secteur,
      u.relais?.name ?? null,
      u.partageRelais,
      Boolean(u.inscritPar),
      u.createdAt,
      u.isActive,
      u.lastLoginAt,
    ]),
  );
}
