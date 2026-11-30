import { api } from '../api/client';
import type { VoiceMessage } from '../api/types';
import { Badge, Empty, ErrorBox, Loading, PageHeader } from '../components/ui';
import { VoicePlayer } from '../components/VoicePlayer';
import { useApi } from '../hooks/useApi';
import { formatDateTime } from '../utils/format';

const LANGUES: Record<string, string> = { fr: 'français', ha: 'hausa', dje: 'zarma' };

/**
 * Messages vocaux des femmes. Agent : ceux de ses bénéficiaires (signalements
 * et assistant). Équipe : ceux envoyés depuis l'assistant par des femmes sans
 * agent — les vocaux joints aux alertes s'écoutent depuis « Alertes ».
 */
export function VoiceMessagesPage({ scope }: { scope: 'relais' | 'admin' }) {
  const list = useApi(
    (signal) => api<VoiceMessage[]>(scope === 'relais' ? '/relais/vocaux' : '/admin/vocaux', { signal }),
    `vocaux-${scope}`,
  );

  return (
    <>
      <PageHeader
        title="Messages vocaux"
        subtitle={
          scope === 'relais'
            ? 'Les messages enregistrés par vos bénéficiaires, dans leur langue. Écoutez-les puis rappelez-les.'
            : 'Messages envoyés depuis l’assistant par des femmes qui n’ont pas encore d’agent. Ceux des alertes sont dans « Alertes ».'
        }
      />
      {list.error && <ErrorBox message={list.error} onRetry={list.reload} />}
      {list.loading && !list.data && <Loading />}
      {list.data &&
        (list.data.length === 0 ? (
          <Empty>Aucun message vocal pour l’instant.</Empty>
        ) : (
          <ul className="item-list">
            {list.data.map((v) => (
              <li key={v.id} className="item">
                <div className="item-main">
                  <strong>{v.user?.name ?? 'Compte supprimé'}</strong>
                  <span className="badges">
                    {v.contexte === 'alerte' ? (
                      <Badge tone="red">Alerte{v.alerte ? ` : ${v.alerte.signe}` : ''}</Badge>
                    ) : (
                      <Badge tone="blue">Depuis l’assistant</Badge>
                    )}
                    {v.ecouteLe ? <Badge tone="green">Écouté</Badge> : <Badge tone="orange">Nouveau</Badge>}
                    {v.langue && v.langue !== 'fr' && <Badge>{LANGUES[v.langue] ?? v.langue}</Badge>}
                  </span>
                  <span className="muted small">
                    {formatDateTime(v.date)}
                    {v.user?.secteur && ` · ${v.user.secteur}`}
                  </span>
                  <VoicePlayer id={v.id} duree={v.duree} onListened={list.reload} />
                </div>
                {v.user?.phone && (
                  <a className="btn btn-primary btn-small" href={`tel:${v.user.phone}`}>
                    Appeler
                  </a>
                )}
              </li>
            ))}
          </ul>
        ))}
    </>
  );
}
