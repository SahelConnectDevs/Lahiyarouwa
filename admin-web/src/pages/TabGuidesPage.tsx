import { useState } from 'react';
import { Link } from 'react-router';

import { api, ApiError, errorMessage } from '../api/client';
import type { Langue, TabGuideAdmin, TabGuidesAdmin } from '../api/types';
import { Badge, ErrorBox, Loading, PageHeader } from '../components/ui';
import { useApi } from '../hooks/useApi';
import { formatDateTime } from '../utils/format';

const MAX_LENGTH = 3000;

/**
 * Explications lues par le haut-parleur « Comment ça marche ? » de chaque
 * écran de l'app : traduction en hausa et en zarma, écran par écran, avec ce
 * que montre l'écran et le texte français de référence. Une traduction n'est
 * lue dans l'app qu'une fois publiée ; sinon c'est le français.
 */
export function TabGuidesPage() {
  const data = useApi((signal) => api<TabGuidesAdmin>('/admin/guides', { signal }), 'guides');
  const [langue, setLangue] = useState<Langue>('ha');

  const langues = data.data?.langues ?? [];
  const libelle = langue === 'fr' ? 'Français' : (langues.find((l) => l.langue === langue)?.libelle ?? langue);
  const guides = data.data?.guides ?? [];
  const published = langue === 'fr' ? guides.length : guides.filter((g) => g.traductions[langue]?.publie).length;

  return (
    <>
      <PageHeader
        title="Explications des écrans"
        subtitle="Textes lus par le haut-parleur « Comment ça marche ? » en haut de chaque onglet de l’application."
      />
      <div className="notice notice-info">
        Choisissez une langue, puis traduisez chaque écran en vous aidant de la description de ce qu’il montre et du texte
        français. Écrivez comme on parle : la femme écoute le texte, elle ne le lit pas. Cochez « Publier » une fois la
        traduction relue par une personne qui parle la langue : avant, l’application lit le français. La voix utilisée
        se règle dans <Link to="/assistant">Assistant santé › Langues et voix</Link>.
      </div>

      {data.error && <ErrorBox message={data.error} onRetry={data.reload} />}
      {!data.data && !data.error && <Loading />}
      {data.data && (
        <>
          <div className="tabs" role="tablist">
            {[...langues, { langue: 'fr' as Langue, libelle: 'Français (texte de référence)' }].map((l) => (
              <button
                key={l.langue}
                type="button"
                role="tab"
                aria-selected={l.langue === langue}
                className={`tab${l.langue === langue ? ' active' : ''}`}
                onClick={() => setLangue(l.langue)}
              >
                {l.libelle}
              </button>
            ))}
          </div>
          {langue !== 'fr' && (
            <p className="muted small">
              {published} écran{published > 1 ? 's' : ''} sur {guides.length} traduit{published > 1 ? 's' : ''} et
              publié{published > 1 ? 's' : ''} en {libelle.toLowerCase()}.
            </p>
          )}
          {guides.map((guide) => (
            <GuideCard
              // Remonté au changement de langue : formulaire rechargé.
              key={`${guide.onglet}-${langue}`}
              guide={guide}
              langue={langue}
              libelle={libelle}
              onSaved={data.reload}
            />
          ))}
        </>
      )}
    </>
  );
}

function GuideCard({
  guide,
  langue,
  libelle,
  onSaved,
}: {
  guide: TabGuideAdmin;
  langue: Langue;
  libelle: string;
  onSaved(): void;
}) {
  const isFr = langue === 'fr';
  const saved = isFr ? null : guide.traductions[langue];
  const [texte, setTexte] = useState(isFr ? guide.francais : (saved?.texte ?? ''));
  const [publie, setPublie] = useState(saved?.publie ?? false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const initialTexte = isFr ? guide.francais : (saved?.texte ?? '');
  const dirty = texte.trim() !== initialTexte.trim() || (!isFr && publie !== (saved?.publie ?? false));

  async function save(body: { texte: string; publie?: boolean }, message: string) {
    setSaving(true);
    setError(null);
    setDone(null);
    try {
      await api(`/admin/guides/${guide.onglet}/${langue}`, { method: 'PATCH', body });
      setDone(message);
      onSaved();
    } catch (err) {
      setError(err instanceof ApiError && err.errors ? Object.values(err.errors).join(' ') : errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  const status = isFr ? (
    guide.francaisModifie ? (
      <Badge tone="blue">Modifié par l’équipe</Badge>
    ) : (
      <Badge>Texte d’origine</Badge>
    )
  ) : saved?.publie ? (
    <Badge tone="green">Publiée</Badge>
  ) : saved ? (
    <Badge tone="orange">Brouillon</Badge>
  ) : (
    <Badge tone="red">À traduire</Badge>
  );

  return (
    <section className="card">
      <div className="card-head">
        <h2 className="section-title">
          {guide.titre} {status}
        </h2>
      </div>
      <p className="small">
        <strong>Ce que montre l’écran : </strong>
        <span className="muted">{guide.indications}</span>
      </p>
      {!isFr && (
        <div className="field">
          <span>Texte français (référence)</span>
          <blockquote className="guide-reference">
            {guide.francais}
          </blockquote>
        </div>
      )}
      <label className="field">
        <span>{isFr ? 'Texte français lu dans l’application' : `Traduction en ${libelle.toLowerCase()}`}</span>
        <textarea
          rows={7}
          maxLength={MAX_LENGTH}
          value={texte}
          lang={langue}
          placeholder={isFr ? '' : `Écrivez ici l’explication en ${libelle.toLowerCase()}…`}
          onChange={(e) => setTexte(e.target.value)}
        />
        <small className="hint">
          {texte.length} / {MAX_LENGTH} caractères
          {saved?.updatedAt && ` · Enregistré le ${formatDateTime(saved.updatedAt)}`}
        </small>
      </label>
      {!isFr && (
        <label className="check">
          <input type="checkbox" checked={publie} onChange={(e) => setPublie(e.target.checked)} />
          Publier : la traduction a été relue, l’application peut la lire
        </label>
      )}
      {error && <ErrorBox message={error} />}
      {done && (
        <div className="notice notice-success" role="status">
          {done}
        </div>
      )}
      <div className="form-actions">
        {isFr && guide.francaisModifie && (
          <button
            type="button"
            className="btn"
            disabled={saving}
            onClick={() => save({ texte: '' }, 'Texte d’origine rétabli.')}
          >
            Revenir au texte d’origine
          </button>
        )}
        {!isFr && saved && (
          <button
            type="button"
            className="btn btn-ghost-danger"
            disabled={saving}
            onClick={() => {
              if (window.confirm('Supprimer cette traduction ? L’application lira le français.')) {
                void save({ texte: '' }, 'Traduction supprimée : l’application lit le français.');
              }
            }}
          >
            Supprimer la traduction
          </button>
        )}
        <button
          type="button"
          className="btn btn-primary"
          disabled={saving || !dirty || !texte.trim()}
          onClick={() =>
            save(
              isFr ? { texte } : { texte, publie },
              isFr
                ? 'Texte enregistré.'
                : publie
                  ? 'Traduction publiée : l’application la lit maintenant dans cette langue.'
                  : 'Brouillon enregistré (pas encore lu dans l’application).',
            )
          }
        >
          {saving ? 'Enregistrement…' : 'Enregistrer'}
        </button>
      </div>
    </section>
  );
}
