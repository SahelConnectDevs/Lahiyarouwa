import { useEffect, useState } from 'react';
import { Link } from 'react-router';

import { api, ApiError, errorMessage, fetchBlobUrl } from '../api/client';
import type { GuideAudio, Langue, TabGuideAdmin, TabGuidesAdmin } from '../api/types';
import { AudioRecorder } from '../components/AudioRecorder';
import { Badge, ErrorBox, Loading, PageHeader } from '../components/ui';
import { useApi } from '../hooks/useApi';
import { formatDateTime, formatSeconds } from '../utils/format';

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
  const voiced =
    langue === 'fr'
      ? guides.filter((g) => g.francaisAudio).length
      : guides.filter((g) => g.traductions[langue]?.publie && g.traductions[langue]?.audio).length;

  return (
    <>
      <PageHeader
        title="Explications des écrans"
        subtitle="Textes lus par le haut-parleur « Comment ça marche ? » en haut de chaque onglet de l’application."
      />
      <div className="notice notice-info">
        Choisissez une langue, puis, pour chaque écran, <strong>enregistrez l’explication à voix haute</strong> (micro
        de l’ordinateur, ou fichier audio ou MP4 enregistré sur un téléphone) en vous aidant de ce que montre l’écran et
        du texte français. C’est cette voix que la femme entend en touchant le haut-parleur. Le texte écrit est
        facultatif : il sert seulement si l’enregistrement ne peut pas être lu (hors connexion). Cochez « Publier » une
        fois écouté par une personne qui parle la langue : avant, l’application utilise le français. La voix de synthèse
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
              publié{published > 1 ? 's' : ''} en {libelle.toLowerCase()}, dont {voiced} avec la voix enregistrée.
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

/** Écoute de l'enregistrement déjà envoyé (brouillon compris : chargé avec le token). */
function GuideAudioPreview({ path, audio }: { path: string; audio: GuideAudio }) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => () => (url ? URL.revokeObjectURL(url) : undefined), [url]);

  if (url) {
    return (
      <audio className="voice-audio" controls autoPlay src={url}>
        Votre navigateur ne peut pas lire cet enregistrement.
      </audio>
    );
  }
  return (
    <span className="voice-player">
      <button
        type="button"
        className="btn btn-small"
        onClick={async () => {
          setError(null);
          try {
            setUrl(await fetchBlobUrl(path));
          } catch (err) {
            setError(errorMessage(err));
          }
        }}
      >
        ▶ Écouter{audio.duree ? ` (${formatSeconds(audio.duree)})` : ''}
      </button>
      {error && <span className="field-error small">{error}</span>}
    </span>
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
  const audio = isFr ? guide.francaisAudio : (saved?.audio ?? null);
  const [texte, setTexte] = useState(isFr ? guide.francais : (saved?.texte ?? ''));
  const [publie, setPublie] = useState(saved?.publie ?? false);
  const [replacing, setReplacing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const base = `/admin/guides/${guide.onglet}/${langue}`;
  const initialTexte = isFr ? guide.francais : (saved?.texte ?? '');
  const dirty = texte.trim() !== initialTexte.trim() || (!isFr && publie !== (saved?.publie ?? false));
  const hasContent = Boolean(texte.trim() || audio);
  const lower = libelle.toLowerCase();

  async function run(action: () => Promise<unknown>, message: string) {
    setSaving(true);
    setError(null);
    setDone(null);
    try {
      await action();
      setDone(message);
      onSaved();
    } catch (err) {
      setError(err instanceof ApiError && err.errors ? Object.values(err.errors).join(' ') : errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  const saveText = (body: { texte: string; publie?: boolean }, message: string) =>
    run(() => api(base, { method: 'PATCH', body }), message);

  async function uploadAudio(blob: Blob, duree: number | null) {
    // Erreur levée vers l'enregistreur, qui l'affiche sous ses boutons.
    await api(`${base}/audio`, { method: 'PUT', body: blob, query: { duree: duree ? Math.round(duree) : null } });
    setReplacing(false);
    setDone(
      isFr || saved?.publie
        ? 'Enregistrement envoyé : l’application le fait écouter maintenant.'
        : 'Enregistrement envoyé. Cochez « Publier » puis « Enregistrer » pour qu’il soit écouté dans l’application.',
    );
    onSaved();
  }

  const status = isFr ? (
    <>
      {guide.francaisModifie ? <Badge tone="blue">Texte modifié</Badge> : <Badge>Texte d’origine</Badge>}{' '}
      {audio && <Badge tone="green">Voix enregistrée</Badge>}
    </>
  ) : saved?.publie ? (
    <Badge tone="green">Publiée{saved.audio ? ' · voix enregistrée' : ' · texte seul'}</Badge>
  ) : saved ? (
    <Badge tone="orange">Brouillon{saved.audio ? ' · voix enregistrée' : ''}</Badge>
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
          <span>Texte français (ce qu’il faut dire)</span>
          <blockquote className="guide-reference">{guide.francais}</blockquote>
        </div>
      )}

      <div className="field">
        <span>
          🎙 Voix enregistrée{' '}
          {isFr ? '(facultatif : sinon la voix du téléphone lit le texte)' : `en ${lower} (recommandé)`}
        </span>
        {!isFr && (
          <small className="hint">
            Dites l’explication en {lower}, lentement et clairement, dans un endroit calme. Les téléphones lisent mal le{' '}
            {lower} : c’est cette voix que les femmes entendront.
          </small>
        )}
        {audio && !replacing ? (
          <div className="audio-recorder-row">
            <GuideAudioPreview key={`${audio.taille}-${audio.duree}`} path={`${base}/audio`} audio={audio} />
            <button type="button" className="btn btn-small" disabled={saving} onClick={() => setReplacing(true)}>
              Remplacer
            </button>
            <button
              type="button"
              className="btn btn-small btn-ghost-danger"
              disabled={saving}
              onClick={() => {
                if (window.confirm('Supprimer cet enregistrement ?')) {
                  void run(() => api(`${base}/audio`, { method: 'DELETE' }), 'Enregistrement supprimé.');
                }
              }}
            >
              Supprimer
            </button>
          </div>
        ) : (
          <>
            <AudioRecorder onSubmit={uploadAudio} disabled={saving} />
            {replacing && (
              <button type="button" className="btn btn-ghost btn-small" onClick={() => setReplacing(false)}>
                Garder l’enregistrement actuel
              </button>
            )}
          </>
        )}
      </div>

      <label className="field">
        <span>
          {isFr ? 'Texte français lu dans l’application' : `Texte en ${lower} (facultatif si la voix est enregistrée)`}
        </span>
        <textarea
          rows={6}
          maxLength={MAX_LENGTH}
          value={texte}
          lang={langue}
          placeholder={isFr ? '' : `Écrivez ici l’explication en ${lower}, si vous le souhaitez…`}
          onChange={(e) => setTexte(e.target.value)}
        />
        <small className="hint">
          {texte.length} / {MAX_LENGTH} caractères
          {saved?.updatedAt && ` · Modifié le ${formatDateTime(saved.updatedAt)}`}
        </small>
      </label>
      {!isFr && (
        <label className="check">
          <input
            type="checkbox"
            checked={publie}
            disabled={!hasContent}
            onChange={(e) => setPublie(e.target.checked)}
          />
          Publier : relu et écouté par une personne qui parle le {lower}, l’application peut l’utiliser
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
            onClick={() => saveText({ texte: '' }, 'Texte d’origine rétabli.')}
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
              if (window.confirm('Supprimer cette traduction (texte et voix) ? L’application utilisera le français.')) {
                void run(async () => {
                  if (saved.audio) await api(`${base}/audio`, { method: 'DELETE' });
                  await api(base, { method: 'PATCH', body: { texte: '' } });
                }, 'Traduction supprimée : l’application utilise le français.');
              }
            }}
          >
            Supprimer la traduction
          </button>
        )}
        <button
          type="button"
          className="btn btn-primary"
          disabled={saving || !dirty || (isFr ? !texte.trim() : !hasContent)}
          onClick={() =>
            saveText(
              isFr ? { texte } : { texte, publie },
              isFr
                ? 'Texte enregistré.'
                : publie
                  ? 'Traduction publiée : l’application l’utilise maintenant dans cette langue.'
                  : 'Brouillon enregistré (pas encore utilisé dans l’application).',
            )
          }
        >
          {saving ? 'Enregistrement…' : 'Enregistrer'}
        </button>
      </div>
    </section>
  );
}
