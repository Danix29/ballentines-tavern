import { create } from 'zustand';
import { KeyRing } from '@/core/gemini/keys';
import { kv } from '@/services/storage/prefs';

export const keyRing = new KeyRing(kv);

/** Métricas de ejecución para el panel de diagnóstico y el monitor de tokens. */
interface Runtime {
  keyCount: number;
  lastLatencyMs: number | null;
  lastModel: string;
  tokensIn: number;
  tokensOut: number;
  calls: number;
  lockState: string;
  fps3d: number | null;
  otaVersion: string;
  refreshKeys: () => void;
  metric: (m: { model: string; latencyMs: number; tokensIn: number; tokensOut: number }) => void;
  set: (p: Partial<Runtime>) => void;
}
export const useRuntime = create<Runtime>((set) => ({
  keyCount: keyRing.list().length,
  lastLatencyMs: null,
  lastModel: '',
  tokensIn: 0,
  tokensOut: 0,
  calls: 0,
  lockState: 'libre',
  fps3d: null,
  otaVersion: __APP_VERSION__,
  refreshKeys: () => set({ keyCount: keyRing.list().length }),
  metric: (m) => set((s) => ({ lastLatencyMs: m.latencyMs, lastModel: m.model, tokensIn: s.tokensIn + m.tokensIn, tokensOut: s.tokensOut + m.tokensOut, calls: s.calls + 1 })),
  set: (p) => set(p),
}));
