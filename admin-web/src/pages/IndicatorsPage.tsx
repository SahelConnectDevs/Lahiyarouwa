import { useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';

import { api, download, errorMessage } from '../api/client';
import type { Agent, AgentActivity, Dhis2Status, Indicators, MonthlyRow, Rate } from '../api/types';
import { Empty, ErrorBox, Loading, PageHeader, StatCard } from '../components/ui';
import { ZoneSelect } from '../components/ZoneSelect';
import { useApi } from '../hooks/useApi';
import { formatDate, formatNumber } from '../utils/format';

const iso = (d: Date) => d.toISOString().slice(0, 10);

/** Périodes rapides : la plupart des rapports bailleurs sont mensuels, trimestriels ou annuels. */
function presets(now = new Date()) {
  const monthsAgo = (n: number) => {
    const d = new Date(now);
    d.setMonth(d.getMonth() - n);
    return d;
  };
  const startOfYear = new Date(now.getFullYear(), 0, 1);
  return [
    { label: '30 derniers jours', du: iso(new Date(now.getTime() - 30 * 86_400_000)), au: iso(now) },
    { label: '3 derniers mois', du: iso(monthsAgo(3)), au: iso(now) },
    { label: '12 derniers mois', du: iso(monthsAgo(12)), au: iso(now) },
    { label: 'Depuis le 1er janvier', du: iso(startOfYear), au: iso(now) },
  ];
}

const pct = (value: Rate) => (value === null ? '—' : `${String(value).replace('.', ',')} %`);

const SERIES: { key: keyof Omit<MonthlyRow, 'mois'>; label: string }[] = [
  { key: 'nouvellesBeneficiaires', label: 'Nouvelles bénéficiaires' },
  { key: 'visitesCpn', label: 'Visites CPN' },
  { key: 'dosesEnfants', label: 'Doses de vaccin (enfants)' },
  { key: 'methodesCommencees', label: 'Méthodes PF commencées' },
  { key: 'alertes', label: 'Alertes' },
  { key: 'suivisAgents', label: 'Suivis des agents' },
];

const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const monthLabel = (key: string) => {
  const [year, month] = key.split('-');
  return `${MONTHS[Number(month) - 1]} ${year?.slice(2)}`;
};

/**
 * Indicateurs pour l'ONG et les bailleurs : uniquement des chiffres agrégés
 * (aucune donnée de santé individuelle), filtrables par période, agent et
 * secteur, exportables en CSV pour Excel.
 */
export function IndicatorsPage() {
  const [params, setParams] = useSearchParams();
  const defaults = presets()[2]!;
  const du = params.get('du') ?? defaults.du;
  const au = params.get('au') ?? defaults.au;
  const relais = params.get('relais') ?? '';
  const secteur = params.get('secteur') ?? '';
  const zone = params.get('zone') ?? '';
  const query = { du, au, relais, secteur, zone };
  const key = JSON.stringify(query);

  const agents = useApi((signal) => api<Agent[]>('/admin/relais', { signal }), 'agents');
  const data = useApi((signal) => api<Indicators>('/admin/indicateurs', { query, signal }), key);
  const activity = useApi(
    (signal) => api<AgentActivity[]>('/admin/indicateurs/agents', { query, signal }),
    `agents-${key}`,
  );
  const [secteurInput, setSecteurInput] = useState(secteur);
  const [exporting, setExporting] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  function update(next: Partial<typeof query>) {
    const merged = { ...query, ...next };
    setParams(
      Object.fromEntries(Object.entries(merged).filter(([, v]) => v)),
      { replace: true },
    );
  }

  async function exportCsv(path: string) {
    setExporting(path);
    setExportError(null);
    try {
      await download(path, query);
    } catch (err) {
      setExportError(errorMessage(err));
    } finally {
      setExporting(null);
    }
  }

  const d = data.data;

  return (
    <>
      <PageHeader
        title="Indicateurs"
        subtitle="Chiffres agrégés pour les rapports d’activité. Aucune donnée de santé individuelle."
      />

      <section className="card filters-card">
        <div className="chips" role="group" aria-label="Période">
          {presets().map((p) => (
            <button
              key={p.label}
              type="button"
              className={`chip${p.du === du && p.au === au ? ' chip-active' : ''}`}
              onClick={() => update({ du: p.du, au: p.au })}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="filters">
          <label className="field">
            <span>Du</span>
            <input type="date" value={du} max={au} onChange={(e) => e.target.value && update({ du: e.target.value })} />
          </label>
          <label className="field">
            <span>Au</span>
            <input type="date" value={au} min={du} onChange={(e) => e.target.value && update({ au: e.target.value })} />
          </label>
          <label className="field">
            <span>Agent</span>
            <select value={relais} onChange={(e) => update({ relais: e.target.value })}>
              <option value="">Tous les agents</option>
              {(agents.data ?? []).map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Zone</span>
            <ZoneSelect
              endpoint="/admin/zones"
              value={zone}
              onChange={(value) => update({ zone: value })}
              emptyLabel="Toutes les zones"
            />
          </label>
          <form
            className="field"
            onSubmit={(e) => {
              e.preventDefault();
              update({ secteur: secteurInput.trim() });
            }}
          >
            <span>Secteur</span>
            <input
              type="search"
              value={secteurInput}
              placeholder="Ex : commune V"
              onChange={(e) => setSecteurInput(e.target.value)}
              onBlur={() => secteurInput.trim() !== secteur && update({ secteur: secteurInput.trim() })}
            />
          </form>
        </div>
        <div className="export-row">
          <span className="muted small">Exporter (CSV pour Excel) :</span>
          {[
            ['/admin/exports/indicateurs.csv', 'Indicateurs'],
            ['/admin/exports/indicateurs-mensuels.csv', 'Par mois'],
            ['/admin/exports/agents.csv', 'Activité des agents'],
            ['/admin/exports/beneficiaires.csv', 'Liste des bénéficiaires'],
          ].map(([path, label]) => (
            <button
              key={path}
              type="button"
              className="btn btn-small"
              disabled={exporting !== null}
              onClick={() => exportCsv(path!)}
            >
              {exporting === path ? 'Export…' : label}
            </button>
          ))}
        </div>
        {exportError && <ErrorBox message={exportError} />}
      </section>

      {data.error && <ErrorBox message={data.error} onRetry={data.reload} />}
      {data.loading && !d && <Loading />}
      {d && <IndicatorsContent data={d} />}

      <section className="card">
        <h2 className="section-title">Activité des agents</h2>
        {activity.error && <ErrorBox message={activity.error} onRetry={activity.reload} />}
        {activity.data &&
          (activity.data.length === 0 ? (
            <Empty>Aucun agent pour ce filtre.</Empty>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Agent</th>
                    <th className="num">Bénéficiaires</th>
                    <th className="num">Partage</th>
                    <th className="num">Inscrites</th>
                    <th className="num">Appels</th>
                    <th className="num">Visites</th>
                    <th className="num">Orientations</th>
                    <th className="num">Alertes traitées</th>
                    <th className="num">Délai médian</th>
                  </tr>
                </thead>
                <tbody>
                  {activity.data.map((a) => (
                    <tr key={a.id}>
                      <td>
                        <strong>{a.name}</strong>
                        <br />
                        <small className="muted">
                          {a.secteur ?? '—'} · connecté le {formatDate(a.derniereConnexion)}
                        </small>
                      </td>
                      <td className="num">{a.beneficiaires}</td>
                      <td className="num">{a.consentantes}</td>
                      <td className="num">{a.inscrites}</td>
                      <td className="num">{a.appels}</td>
                      <td className="num">{a.visites}</td>
                      <td className="num">{a.orientations}</td>
                      <td className="num">
                        {a.alertesTraitees} / {a.alertesRecues}
                      </td>
                      <td className="num">{a.delaiMedianHeures === null ? '—' : `${a.delaiMedianHeures} h`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
      </section>

      <Dhis2Export />
    </>
  );
}

function Indicator({ label, value, detail }: { label: string; value: ReactNode; detail?: ReactNode }) {
  return (
    <li>
      <span>
        {label}
        {detail && (
          <>
            <br />
            <small className="muted">{detail}</small>
          </>
        )}
      </span>
      <strong>{value}</strong>
    </li>
  );
}

function Breakdown({ title, values }: { title: string; values: Record<string, number> }) {
  const rows = Object.entries(values).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...rows.map(([, n]) => n));
  return (
    <>
      <h3 className="subsection-title">{title}</h3>
      {rows.length === 0 ? (
        <p className="muted small">Aucune donnée sur la période.</p>
      ) : (
        <ul className="bars">
          {rows.map(([label, n]) => (
            <li key={label}>
              <span className="bar-label" title={label}>
                {label}
              </span>
              <span className="bar-track">
                <span className="bar-fill" style={{ width: `${(n / max) * 100}%` }} />
              </span>
              <strong>{n}</strong>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function IndicatorsContent({ data: d }: { data: Indicators }) {
  return (
    <div className="stack">
      <p className="muted small">
        Du {formatDate(d.periode.du)} au {formatDate(d.periode.au)}
        {d.filtre.secteur && ` · secteur « ${d.filtre.secteur} »`}
      </p>
      <div className="stat-grid">
        <StatCard label="Bénéficiaires" value={formatNumber(d.beneficiaires.total)} hint={`+${d.beneficiaires.nouvelles} sur la période`} tone="pink" />
        <StatCard label="Grossesses suivies" value={formatNumber(d.grossesse.suivies)} hint={`CPN 4+ : ${pct(d.grossesse.tauxCpn4Plus)}`} tone="blue" />
        <StatCard label="Couverture Penta 3" value={pct(d.vaccination.tauxPenta3)} hint={`${d.vaccination.enfants12a23Mois} enfants de 12 à 23 mois`} tone="green" />
        <StatCard label="Utilisatrices PF" value={formatNumber(d.planification.utilisatricesActives)} hint={`${d.planification.nouvellesUtilisatrices} nouvelles`} tone="orange" />
      </div>

      <MonthlyChart rows={d.parMois} />

      <div className="two-cols">
        <section className="card">
          <h2 className="section-title">Bénéficiaires</h2>
          <ul className="kv">
            <Indicator label="Inscrites (comptes actifs)" value={d.beneficiaires.total} />
            <Indicator label="Nouvelles sur la période" value={d.beneficiaires.nouvelles} detail={`dont ${d.beneficiaires.inscritesParAgent} inscrites par un agent`} />
            <Indicator label="Rattachées à un agent" value={d.beneficiaires.avecAgent} />
            <Indicator label="Partage du suivi accepté" value={pct(d.beneficiaires.tauxConsentement)} detail={`${d.beneficiaires.consentantes} bénéficiaires`} />
            <Indicator label="Connectées à l’app" value={d.beneficiaires.actives} detail="sur la période" />
          </ul>
        </section>

        <section className="card">
          <h2 className="section-title">Grossesse et CPN</h2>
          <ul className="kv">
            <Indicator label="Grossesses suivies" value={d.grossesse.suivies} detail={`${d.grossesse.terminees} accouchements sur la période`} />
            <Indicator label="Avec au moins une CPN" value={pct(d.grossesse.tauxCpn1)} detail={`${d.grossesse.avecCpn1} grossesses`} />
            <Indicator label="CPN 1 avant 12 semaines" value={pct(d.grossesse.tauxCpn1Precoce)} detail={`${d.grossesse.cpn1Precoce} grossesses`} />
            <Indicator label="4 CPN ou plus" value={pct(d.grossesse.tauxCpn4Plus)} detail={`${d.grossesse.cpn4Plus} sur ${d.grossesse.terminees} accouchées`} />
            <Indicator label="Visites CPN notées" value={d.grossesse.visitesCpn} />
          </ul>
        </section>

        <section className="card">
          <h2 className="section-title">Vaccination</h2>
          <ul className="kv">
            <Indicator label="Enfants de 12 à 23 mois" value={d.vaccination.enfants12a23Mois} detail="à la fin de la période" />
            <Indicator label="Penta 3" value={pct(d.vaccination.tauxPenta3)} detail={`${d.vaccination.penta3} enfants`} />
            <Indicator label="RR 1 (rougeole-rubéole)" value={pct(d.vaccination.tauxRr1)} detail={`${d.vaccination.rr1} enfants`} />
            <Indicator label="Complètement vaccinés" value={pct(d.vaccination.tauxCompletementVaccines)} detail={`${d.vaccination.completementVaccines} enfants (vaccins prévus avant 9 mois)`} />
            <Indicator label="Mamans avec Td 2 ou plus" value={pct(d.vaccination.tauxTd2Plus)} detail={`${d.vaccination.mamansTd2Plus} grossesses suivies`} />
            <Indicator label="Doses enregistrées" value={d.vaccination.dosesEnfants + d.vaccination.dosesMamans} detail={`${d.vaccination.dosesEnfants} enfants · ${d.vaccination.dosesMamans} mamans`} />
          </ul>
        </section>

        <section className="card">
          <h2 className="section-title">Planification familiale</h2>
          <ul className="kv">
            <Indicator label="Utilisatrices actives" value={d.planification.utilisatricesActives} />
            <Indicator label="Nouvelles utilisatrices" value={d.planification.nouvellesUtilisatrices} detail="première méthode enregistrée" />
            <Indicator label="Arrêts" value={d.planification.arrets} />
            <Indicator label="Renouvellements en retard" value={d.planification.renouvellementsEnRetard} detail="à la fin de la période" />
          </ul>
          <Breakdown title="Méthodes utilisées" values={d.planification.parMethode} />
          <Breakdown title="Raisons d’arrêt" values={d.planification.raisonsArret} />
        </section>

        <section className="card">
          <h2 className="section-title">Alertes</h2>
          <ul className="kv">
            <Indicator label="Alertes reçues" value={d.alertes.total} />
            <Indicator label="Traitées" value={pct(d.alertes.tauxTraitees)} detail={`${d.alertes.parStatut.traitee ?? 0} alertes`} />
            <Indicator label="Délai médian de traitement" value={d.alertes.delaiMedianHeures === null ? '—' : `${d.alertes.delaiMedianHeures} h`} />
          </ul>
          <Breakdown title="Signes signalés" values={d.alertes.parSigne} />
        </section>
      </div>
    </div>
  );
}

/** Une série mensuelle à la fois (choisie dans la liste), en barres, avec le tableau des valeurs. */
function MonthlyChart({ rows }: { rows: MonthlyRow[] }) {
  const [series, setSeries] = useState<(typeof SERIES)[number]['key']>('nouvellesBeneficiaires');
  const [showTable, setShowTable] = useState(false);
  const label = SERIES.find((s) => s.key === series)!.label;
  const max = Math.max(1, ...rows.map((r) => r[series]));
  const total = rows.reduce((sum, r) => sum + r[series], 0);

  return (
    <section className="card">
      <div className="chart-head">
        <h2 className="section-title">Évolution par mois</h2>
        <select value={series} aria-label="Indicateur affiché" onChange={(e) => setSeries(e.target.value as typeof series)}>
          {SERIES.map((s) => (
            <option key={s.key} value={s.key}>
              {s.label}
            </option>
          ))}
        </select>
      </div>
      <p className="muted small">
        {label} : <strong>{formatNumber(total)}</strong> sur la période
      </p>
      <div className="month-chart" role="img" aria-label={`${label} par mois`}>
        {rows.map((r) => (
          <div key={r.mois} className="month-col" title={`${monthLabel(r.mois)} : ${r[series]}`}>
            <span className="month-value">{r[series] || ''}</span>
            <span className="month-bar" style={{ height: `${(r[series] / max) * 100}%` }} />
            <span className="month-label">{monthLabel(r.mois)}</span>
          </div>
        ))}
      </div>
      <button type="button" className="btn btn-ghost btn-small" onClick={() => setShowTable((v) => !v)}>
        {showTable ? 'Masquer le tableau' : 'Voir le tableau des valeurs'}
      </button>
      {showTable && (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Mois</th>
                {SERIES.map((s) => (
                  <th key={s.key} className="num">
                    {s.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.mois}>
                  <td>{monthLabel(r.mois)}</td>
                  {SERIES.map((s) => (
                    <td key={s.key} className="num">
                      {r[s.key]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

/** Mois « AAAA-MM » à l'heure du Niger, décalé de `offset` mois. */
function nigerMonth(offset = 0, now = new Date()): string {
  const [year, month] = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Africa/Niamey' })
    .format(now)
    .split('-')
    .map(Number) as [number, number];
  const date = new Date(Date.UTC(year, month - 1 + offset, 1));
  return date.toISOString().slice(0, 7);
}

/**
 * Export mensuel au format IHE ADX pour le DHIS2 national (NORMES.md, étape 4).
 * Des agrégats par zone codée, jamais de données individuelles.
 */
function Dhis2Export() {
  const status = useApi((signal) => api<Dhis2Status>('/admin/dhis2/configuration', { signal }), 'dhis2-status');
  const [mois, setMois] = useState(() => nigerMonth(-1));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const s = status.data;

  async function exportAdx() {
    setBusy(true);
    setError(null);
    try {
      await download('/admin/exports/dhis2.adx', { mois });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card">
      <h2 className="section-title">Export DHIS2 (format ADX)</h2>
      <p className="muted small">
        Les indicateurs d’un mois, par zone, au format standard IHE ADX, à importer dans le DHIS2 national. Seules les
        zones qui ont un code DHIS2 (page Zones) et les indicateurs reliés à un élément de données du Ministère sont
        envoyés. Ce sont des nombres agrégés : aucune donnée individuelle.
      </p>
      {status.error && <ErrorBox message={status.error} onRetry={status.reload} />}
      {s && (
        <>
          <p className="small">
            Zones reliées : <strong>{s.zonesAvecCode}</strong> · indicateurs reliés :{' '}
            <strong>
              {s.elementsRelies} / {s.elements.length}
            </strong>{' '}
            · data set : <strong>{s.dataSet ?? '—'}</strong>
          </p>
          {!s.pret && (
            <p className="small">
              Pas encore prêt. Il manque : {s.manque.join(' ; ')}.
            </p>
          )}
          <div className="export-row">
            <label className="field">
              <span>Mois</span>
              <input type="month" value={mois} max={nigerMonth()} onChange={(e) => e.target.value && setMois(e.target.value)} />
            </label>
            <button type="button" className="btn btn-small" disabled={busy || !s.pret} onClick={exportAdx}>
              {busy ? 'Export…' : 'Télécharger le fichier ADX'}
            </button>
          </div>
        </>
      )}
      {error && <ErrorBox message={error} />}
    </section>
  );
}
