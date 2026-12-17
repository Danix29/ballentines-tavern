/// <reference lib="webworker" />
import * as ort from 'onnxruntime-web/wasm';
import createPiperPhonemize from '@diffusionstudio/piper-wasm/build/piper_phonemize.js';
import { pcm16ToWav } from '../wav';
import { ENGINE, type Asset } from './assets';
import { VOICE_CACHE, voiceById } from './store';

/** Síntesis Piper fuera del hilo principal. Sin SharedArrayBuffer: siempre un solo hilo. */
export interface SynthRequest { id: number; voiceId: string; text: string }
export type SynthResponse = { id: number; wav: ArrayBuffer } | { id: number; error: string };

interface VoiceConfig { audio: { sample_rate: number }; espeak: { voice: string }; inference: { noise_scale: number; length_scale: number; noise_w: number } }
interface Loaded { config: VoiceConfig; session: ort.InferenceSession }

const blobUrls = new Map<string, string>();
const sessions = new Map<string, Loaded>();

async function cached(a: Asset): Promise<ArrayBuffer> {
  const hit = await (await caches.open(VOICE_CACHE)).match(a.url);
  if (!hit) throw new Error('La voz no está descargada.');
  return hit.arrayBuffer();
}

/** Todo se sirve desde URLs locales (blob:), así funciona sin red. */
async function local(a: Asset, type: string): Promise<string> {
  let url = blobUrls.get(a.url);
  if (!url) {
    url = URL.createObjectURL(new Blob([await cached(a)], { type }));
    blobUrls.set(a.url, url);
  }
  return url;
}

async function load(voiceId: string): Promise<Loaded> {
  const ready = sessions.get(voiceId);
  if (ready) return ready;
  const voice = voiceById(voiceId);
  if (!voice) throw new Error('Voz desconocida.');
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.proxy = false;
  ort.env.wasm.wasmPaths = { mjs: await local(ENGINE.ortLoader, 'text/javascript'), wasm: await local(ENGINE.ortWasm, 'application/wasm') };
  const config = JSON.parse(new TextDecoder().decode(await cached(voice.config))) as VoiceConfig;
  // Un solo modelo en memoria: el anterior se libera antes de cargar el siguiente.
  for (const prev of sessions.values()) await prev.session.release?.().catch(() => undefined);
  sessions.clear();
  const session = await ort.InferenceSession.create(new Uint8Array(await cached(voice.model)), { executionProviders: ['wasm'] });
  const loaded = { config, session };
  sessions.set(voiceId, loaded);
  return loaded;
}

async function phonemes(text: string, language: string): Promise<number[]> {
  const wasm = await local(ENGINE.phonemeWasm, 'application/wasm');
  const data = await local(ENGINE.phonemeData, 'application/octet-stream');
  const lines: string[] = [];
  const module = await createPiperPhonemize({
    print: (line: string) => lines.push(line),
    printErr: () => undefined,
    locateFile: (file: string) => (file.endsWith('.wasm') ? wasm : file.endsWith('.data') ? data : file),
  });
  module.callMain(['-l', language, '--input', JSON.stringify([{ text }]), '--espeak_data', '/espeak-ng-data']);
  const ids = (JSON.parse(lines[0] ?? '{}') as { phoneme_ids?: number[] }).phoneme_ids;
  if (!ids?.length) throw new Error('No se pudo preparar el texto para la voz.');
  return ids;
}

async function synthesize({ voiceId, text }: SynthRequest): Promise<ArrayBuffer> {
  const { config, session } = await load(voiceId);
  const ids = await phonemes(text, config.espeak.voice);
  const { noise_scale, length_scale, noise_w } = config.inference;
  const { output } = await session.run({
    input: new ort.Tensor('int64', BigInt64Array.from(ids, (n) => BigInt(n)), [1, ids.length]),
    input_lengths: new ort.Tensor('int64', BigInt64Array.from([BigInt(ids.length)]), [1]),
    scales: new ort.Tensor('float32', Float32Array.from([noise_scale, length_scale, noise_w]), [3]),
  });
  const samples = output!.data as Float32Array;
  const pcm = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i++) pcm[i] = Math.max(-1, Math.min(1, samples[i]!)) * 32767;
  return pcm16ToWav(new Uint8Array(pcm.buffer), config.audio.sample_rate).buffer;
}

const scope = self as unknown as DedicatedWorkerGlobalScope;
let queue: Promise<void> = Promise.resolve();
scope.onmessage = ({ data }: MessageEvent<SynthRequest>) => {
  queue = queue.then(async () => {
    try {
      const wav = await synthesize(data);
      scope.postMessage({ id: data.id, wav } satisfies SynthResponse, [wav]);
    } catch (e) {
      scope.postMessage({ id: data.id, error: (e as Error).message } satisfies SynthResponse);
    }
  });
};
