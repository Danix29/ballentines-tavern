/** Envuelve PCM de 16 bits little-endian en una cabecera RIFF/WAVE de 44 bytes. */
export function pcm16ToWav(pcm: Uint8Array, sampleRate = 24_000, channels = 1): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(44 + pcm.length);
  const view = new DataView(out.buffer);
  const tag = (at: number, text: string) => [...text].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  tag(0, 'RIFF');
  view.setUint32(4, 36 + pcm.length, true);
  tag(8, 'WAVE');
  tag(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM sin comprimir
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * channels * 2, true);
  view.setUint16(32, channels * 2, true);
  view.setUint16(34, 16, true);
  tag(36, 'data');
  view.setUint32(40, pcm.length, true);
  out.set(pcm, 44);
  return out;
}

/** Convierte el audio de Gemini (base64 + mimeType) en un Blob reproducible. */
export function toAudioBlob(base64: string, mime: string): Blob {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  if (/^audio\/(wav|x-wav|mpeg|mp3|ogg)/i.test(mime)) return new Blob([bytes], { type: mime });
  if (!/^audio\/(l16|pcm)/i.test(mime)) throw new Error(`Formato de audio no admitido: ${mime}`);
  const rate = Number(/rate=(\d+)/i.exec(mime)?.[1] ?? 24_000);
  return new Blob([pcm16ToWav(bytes, rate)], { type: 'audio/wav' });
}
