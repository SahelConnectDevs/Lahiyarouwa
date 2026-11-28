import { useState, type FormEvent } from 'react';

import { api, ApiError, errorMessage } from '../api/client';
import type { Agent } from '../api/types';
import { Empty, ErrorBox, Loading, PageHeader } from '../components/ui';
import { ZoneSelect } from '../components/ZoneSelect';
import { useApi } from '../hooks/useApi';
import { formatDateTime } from '../utils/format';

interface SentMessage {
  titre: string;
  corps: string;
  date: string;
  destinataires: number;
  lus: number;
}

const TITLE_MAX = 120;
const BODY_MAX = 500;

/**
 * Messages de l'équipe : envoyés comme notification sur le téléphone des
 * bénéficiaires (toutes, celles d'une zone ou celles d'un agent).
 */
export function MessagesPage() {
  const history = useApi((signal) => api<SentMessage[]>('/admin/messages', { signal }), 'messages');
  const agents = useApi((signal) => api<Agent[]>('/admin/relais', { signal }), 'agents');
  const [titre, setTitre] = useState('');
  const [corps, setCorps] = useState('');
  const [zone, setZone] = useState('');
  const [relais, setRelais] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const target = relais ? 'les bénéficiaires de cet agent' : zone ? 'les bénéficiaires de cette zone' : 'toutes les bénéficiaires';
    if (!window.confirm(`Envoyer ce message à ${target} ?`)) return;
    setSending(true);
    setErrors({});
    setError(null);
    setSent(null);
    try {
      const result = await api<{ destinataires: number }>('/admin/messages', {
        method: 'POST',
        body: { titre: titre.trim(), corps: corps.trim(), ...(zone && { zone }), ...(relais && { relais }) },
      });
      setSent(`Message envoyé à ${result.destinataires} bénéficiaire${result.destinataires > 1 ? 's' : ''}.`);
      setTitre('');
      setCorps('');
      history.reload();
    } catch (err) {
      if (err instanceof ApiError && err.errors) setErrors(err.errors);
      setError(errorMessage(err));
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Messages"
        subtitle="Informez les femmes sur leur téléphone : campagne de vaccination, journée de consultation, changement d’horaire…"
      />
      <form className="card" onSubmit={onSubmit} noValidate>
        {error && <ErrorBox message={error} />}
        {sent && (
          <div className="notice notice-success" role="status">
            {sent}
          </div>
        )}
        <div className="form-grid">
          <label className="field field-wide">
            <span>Titre *</span>
            <input
              value={titre}
              maxLength={TITLE_MAX}
              placeholder="Campagne de vaccination samedi"
              onChange={(e) => setTitre(e.target.value)}
            />
            {errors.titre && <small className="field-error">{errors.titre}</small>}
          </label>
          <label className="field field-wide">
            <span>Message *</span>
            <textarea
              rows={3}
              value={corps}
              maxLength={BODY_MAX}
              placeholder="Rendez-vous au CSI de Lazaret samedi à 8 h avec le carnet de santé."
              onChange={(e) => setCorps(e.target.value)}
            />
            <small className="hint">
              {corps.length}/{BODY_MAX} caractères. Pas d’information personnelle ni médicale : le message est le même
              pour toutes.
            </small>
            {errors.corps && <small className="field-error">{errors.corps}</small>}
          </label>
          <label className="field">
            <span>Zone</span>
            <ZoneSelect endpoint="/admin/zones" value={zone} onChange={setZone} emptyLabel="Toutes les zones" />
          </label>
          <label className="field">
            <span>Agent</span>
            <select value={relais} onChange={(e) => setRelais(e.target.value)}>
              <option value="">Tous les agents</option>
              {(agents.data ?? []).map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={sending || !titre.trim() || !corps.trim()}>
            {sending ? 'Envoi…' : 'Envoyer'}
          </button>
        </div>
      </form>

      <section className="card">
        <h2 className="section-title">Derniers messages (90 jours)</h2>
        {history.error && <ErrorBox message={history.error} onRetry={history.reload} />}
        {history.loading && !history.data && <Loading />}
        {history.data &&
          (history.data.length === 0 ? (
            <Empty>Aucun message envoyé.</Empty>
          ) : (
            <ul className="item-list">
              {history.data.map((m) => (
                <li key={`${m.date}-${m.titre}`} className="item">
                  <div className="item-main">
                    <strong>{m.titre}</strong>
                    <span>{m.corps}</span>
                    <span className="muted small">
                      {formatDateTime(m.date)} · {m.destinataires} destinataire{m.destinataires > 1 ? 's' : ''} · lu par{' '}
                      {m.lus}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          ))}
      </section>
    </>
  );
}
