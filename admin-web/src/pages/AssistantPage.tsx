import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';

import { api, errorMessage } from '../api/client';
import type { AssistantReglage, Langue, Paginated } from '../api/types';
import { Badge, Empty, ErrorBox, Loading, PageHeader, Pagination, StatCard } from '../components/ui';
import { useApi } from '../hooks/useApi';
import { formatDateTime } from '../utils/format';
import { LanguageSettings } from './AssistantLanguages';

interface AssistantStats {
  jours: number;
  total: number;
  repondues: number;
  sansReponse: number;
  urgences: number;
  utiles: number;
  pasUtiles: number;
  tauxReponse: number | null;
}

interface AskedQuestion {
  id: string;
  date: string;
  question: string;
  statut: 'repondu' | 'inconnu';
  urgence: boolean;
  score: number | null;
  methode: 'semantique' | 'lexicale' | null;
  utile: boolean | null;
  faq: { question: string } | null;
}

interface TestAnswer {
  statut: 'repondu' | 'inconnu';
  urgence: boolean;
  messageUrgence: string | null;
  reponse: { question: string; reponse: string } | null;
  message: string | null;
  suggestions: { id: string; question: string }[];
}

const TABS = [
  { key: 'inconnu', label: 'Sans réponse', query: { statut: 'inconnu' } },
  { key: 'peu-utiles', label: 'Jugées peu utiles', query: { utile: 'false' } },
  { key: 'toutes', label: 'Toutes', query: {} },
] as const;

/**
 * Assistant santé : ce que demandent les femmes (anonymement), pour
 * compléter les questions-réponses validées, et un essai en direct.
 */
export function AssistantPage() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.find((t) => t.key === params.get('vue')) ?? TABS[0];
  const page = Number(params.get('page') ?? '1') || 1;
  const stats = useApi((signal) => api<AssistantStats>('/admin/assistant/stats', { signal }), 'assistant-stats');
  const list = useApi(
    (signal) =>
      api<Paginated<AskedQuestion>>('/admin/assistant/questions', { query: { ...tab.query, page }, signal }),
    `${tab.key}-${page}`,
  );
  const reglages = useApi(
    (signal) => api<AssistantReglage[]>('/admin/assistant/reglages', { signal }),
    'assistant-reglages',
  );
  const s = stats.data;

  return (
    <>
      <PageHeader
        title="Assistant santé"
        subtitle="Les questions posées dans l’application, sans le nom des femmes. Celles sans réponse vous indiquent quoi ajouter."
        actions={
          <Link to="/contenus/assistant-faq" className="btn btn-primary">
            Questions-réponses validées
          </Link>
        }
      />
      {stats.error && <ErrorBox message={stats.error} onRetry={stats.reload} />}
      {s && (
        <div className="stat-grid">
          <StatCard label="Questions (30 jours)" value={s.total} tone="pink" />
          <StatCard
            label="Avec une réponse"
            value={s.tauxReponse === null ? '—' : `${String(s.tauxReponse).replace('.', ',')} %`}
            hint={`${s.sansReponse} sans réponse`}
            tone="green"
          />
          <StatCard label="Signes de danger détectés" value={s.urgences} hint="orientées vers le centre de santé" tone="orange" />
          <StatCard label="Avis" value={`${s.utiles} 👍 · ${s.pasUtiles} 👎`} tone="blue" />
        </div>
      )}

      <TryIt languages={reglages.data?.filter((r) => r.actif) ?? []} />

      <LanguageSettings
        reglages={reglages.data}
        error={reglages.error}
        onRetry={reglages.reload}
        onSaved={reglages.reload}
      />

      <section className="card">
        <div className="tabs" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={t.key === tab.key}
              className={`tab${t.key === tab.key ? ' active' : ''}`}
              onClick={() => setParams(t.key === 'inconnu' ? {} : { vue: t.key })}
            >
              {t.label}
            </button>
          ))}
        </div>
        {list.error && <ErrorBox message={list.error} onRetry={list.reload} />}
        {list.loading && !list.data && <Loading />}
        {list.data &&
          (list.data.items.length === 0 ? (
            <Empty>Rien pour l’instant.</Empty>
          ) : (
            <>
              <ul className="item-list">
                {list.data.items.map((q) => (
                  <li key={q.id} className="item">
                    <div className="item-main">
                      <strong>« {q.question} »</strong>
                      <span className="badges">
                        {q.statut === 'repondu' ? (
                          <Badge tone="green">Répondue</Badge>
                        ) : (
                          <Badge tone="orange">Sans réponse</Badge>
                        )}
                        {q.urgence && <Badge tone="red">Signe de danger</Badge>}
                        {q.utile === true && <Badge tone="green">Utile</Badge>}
                        {q.utile === false && <Badge tone="red">Pas utile</Badge>}
                      </span>
                      {q.faq && <span className="small">Réponse donnée : {q.faq.question}</span>}
                      <span className="muted small">
                        {formatDateTime(q.date)}
                        {q.score !== null && ` · score ${q.score.toFixed(3)}`}
                        {q.methode && ` · ${q.methode === 'semantique' ? 'par le sens' : 'par mots-clés'}`}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
              <Pagination
                page={list.data.page}
                totalPages={list.data.totalPages}
                total={list.data.total}
                onChange={(p) => setParams({ ...(tab.key !== 'inconnu' && { vue: tab.key }), page: String(p) })}
              />
            </>
          ))}
      </section>
    </>
  );
}

/** Essai en direct : pose une question comme le ferait une utilisatrice. */
function TryIt({ languages }: { languages: AssistantReglage[] }) {
  const [question, setQuestion] = useState('');
  const [langue, setLangue] = useState<Langue>('fr');
  const [answer, setAnswer] = useState<TestAnswer | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setAsking(true);
    setError(null);
    try {
      setAnswer(await api<TestAnswer>('/assistant/question', { method: 'POST', body: { question: question.trim(), langue } }));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setAsking(false);
    }
  }

  return (
    <form className="card" onSubmit={onSubmit}>
      <h2 className="section-title">Essayer l’assistant</h2>
      <div className="try-row">
        {languages.length > 1 && (
          <select aria-label="Langue" value={langue} onChange={(e) => setLangue(e.target.value as Langue)}>
            {languages.map((l) => (
              <option key={l.langue} value={l.langue}>
                {l.libelle}
              </option>
            ))}
          </select>
        )}
        <input
          value={question}
          maxLength={500}
          placeholder="Ex : mon bébé a 6 mois, que lui donner à manger ?"
          onChange={(e) => setQuestion(e.target.value)}
        />
        <button type="submit" className="btn btn-primary" disabled={asking || question.trim().length < 3}>
          {asking ? '…' : 'Demander'}
        </button>
      </div>
      {error && <ErrorBox message={error} />}
      {answer && (
        <div className="stack try-answer">
          {answer.urgence && <div className="notice notice-error">{answer.messageUrgence}</div>}
          {answer.reponse ? (
            <div>
              <p className="muted small">Réponse trouvée : « {answer.reponse.question} »</p>
              <p>{answer.reponse.reponse}</p>
            </div>
          ) : (
            <p className="muted">{answer.message}</p>
          )}
          {answer.suggestions.length > 0 && (
            <p className="small">Suggestions : {answer.suggestions.map((s) => `« ${s.question} »`).join(' · ')}</p>
          )}
        </div>
      )}
      <p className="muted small">Les essais sont comptés dans les statistiques comme des questions anonymes.</p>
    </form>
  );
}
