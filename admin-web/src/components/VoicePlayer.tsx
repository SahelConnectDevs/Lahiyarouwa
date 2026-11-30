import { useState } from 'react';

import { api, errorMessage } from '../api/client';

/** Durée « 0:12 » d'un message vocal. */
function formatDuration(seconds: number | null | undefined): string {
  if (!seconds) return '';
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/**
 * Écoute d'un message vocal. Le lien du fichier est demandé au moment de
 * l'écoute (lien signé valable 5 minutes, même origine) : la balise <audio>
 * ne peut pas envoyer le jeton de connexion. Chaque écoute est journalisée.
 */
export function VoicePlayer({ id, duree, onListened }: { id: string; duree?: number | null; onListened?(): void }) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function listen() {
    setLoading(true);
    setError(null);
    try {
      const link = await api<{ url: string }>(`/vocaux/${id}/lien`);
      setUrl(link.url);
      onListened?.();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  if (url) {
    return (
      <audio className="voice-audio" controls autoPlay src={url} onError={() => {
        setUrl(null);
        setError('Lecture impossible.');
      }}>
        Votre navigateur ne peut pas lire ce message.
      </audio>
    );
  }
  return (
    <span className="voice-player">
      <button type="button" className="btn btn-small" onClick={listen} disabled={loading}>
        {loading ? '…' : `🎤 Écouter${duree ? ` (${formatDuration(duree)})` : ''}`}
      </button>
      {error && <span className="field-error small">{error}</span>}
    </span>
  );
}
