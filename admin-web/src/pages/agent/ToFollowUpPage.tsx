import { Link } from 'react-router';

import { api } from '../../api/client';
import type { ToFollowUpItem } from '../../api/types';
import { Badge, Empty, ErrorBox, Loading, PageHeader } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import { formatDate, REMINDER_LABELS, telHref } from '../../utils/format';

/** Rendez-vous manqués affichés par femme ; le reste est sur sa fiche. */
const MAX_LINES = 3;

/** Retard en jours depuis une date passée. */
function daysSince(value: string): number {
  return Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 86_400_000));
}

/**
 * « À relancer » : femmes avec un rendez-vous manqué (CPN, vaccin, PF — si
 * elles partagent leur suivi) ou une alerte pas encore traitée. Celles qui
 * n'ont pas été recontactées depuis passent en premier.
 */
export function ToFollowUpPage() {
  const list = useApi((signal) => api<ToFollowUpItem[]>('/relais/a-relancer', { signal }), 'a-relancer');

  return (
    <>
      <PageHeader
        title="À relancer"
        subtitle="Rendez-vous manqués et alertes à traiter. Notez chaque appel ou visite sur sa fiche."
        actions={
          <button type="button" className="btn" onClick={list.reload} disabled={list.loading}>
            Actualiser
          </button>
        }
      />
      {list.error && <ErrorBox message={list.error} onRetry={list.reload} />}
      {list.loading && !list.data && <Loading />}
      {list.data &&
        (list.data.length === 0 ? (
          <div className="card">
            <Empty>Personne à relancer : aucun rendez-vous manqué ni alerte en attente. 👏</Empty>
          </div>
        ) : (
          <ul className="item-list card">
            {list.data.map((item) => {
              const oldest = item.retards[0];
              const contacted =
                item.dernierContact !== null &&
                (!oldest || new Date(item.dernierContact).getTime() >= new Date(oldest.date).getTime());
              return (
                <li key={item.beneficiaire.id} className="item">
                  <div className="item-main">
                    <Link to={`/beneficiaires/${item.beneficiaire.id}`} className="strong-link">
                      {item.beneficiaire.name}
                    </Link>
                    <span className="badges">
                      {item.alertesOuvertes > 0 && (
                        <Badge tone="red">
                          {item.alertesOuvertes} alerte{item.alertesOuvertes > 1 ? 's' : ''} à traiter
                        </Badge>
                      )}
                      {contacted && <Badge tone="green">Recontactée le {formatDate(item.dernierContact)}</Badge>}
                    </span>
                    {item.retards.slice(0, MAX_LINES).map((r) => (
                      <span key={`${r.type}-${r.ref}-${r.titre}`} className="small">
                        <strong>{REMINDER_LABELS[r.type]}</strong> · {r.titre} —{' '}
                        <span className="text-danger">
                          en retard de {daysSince(r.date)} jour{daysSince(r.date) > 1 ? 's' : ''}
                        </span>
                      </span>
                    ))}
                    {item.retards.length > MAX_LINES && (
                      <Link to={`/beneficiaires/${item.beneficiaire.id}`} className="small">
                        + {item.retards.length - MAX_LINES} autre{item.retards.length - MAX_LINES > 1 ? 's' : ''}{' '}
                        rendez-vous en retard
                      </Link>
                    )}
                    <span className="muted small">
                      {item.beneficiaire.secteur && `${item.beneficiaire.secteur} · `}
                      {item.dernierContact && !contacted
                        ? `Dernier contact le ${formatDate(item.dernierContact)}`
                        : !item.dernierContact
                          ? 'Jamais contactée'
                          : null}
                    </span>
                  </div>
                  {item.beneficiaire.phone && (
                    <a className="btn btn-small" href={telHref(item.beneficiaire.phone)}>
                      Appeler
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        ))}
    </>
  );
}
