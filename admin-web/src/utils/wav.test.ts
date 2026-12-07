import { describe, expect, it } from 'vitest';

import { encodeWav } from './wav';

describe('encodeWav', () => {
  it('écrit un WAV PCM 16 bits mono lisible par les téléphones', async () => {
    const blob = encodeWav(new Float32Array([0, 1, -1, 0.5]), 16000);
    expect(blob.type).toBe('audio/wav');
    const view = new DataView(await blob.arrayBuffer());
    const text = (o: number, n: number) => String.fromCharCode(...new Uint8Array(view.buffer, o, n));
    expect(text(0, 4)).toBe('RIFF');
    expect(text(8, 4)).toBe('WAVE');
    expect(view.getUint16(20, true)).toBe(1); // PCM
    expect(view.getUint16(22, true)).toBe(1); // mono
    expect(view.getUint32(24, true)).toBe(16000);
    expect(view.getUint32(40, true)).toBe(8); // 4 échantillons × 2 octets
    expect(view.getInt16(46, true)).toBe(0x7fff);
    expect(view.getInt16(48, true)).toBe(-0x8000);
  });
});
