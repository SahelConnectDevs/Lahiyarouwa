/**
 * Conversion d'un enregistrement en WAV (PCM 16 bits, mono, 16 kHz), lisible
 * par tous les téléphones. Le micro de Chrome produit de l'Opus (en WebM ou
 * en MP4) que le lecteur d'Android ne sait pas toujours lire : la femme
 * entendait alors le texte français au lieu de la voix enregistrée.
 * Aucune bibliothèque : décodage et rééchantillonnage par le navigateur.
 */

export const WAV_SAMPLE_RATE = 16_000;

/** Octets par seconde du WAV produit (16 kHz × 2 octets). */
export const WAV_BYTES_PER_SECOND = WAV_SAMPLE_RATE * 2;

/** Formats que les téléphones lisent sans conversion (fichiers choisis sur l'ordinateur). */
export const PHONE_SAFE_TYPES = ['audio/mpeg', 'audio/aac', 'audio/wav'];

/** En-tête RIFF/WAVE + échantillons 16 bits little-endian. */
export function encodeWav(samples: Float32Array, sampleRate = WAV_SAMPLE_RATE): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const text = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i));
  };
  text(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  text(8, 'WAVE');
  text(12, 'fmt ');
  view.setUint32(16, 16, true); // taille du bloc fmt
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // octets par seconde
  view.setUint16(32, 2, true); // octets par échantillon
  view.setUint16(34, 16, true); // bits par échantillon
  text(36, 'data');
  view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]!));
    view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

/** Décode n'importe quel audio lisible par le navigateur et le convertit en WAV mono 16 kHz. */
export async function toWav(blob: Blob): Promise<{ blob: Blob; duree: number }> {
  const data = await blob.arrayBuffer();
  const context = new AudioContext();
  let decoded: AudioBuffer;
  try {
    decoded = await context.decodeAudioData(data);
  } finally {
    void context.close();
  }
  const length = Math.max(1, Math.ceil(decoded.duration * WAV_SAMPLE_RATE));
  // Le rendu hors ligne mélange les canaux en mono et rééchantillonne.
  const offline = new OfflineAudioContext(1, length, WAV_SAMPLE_RATE);
  const source = offline.createBufferSource();
  source.buffer = decoded;
  source.connect(offline.destination);
  source.start();
  const rendered = await offline.startRendering();
  return { blob: encodeWav(rendered.getChannelData(0)), duree: decoded.duration };
}
