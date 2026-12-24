import { Link, useSearchParams } from 'react-router';

import { api } from '../api/client';
import type { AuditEntry, Paginated, SystemStatus } from '../api/types';
import { Badge, Empty, ErrorBox, Loading, PageHeader, Pagination, StatCard } from '../components/ui';
import { useApi } from '../hooks/useApi';
import { formatDateTime, ROLE_LABELS } from '../utils/format';

/** Libellés lisibles des actions journalisées (backend : audit('…') dans les routes). */
const ACTION_LABELS: Record<string, string> = {
  'auth.login': 'Connexion',
  'auth.login.failed': 'Échec de connexion',
  'auth.password_reset': 'Mot de passe réinitialisé (lien e-mail)',
  'user.create': 'Compte créé',
  'user.view': 'Fiche consultée',
  'user.update': 'Compte modifié',
  'user.delete': 'Compte supprimé',
  'user.reset_password': 'Mot de passe provisoire généré',
  'alerte.update': 'Alerte mise à jour',
  'beneficiaire.inscription': 'Femme inscrite par un agent',
  'beneficiaire.consultation': 'Fiche consultée par l’agent',
  'suivi.create': 'Suivi noté',
  'export.indicateurs': 'Export des indicateurs',
  'export.indicateurs_mensuels': 'Export des indicateurs mensuels',
  'export.agents': 'Export de l’activité des agents',
  'export.beneficiaires': 'Export de la liste des bénéficiaires',
};

const actionLabel = (action: string) => {
  if (ACTION_LABELS[action]) return ACTION_LABELS[action];
  const m = /^contenu\.(.+)\.(create|update|delete)$/.exec(action);
  if (m) return `Contenu « ${m[1]} » ${{ create: 'ajouté', update: 'modifié', delete: 'supprimé' }[m[2] as 'create']}`;
  return action;
};

const FILTERS = [
  { value: '', label: 'Toutes les actions' },
  { value: 'auth', label: 'Connexions' },
  { value: 'auth.login.failed', label: 'Échecs de connexion' },
  { value: 'user', label: 'Comptes' },
  { value: 'beneficiaire', label: 'Agents : inscriptions et consultations' },
  { value: 'export', label: 'Exports' },
  { value: 'contenu', label: 'Contenus' },
  { value: 'alerte', label: 'Alertes' },
];

/** Journal d'activité : qui a fait quoi, quand, d'où. Conservé 2 ans. */
export function JournalPage() {
  const [params, setParams] = useSearchParams();
  const page = Number(params.get('page') ?? '1') || 1;
  const action = params.get('action') ?? '';
  const cible = params.get('cible') ?? '';
  const acteur = params.get('acteur') ?? '';
  const list = useApi(
    (signal) =>
      api<Paginated<AuditEntry>>('/admin/journal', { query: { action, cible, acteur, page, limit: 50 }, signal }),
    `${action}-${cible}-${acteur}-${page}`,
  );

  function go(next: Record<string, string | number>) {
    const merged = { action, cible, acteur, page: 1, ...next } as Record<string, string | number>;
    setParams(
      Object.fromEntries(
        Object.entries(merged)
          .filter(([k, v]) => v && !(k === 'page' && v === 1))
          .map(([k, v]) => [k, String(v)]),
      ),
    );
  }

  return (
    <>
      <PageHeader
        title="Journal d’activité"
        subtitle="Connexions, modifications de comptes, consultations de fiches par les agents et exports. Conservé 2 ans."
      />
      <div className="filters">
        <select value={action} aria-label="Type d’action" onChange={(e) => go({ action: e.target.value })}>
          {FILTERS.map((f) => (
            <option key={f.value} value={f.value}>
              {f.label}
            </option>
          ))}
        </select>
        {(cible || acteur) && (
          <button type="button" className="btn" onClick={() => go({ cible: '', acteur: '' })}>
            Retirer le filtre sur le compte ✕
          </button>
        )}
      </div>
      {list.error && <ErrorBox message={list.error} onRetry={list.reload} />}
      {list.loading && !list.data && <Loading />}
      {list.data &&
        (list.data.items.length === 0 ? (
          <div className="card">
            <Empty>Aucune activité pour ce filtre.</Empty>
          </div>
        ) : (
          <div className="card">
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Action</th>
                    <th>Par</th>
                    <th>Concerne</th>
                    <th>Détails</th>
                  </tr>
                </thead>
                <tbody>
                  {list.data.items.map((e) => (
                    <tr key={e.id}>
                      <td className="nowrap">{formatDateTime(e.date)}</td>
                      <td>
                        {e.action === 'auth.login.failed' ? (
                          <Badge tone="red">{actionLabel(e.action)}</Badge>
                        ) : (
                          actionLabel(e.action)
                        )}
                      </td>
                      <td>
                        {e.acteur ? (
                          <button type="button" className="link-button" onClick={() => go({ acteur: e.acteur!.id })}>
                            {e.acteur.name}
                          </button>
                        ) : (
                          '—'
                        )}
                        {e.acteur && <small className="muted"> · {ROLE_LABELS[e.acteur.role]}</small>}
                        {e.ip && <small className="muted nowrap"> · {e.ip}</small>}
                      </td>
                      <td>
                        {e.cible?.type === 'user' && e.cible.id ? (
                          e.cible.label ? (
                            <Link to={`/utilisateurs/${e.cible.id}`}>{e.cible.label}</Link>
                          ) : (
                            <span className="muted">Compte supprimé</span>
                          )
                        ) : (
                          (e.cible?.type ?? '—')
                        )}
                      </td>
                      <td className="small">
                        {e.details?.champs && <span>Champs : {e.details.champs.join(', ')}</span>}
                        {e.details?.valeurs && (
                          <span className="muted">
                            {' '}
                            (
                            {Object.entries(e.details.valeurs)
                              .map(([k, v]) => `${k} = ${String(v)}`)
                              .join(', ')}
                            )
                          </span>
                        )}
                        {e.details?.filtres && (
                          <span>
                            Filtres :{' '}
                            {Object.entries(e.details.filtres)
                              .map(([k, v]) => `${k} = ${String(v)}`)
                              .join(', ')}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              page={list.data.page}
              totalPages={list.data.totalPages}
              total={list.data.total}
              onChange={(p) => go({ page: p })}
            />
          </div>
        ))}
    </>
  );
}

const size = (bytes: number) => {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(1).replace('.', ',')} Go`;
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(1).replace('.', ',')} Mo`;
  return `${Math.max(1, Math.round(bytes / 1024))} Ko`;
};

const duration = (seconds: number) => {
  const days = Math.floor(seconds / 86_400);
  const hours = Math.floor((seconds % 86_400) / 3600);
  if (days) return `${days} j ${hours} h`;
  return `${hours} h ${Math.floor((seconds % 3600) / 60)} min`;
};

/** État du serveur : base, sauvegardes, mémoire, événements de sécurité récents. */
export function SystemPage() {
  const status = useApi((signal) => api<SystemStatus>('/admin/systeme', { signal }), 'systeme');
  const s = status.data;
  const db = s?.base;
  const backups = s?.sauvegardes;
  const offsite = backups && 'horsSite' in backups ? backups.horsSite : null;

  return (
    <>
      <PageHeader
        title="État du système"
        subtitle="Santé de l’API, de la base de données et des sauvegardes."
        actions={
          <button type="button" className="btn" onClick={status.reload} disabled={status.loading}>
            Actualiser
          </button>
        }
      />
      {status.error && <ErrorBox message={status.error} onRetry={status.reload} />}
      {status.loading && !s && <Loading />}
      {s && db && backups && (
        <div className="stack">
          {(db.etat !== 'en ligne' ||
            (backups.configure && 'enRetard' in backups && backups.enRetard) ||
            offsite?.enRetard ||
            (db.etat === 'en ligne' && db.quotaM0Pourcent >= 80) ||
            s.dernieres24h.echecsConnexion >= 10) && (
            <div className="callouts">
              {db.etat !== 'en ligne' && <div className="callout callout-red">La base de données est injoignable.</div>}
              {backups.configure && 'enRetard' in backups && backups.enRetard && (
                <div className="callout callout-red">
                  Aucune sauvegarde depuis plus de 36 h : vérifiez l’application PM2 « lahiyarouwa-backup ».
                </div>
              )}
              {offsite?.enRetard && (
                <div className="callout callout-red">
                  {'erreurConfiguration' in offsite
                    ? `Copie hors site mal configurée : ${offsite.erreurConfiguration}`
                    : 'Aucune copie hors site réussie depuis plus de 36 h : voir le journal de « lahiyarouwa-backup ».'}
                </div>
              )}
              {db.etat === 'en ligne' && db.quotaM0Pourcent >= 80 && (
                <div className="callout callout-orange">
                  La base occupe {db.quotaM0Pourcent} % du quota gratuit Atlas (512 Mo) : prévoir un cluster payant.
                </div>
              )}
              {s.dernieres24h.echecsConnexion >= 10 && (
                <Link to="/journal?action=auth.login.failed" className="callout callout-orange">
                  {s.dernieres24h.echecsConnexion} échecs de connexion sur des comptes admin ou agent en 24 h →
                </Link>
              )}
            </div>
          )}

          <div className="stat-grid">
            <StatCard
              label="Base de données"
              value={db.etat === 'en ligne' ? 'En ligne' : 'Hors ligne'}
              hint={db.etat === 'en ligne' ? `${db.latenceMs} ms · ${size(db.tailleOctets)}` : undefined}
              tone={db.etat === 'en ligne' ? 'green' : 'orange'}
            />
            <StatCard
              label="Quota Atlas gratuit"
              value={db.etat === 'en ligne' ? `${String(db.quotaM0Pourcent).replace('.', ',')} %` : '—'}
              hint="sur 512 Mo"
              tone="blue"
            />
            <StatCard
              label="Dernière sauvegarde"
              value={
                !backups.configure
                  ? 'Non configurée'
                  : 'derniere' in backups && backups.derniere
                    ? `il y a ${backups.derniere.ageHeures} h`
                    : 'Aucune'
              }
              hint={'nombre' in backups ? `${backups.nombre} conservées` : undefined}
              tone={backups.configure && 'enRetard' in backups && !backups.enRetard ? 'green' : 'orange'}
            />
            <StatCard label="En ligne depuis" value={duration(s.demarreIlYaSecondes)} tone="pink" />
          </div>

          <div className="two-cols">
            <section className="card">
              <h2 className="section-title">Serveur</h2>
              <ul className="kv">
                <li>
                  <span>Version de l’API</span>
                  <strong>{s.version ?? '—'}</strong>
                </li>
                <li>
                  <span>Release déployée</span>
                  <strong>{s.release}</strong>
                </li>
                <li>
                  <span>Node.js · environnement</span>
                  <strong>
                    {s.node} · {s.environnement}
                  </strong>
                </li>
                <li>
                  <span>Mémoire du processus</span>
                  <strong>{size(s.memoire.processusOctets)}</strong>
                </li>
                <li>
                  <span>Mémoire libre du serveur</span>
                  <strong>
                    {size(s.memoire.systemeLibreOctets)} / {size(s.memoire.systemeTotalOctets)}
                  </strong>
                </li>
                <li>
                  <span>Charge (1, 5, 15 min)</span>
                  <strong>{s.chargeMoyenne.join(' · ')}</strong>
                </li>
                <li>
                  <span>Envoi d’e-mails</span>
                  <strong>
                    {s.mail.configure ? <Badge tone="green">Configuré</Badge> : <Badge tone="orange">Non configuré</Badge>}
                  </strong>
                </li>
              </ul>
            </section>
            <section className="card">
              <h2 className="section-title">Sauvegardes et sécurité</h2>
              <ul className="kv">
                {'derniere' in backups && backups.derniere && (
                  <li>
                    <span>Dernier fichier</span>
                    <strong>
                      {formatDateTime(backups.derniere.date)} · {size(backups.derniere.tailleOctets)}
                    </strong>
                  </li>
                )}
                {'disqueLibreOctets' in backups && (
                  <li>
                    <span>Disque libre</span>
                    <strong>
                      {size(backups.disqueLibreOctets)} / {size(backups.disqueTotalOctets)}
                    </strong>
                  </li>
                )}
                {offsite && (
                  <li>
                    <span>Copie hors site</span>
                    <strong>
                      {'erreurConfiguration' in offsite ? (
                        <Badge tone="orange">Configuration incomplète</Badge>
                      ) : !offsite.configure ? (
                        <Badge tone="orange">Non configurée</Badge>
                      ) : offsite.dernierEnvoi ? (
                        <>
                          {formatDateTime(offsite.dernierEnvoi.date)} · {size(offsite.dernierEnvoi.octets)} · chiffrée
                        </>
                      ) : (
                        'Aucun envoi pour l’instant'
                      )}
                    </strong>
                  </li>
                )}
                {offsite && 'dernierEchec' in offsite && offsite.dernierEchec && (
                  <li>
                    <span>Dernier échec hors site</span>
                    <strong>
                      {formatDateTime(offsite.dernierEchec.date)} · {offsite.dernierEchec.erreur}
                    </strong>
                  </li>
                )}
                {'erreur' in backups && (
                  <li>
                    <span>Sauvegardes</span>
                    <strong>{backups.erreur}</strong>
                  </li>
                )}
                <li>
                  <span>Échecs de connexion (24 h)</span>
                  <strong>
                    <Link to="/journal?action=auth.login.failed">{s.dernieres24h.echecsConnexion}</Link>
                  </strong>
                </li>
                <li>
                  <span>Exports de données (24 h)</span>
                  <strong>
                    <Link to="/journal?action=export">{s.dernieres24h.exports}</Link>
                  </strong>
                </li>
              </ul>
              {offsite && !offsite.configure && (
                <p className="muted small">
                  Les sauvegardes restent sur le VPS : la copie chiffrée hors serveur n’est pas encore configurée
                  (voir backend/README.md).
                </p>
              )}
            </section>
          </div>
        </div>
      )}
    </>
  );
}
