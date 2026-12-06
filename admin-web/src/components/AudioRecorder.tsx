import { useEffect, useRef, useState, type ChangeEvent } from 'react';

import { formatSeconds } from '../utils/format';

/** Types d'enregistrement acceptés par l'API, du plus compatible au moins compatible. */
const RECORDING_TYPES = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'];

/** Types de fichier acceptés par l'API (et alias que certains systèmes donnent). */
const FILE_TYPES: Record<string, string> = {
  'audio/mpeg': 'audio/mpeg',
  'audio/mp3': 'audio/mpeg',
  'audio/mp4': 'audio/mp4',
  'audio/m4a': 'audio/mp4',
  'audio/x-m4a': 'audio/mp4',
  'audio/aac': 'audio/aac',
  'audio/ogg': 'audio/ogg',
  'audio/webm': 'audio/webm',
  'audio/wav': 'audio/wav',
  'audio/x-wav': 'audio/wav',
  'audio/wave': 'audio/wav',
};

/** Plafond de l'API (5 Mo). */
const MAX_BYTES = 5 * 1024 * 1024;

interface Take {
  blob: Blob;
  url: string;
  duree: number | null;
}

/** Durée d'un fichier audio choisi sur l'ordinateur (null si illisible). */
function readDuration(url: string): Promise<number | null> {
  return new Promise((resolve) => {
    const audio = new Audio();
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => resolve(Number.isFinite(audio.duration) ? audio.duration : null);
    audio.onerror = () => resolve(null);
    audio.src = url;
  });
}

/**
 * Enregistre une voix avec le micro de l'ordinateur (ou prend un fichier
 * audio déjà enregistré, par exemple sur un téléphone), la fait réécouter,
 * puis l'envoie avec [onSubmit].
 */
export function AudioRecorder({
  onSubmit,
  disabled,
}: {
  onSubmit(blob: Blob, duree: number | null): Promise<void>;
  disabled?: boolean;
}) {
  const [take, setTake] = useState<Take | null>(null);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null);
  const timer = useRef<number | null>(null);

  // Libère le micro et l'adresse locale de l'enregistrement en quittant.
  useEffect(
    () => () => {
      if (timer.current) window.clearInterval(timer.current);
      recorder.current?.stream.getTracks().forEach((t) => t.stop());
    },
    [],
  );
  useEffect(() => () => (take ? URL.revokeObjectURL(take.url) : undefined), [take]);

  async function start() {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('Ce navigateur ne permet pas d’enregistrer. Choisissez plutôt un fichier audio.');
      return;
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setError('Micro refusé ou introuvable. Autorisez le micro pour ce site, ou choisissez un fichier audio.');
      return;
    }
    const mimeType = RECORDING_TYPES.find((t) => MediaRecorder.isTypeSupported(t));
    const rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    const chunks: Blob[] = [];
    const startedAt = Date.now();
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      if (timer.current) window.clearInterval(timer.current);
      const type = (rec.mimeType || mimeType || 'audio/webm').split(';')[0]!;
      const blob = new Blob(chunks, { type });
      setRecording(false);
      setTake({ blob, url: URL.createObjectURL(blob), duree: (Date.now() - startedAt) / 1000 });
    };
    recorder.current = rec;
    rec.start(1000);
    setTake(null);
    setElapsed(0);
    setRecording(true);
    timer.current = window.setInterval(() => setElapsed((Date.now() - startedAt) / 1000), 500);
  }

  function stop() {
    recorder.current?.stop();
  }

  async function pickFile(e: ChangeEvent<HTMLInputElement>) {
    setError(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const type =
      FILE_TYPES[file.type] ??
      (/\.mp3$/i.test(file.name) ? 'audio/mpeg' : /\.m4a$/i.test(file.name) ? 'audio/mp4' : null);
    if (!type) {
      setError('Format non pris en charge : MP3, M4A, AAC, OGG, WEBM ou WAV.');
      return;
    }
    if (file.size > MAX_BYTES) {
      setError('Fichier trop lourd (5 Mo au maximum, environ 5 minutes en MP3).');
      return;
    }
    const blob = new Blob([file], { type });
    const url = URL.createObjectURL(blob);
    setTake({ blob, url, duree: await readDuration(url) });
  }

  async function send() {
    if (!take) return;
    setSending(true);
    setError(null);
    try {
      await onSubmit(take.blob, take.duree);
      setTake(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Envoi impossible.');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="audio-recorder">
      {recording ? (
        <div className="audio-recorder-row">
          <span className="rec-dot" aria-hidden="true" /> Enregistrement… {formatSeconds(elapsed) || '0:00'}
          <button type="button" className="btn btn-primary btn-small" onClick={stop}>
            ■ Arrêter
          </button>
        </div>
      ) : take ? (
        <>
          <audio className="voice-audio" controls src={take.url}>
            Votre navigateur ne peut pas lire cet enregistrement.
          </audio>
          <div className="audio-recorder-row">
            <button type="button" className="btn btn-small" disabled={sending} onClick={() => setTake(null)}>
              Recommencer
            </button>
            <button type="button" className="btn btn-primary btn-small" disabled={sending || disabled} onClick={send}>
              {sending ? 'Envoi…' : `Envoyer cet enregistrement${take.duree ? ` (${formatSeconds(take.duree)})` : ''}`}
            </button>
          </div>
        </>
      ) : (
        <div className="audio-recorder-row">
          <button type="button" className="btn btn-small" disabled={disabled} onClick={start}>
            🎙 Enregistrer avec le micro
          </button>
          <label className={`btn btn-small${disabled ? ' disabled' : ''}`}>
            📁 Choisir un fichier audio
            <input
              type="file"
              accept="audio/*,.mp3,.m4a,.aac,.ogg,.wav,.webm"
              hidden
              disabled={disabled}
              onChange={pickFile}
            />
          </label>
        </div>
      )}
      {error && <small className="field-error">{error}</small>}
    </div>
  );
}
