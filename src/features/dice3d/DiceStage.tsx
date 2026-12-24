import { useEffect, useRef } from 'react';
import { DiceBoard } from './engine';
import { onShake } from './shake';
import { haptic } from '@/services/haptics';
import { beep } from '@/services/audio';
import { useRuntime } from '@/store/runtime';
import { log } from '@/core/logger';
import { useSettings } from '@/store/settings';
import { useProfile } from '@/store/profile';
import type { DiceSetId, TrayId } from './sets';
import type { TrayItem } from './tray';

interface Props {
  onBoard: (b: DiceBoard | null) => void;
  /** Gesto de lanzamiento (toque, arrastre o agitado) con potencia 0..1. */
  onThrow: (power: number) => void;
  /** Se invoca si no se pudo crear el contexto WebGL (el padre pasa a modo 2D). */
  onError?: () => void;
  onEffect?: (k: 'crit' | 'fumble') => void;
  setId?: DiceSetId;
  trayId?: TrayId;
  /** Dados de la bandejita inferior; si se pasa, el tablero la dibuja en el mismo lienzo. */
  shelf?: TrayItem[];
  onPickShelf?: (item: TrayItem) => void;
}

/** Canvas WebGL con ciclo de vida completo: crea el tablero al montar y lo libera al desmontar. */
export function DiceStage({ onBoard, onThrow, onError, onEffect, setId: setProp, trayId: trayProp, shelf, onPickShelf }: Props) {
  const equipped = useProfile((s) => s.equippedSet);
  const equippedTray = useProfile((s) => s.tray);
  const setId = setProp ?? equipped;
  const trayId = trayProp ?? equippedTray;
  const ref = useRef<HTMLDivElement>(null);
  const boardRef = useRef<DiceBoard | null>(null);
  const throwRef = useRef(onThrow);
  throwRef.current = onThrow;
  const effectRef = useRef(onEffect);
  effectRef.current = onEffect;
  const powerSave = useSettings((s) => s.powerSave);
  const shelfRef = useRef(shelf);
  shelfRef.current = shelf;
  const shelfKey = shelf?.map((i) => `${i.die}x${i.count}`).join() ?? '';

  useEffect(() => {
    const host = ref.current;
    if (!host) return;
    // Un canvas nuevo por tablero: tras forceContextLoss() el mismo canvas no admite un contexto nuevo (StrictMode / cambio de set).
    const canvas = document.createElement('canvas');
    canvas.className = 'h-full w-full touch-none';
    host.appendChild(canvas);
    let board: DiceBoard;
    try {
      board = new DiceBoard(canvas, {
      fpsCap: useSettings.getState().powerSave ? 30 : 60,
      saver: useSettings.getState().powerSave,
      set: setId,
      tint: useSettings.getState().diceTint ?? '',
      tray: trayId,
      shelf: !!shelfRef.current,
      onHaptic: (k) => {
        void haptic(k);
        if (k !== 'bounce') beep(k);
      },
      onFps: (fps) => useRuntime.getState().set({ fps3d: fps }),
      accent: parseInt(getComputedStyle(document.documentElement).getPropertyValue('--world').trim().split(' ').map((n) => Number(n).toString(16).padStart(2, '0')).join('') || 'd9a441', 16),
      onEffect: (k) => effectRef.current?.(k),
      });
    } catch (e) {
      log.error('dice3d', 'No se pudo iniciar WebGL', (e as Error).message);
      canvas.remove();
      onError?.();
      return;
    }
    boardRef.current = board;
    onBoard(board);
    let stopShake = () => {};
    let alive = true;
    void onShake((p) => throwRef.current(p)).then((s) => (alive ? (stopShake = s) : s()));
    const lost = (e: Event) => e.preventDefault();
    canvas.addEventListener('webglcontextlost', lost);
    return () => {
      alive = false;
      stopShake();
      canvas.removeEventListener('webglcontextlost', lost);
      board.dispose();
      canvas.remove();
      boardRef.current = null;
      onBoard(null);
      useRuntime.getState().set({ fps3d: null });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setId, trayId, powerSave]);

  // Tras crear el tablero y cada vez que cambia la selección.
  useEffect(() => {
    boardRef.current?.setShelf(shelfRef.current ?? []);
  }, [shelfKey, setId, trayId, powerSave]);

  const start = useRef<{ y: number; t: number } | null>(null);
  return (
    <div
      ref={ref}
      className="h-full w-full"
      onPointerDown={(e) => (start.current = { y: e.clientY, t: performance.now() })}
      onPointerUp={(e) => {
        const s = start.current;
        start.current = null;
        if (!s) return;
        const box = e.currentTarget.getBoundingClientRect();
        const picked = boardRef.current?.pickShelf(e.clientX - box.left, e.clientY - box.top);
        if (picked !== undefined) return void (picked && onPickShelf?.(picked)); // toque en la bandejita: no lanza
        if (boardRef.current?.isFocusing()) return boardRef.current.skip();
        const speed = Math.abs(e.clientY - s.y) / Math.max(60, performance.now() - s.t);
        throwRef.current(Math.min(1, 0.35 + speed * 0.9));
      }}
    />
  );
}
