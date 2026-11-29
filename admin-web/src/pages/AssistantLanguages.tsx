import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';

import { api, ApiError, errorMessage } from '../api/client';
import type { AssistantReglage, Langue } from '../api/types';
import { ErrorBox, Loading } from '../components/ui';

interface ReglageForm {
  actif: boolean;
  nom: string;
  intro: string;
  messageInconnu: string;
  messageUrgence: string;
  motsDanger: string;
  voix: string;
  vitesse: number;
}

const toForm = (r: AssistantReglage): ReglageForm => ({
  actif: r.actif,
  nom: r.nom,
  intro: r.intro,
  messageInconnu: r.messageInconnu,
  messageUrgence: r.messageUrgence,
  motsDanger: r.motsDanger.join('\n'),
  voix: r.voix ?? '',
  vitesse: r.vitesse,
});

/** Aide au choix de la voix, selon ce que les téléphones proposent aujourd'hui. */
const VOICE_HINTS: Record<Langue, string> = {
  fr: 'fr-FR (France) est présente sur presque tous les téléphones.',
  ha: 'ha-NG : peu de téléphones ont une voix hausa. Sans voix, le bouton « Écouter » prévient l’utilisatrice.',
  dje: 'Aucune voix zarma connue sur les téléphones pour l’instant : laissez vide, ou indiquez la voix d’une langue proche si l’équipe la juge compréhensible.',
};

/**
 * Langues et voix de l'assistant : textes traduits, mots qui signalent un
 * danger dans chaque langue, voix de lecture à haute voix et activation.
 */
export function LanguageSettings({
  reglages,
  error,
  onRetry,
  onSaved,
}: {
  reglages: AssistantReglage[] | null;
  error: string | null;
  onRetry(): void;
  onSaved(): void;
}) {
  const [langue, setLangue] = useState<Langue>('fr');
  const current = reglages?.find((r) => r.langue === langue);

  return (
    <section className="card">
      <h2 className="section-title">Langues et voix</h2>
      <p className="muted small">
        Traduisez ici les textes de l’assistant et choisissez la voix qui lit les réponses à haute voix sur le
        téléphone. Les questions-réponses se traduisent une par une dans{' '}
        <Link to="/contenus/assistant-faq">Questions-réponses validées</Link> (parties « Traduction »).
      </p>
      {error && <ErrorBox message={error} onRetry={onRetry} />}
      {!reglages && !error && <Loading />}
      {reglages && (
        <div className="tabs" role="tablist">
          {reglages.map((r) => (
            <button
              key={r.langue}
              type="button"
              role="tab"
              aria-selected={r.langue === langue}
              className={`tab${r.langue === langue ? ' active' : ''}`}
              onClick={() => setLangue(r.langue)}
            >
              {r.libelle}
              {!r.actif && ' (inactive)'}
            </button>
          ))}
        </div>
      )}
      {current && <ReglageEditor key={current.langue} reglage={current} onSaved={onSaved} />}
    </section>
  );
}

/** Formulaire d'une langue (remonté à chaque changement d'onglet). */
function ReglageEditor({ reglage: current, onSaved }: { reglage: AssistantReglage; onSaved(): void }) {
  const langue = current.langue;
  const [form, setForm] = useState<ReglageForm>(() => toForm(current));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof ReglageForm>(key: K, value: ReglageForm[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setStatus(null);
    setErrors({});
    try {
      await api(`/admin/assistant/reglages/${langue}`, {
        method: 'PATCH',
        body: {
          ...(langue !== 'fr' && { actif: form.actif }),
          nom: form.nom.trim() || null,
          intro: form.intro.trim() || null,
          messageInconnu: form.messageInconnu.trim() || null,
          messageUrgence: form.messageUrgence.trim() || null,
          motsDanger: form.motsDanger
            .split('\n')
            .map((m) => m.trim())
            .filter(Boolean),
          voix: form.voix.trim() || null,
          vitesse: form.vitesse,
        },
      });
      setStatus({
        ok: true,
        message: 'Réglages enregistrés. L’application les utilise à la prochaine ouverture de l’assistant.',
      });
      onSaved();
    } catch (err) {
      if (err instanceof ApiError && err.errors) setErrors(err.errors);
      setStatus({ ok: false, message: errorMessage(err) });
    } finally {
      setSaving(false);
    }
  }

  /** Aperçu avec la voix du navigateur (elle peut différer de celle du téléphone). */
  function preview() {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(form.messageUrgence || form.intro);
    if (form.voix) utterance.lang = form.voix;
    // À réglage égal, le moteur du téléphone parle environ deux fois moins vite que celui du navigateur.
    utterance.rate = Math.min(2, Math.max(0.1, form.vitesse * 2));
    window.speechSynthesis.speak(utterance);
  }

  const fieldError = (key: keyof ReglageForm) =>
    errors[key] ? <small className="field-error">{errors[key]}</small> : null;

  return (
    <form onSubmit={onSubmit}>
      <p className="small">
        <strong>
          {current.questionsTraduites} / {current.questionsTotal}
        </strong>{' '}
        questions-réponses publiées disponibles en {current.libelle.toLowerCase()}.
      </p>
      <div className="form-grid">
        <label className="check field-wide">
          <input
            type="checkbox"
            checked={form.actif}
            disabled={langue === 'fr'}
            onChange={(e) => set('actif', e.target.checked)}
          />
          {langue === 'fr'
            ? 'Le français est toujours proposé.'
            : `Proposer le ${current.libelle.toLowerCase()} dans l’application`}
        </label>
        <div className="field">
          <label htmlFor="r-nom">Nom de l’assistant</label>
          <input id="r-nom" maxLength={60} value={form.nom} onChange={(e) => set('nom', e.target.value)} />
          {fieldError('nom')}
        </div>
        <div className="field">
          <label htmlFor="r-voix">Voix de lecture (code)</label>
          <input
            id="r-voix"
            maxLength={20}
            placeholder="ex. fr-FR"
            value={form.voix}
            onChange={(e) => set('voix', e.target.value)}
          />
          <small className="hint">{VOICE_HINTS[langue]}</small>
          {fieldError('voix')}
        </div>
        <div className="field">
          <label htmlFor="r-vitesse">Vitesse de lecture : {form.vitesse.toFixed(1).replace('.', ',')}</label>
          <input
            id="r-vitesse"
            type="range"
            min={0.2}
            max={1}
            step={0.1}
            value={form.vitesse}
            onChange={(e) => set('vitesse', Number(e.target.value))}
          />
          <small className="hint">Plus lent à gauche. 0,5 convient à la plupart des voix.</small>
          {fieldError('vitesse')}
        </div>
        <div className="field">
          <span>Aperçu</span>
          <button type="button" className="btn" onClick={preview}>
            Écouter le message d’urgence
          </button>
          <small className="hint">Avec la voix de cet ordinateur, qui peut différer du téléphone.</small>
        </div>
        <div className="field field-wide">
          <label htmlFor="r-intro">Message d’accueil</label>
          <textarea
            id="r-intro"
            rows={3}
            maxLength={600}
            value={form.intro}
            onChange={(e) => set('intro', e.target.value)}
          />
          {fieldError('intro')}
        </div>
        <div className="field field-wide">
          <label htmlFor="r-inconnu">Quand l’assistant n’a pas de réponse</label>
          <textarea
            id="r-inconnu"
            rows={3}
            maxLength={600}
            value={form.messageInconnu}
            onChange={(e) => set('messageInconnu', e.target.value)}
          />
          {fieldError('messageInconnu')}
        </div>
        <div className="field field-wide">
          <label htmlFor="r-urgence">Message en cas de signe de danger</label>
          <textarea
            id="r-urgence"
            rows={3}
            maxLength={600}
            value={form.messageUrgence}
            onChange={(e) => set('messageUrgence', e.target.value)}
          />
          {fieldError('messageUrgence')}
        </div>
        <div className="field field-wide">
          <label htmlFor="r-danger">Mots qui signalent un danger dans cette langue</label>
          <textarea
            id="r-danger"
            rows={4}
            value={form.motsDanger}
            placeholder="Un mot ou une expression par ligne"
            onChange={(e) => set('motsDanger', e.target.value)}
          />
          <small className="hint">
            Si une question en contient un, l’assistant affiche le message d’urgence et le bouton d’alerte. Les signes
            de danger en français sont toujours reconnus, quelle que soit la langue.
          </small>
          {fieldError('motsDanger')}
        </div>
      </div>
      {status && <div className={`notice ${status.ok ? 'notice-success' : 'notice-error'}`}>{status.message}</div>}
      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Enregistrement…' : 'Enregistrer'}
        </button>
      </div>
    </form>
  );
}
