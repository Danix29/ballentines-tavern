import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { disposePiper, piper, setWorkerFactory, type SynthWorker } from '@/services/tts/piperTts';
import { VOICES } from '@/services/tts/piper/assets';
import { useSettings } from '@/store/settings';
import { CHANGELOG } from '@/core/changelog';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.doUnmock('onnxruntime-web/wasm');
  vi.doUnmock('@diffusionstudio/piper-wasm/build/piper_phonemize.js');
});

describe('disposePiper', () => {
  it('termina el Worker aunque no haya peticiones pendientes', async () => {
    const worker: SynthWorker = {
      onmessage: null,
      onerror: null,
      terminate: vi.fn(),
      postMessage: (m: unknown) => queueMicrotask(() => worker.onmessage?.call(worker as Worker, { data: { id: (m as { id: number }).id, wav: new ArrayBuffer(48) } } as MessageEvent)),
    };
    setWorkerFactory(() => worker);
    const cache = { match: async () => ({}) };
    vi.stubGlobal('caches', { open: async () => cache });
    vi.stubGlobal('Audio', class {
      src = '';
      onended: (() => void) | null = null;
      play() {
        setTimeout(() => this.onended?.(), 1);
        return Promise.resolve();
      }
      pause() {}
    });
    useSettings.setState({ ttsPiperVoice: VOICES[0]!.id });
    await piper.speak({ text: 'Hola.' }, { isStale: () => false, onPlaying: () => undefined });
    piper.stop(); // sin nada pendiente, stop() conserva el Worker
    expect(worker.terminate).not.toHaveBeenCalled();
    disposePiper();
    expect(worker.terminate).toHaveBeenCalledTimes(1);
  });
});

describe('cambio de voz en el Worker', () => {
  it('libera la sesión anterior antes de crear la siguiente', async () => {
    const events: string[] = [];
    let n = 0;
    vi.doMock('onnxruntime-web/wasm', () => ({
      env: { wasm: {} },
      Tensor: class {},
      InferenceSession: {
        create: async () => {
          const id = ++n;
          events.push(`crear ${id}`);
          return { run: async () => ({ output: { data: new Float32Array(4) } }), release: async () => void events.push(`liberar ${id}`) };
        },
      },
    }));
    vi.doMock('@diffusionstudio/piper-wasm/build/piper_phonemize.js', () => ({
      default: async (o: { print(l: string): void }) => ({ callMain: () => o.print('{"phoneme_ids":[1,2]}') }),
    }));
    const config = JSON.stringify({ audio: { sample_rate: 16000 }, espeak: { voice: 'es' }, inference: { noise_scale: 1, length_scale: 1, noise_w: 1 } });
    vi.stubGlobal('caches', { open: async () => ({ match: async () => new Response(config) }) });
    const scope = { onmessage: null as ((e: unknown) => void) | null, postMessage: vi.fn() };
    vi.stubGlobal('self', scope);
    await import('@/services/tts/piper/worker');
    const send = async (id: number, voiceId: string) => {
      scope.onmessage!({ data: { id, voiceId, text: 'Hola.' } });
      await vi.waitFor(() => expect(scope.postMessage).toHaveBeenCalledTimes(id));
    };
    await send(1, VOICES[0]!.id);
    await send(2, VOICES[1]!.id);
    await send(3, VOICES[1]!.id); // misma voz: se reutiliza
    await send(4, VOICES[0]!.id);
    expect(events).toEqual(['crear 1', 'liberar 1', 'crear 2', 'liberar 2', 'crear 3']);
    expect(scope.postMessage.mock.calls.every((c) => 'wav' in c[0])).toBe(true);
  });
});

describe('versión', () => {
  it('0.9.1', () => expect(CHANGELOG.some((c) => c.version === '0.9.1')).toBe(true));
});
