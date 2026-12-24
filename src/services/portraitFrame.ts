import { loadJson, saveJson } from '@/services/storage/prefs';

export interface Framing { zoom: number; x: number; y: number; frame: 'ninguno' | 'fino' | 'dorado' | 'sello' }
export const NO_FRAMING: Framing = { zoom: 1, x: 50, y: 0, frame: 'ninguno' };
export const framingOf = (id: string): Framing => loadJson(`bt.frame.${id}`, NO_FRAMING);
export const saveFraming = (id: string, f: Framing): void => saveJson(`bt.frame.${id}`, f);
export const FRAME_CLASS: Record<Framing['frame'], string> = { ninguno: '', fino: 'ring-1 ring-fg/60', dorado: 'ring-2 ring-[#d9a441]', sello: 'ring-4 ring-world/50 !rounded-full' };
export const framingStyle = (f: Framing) => ({ objectPosition: `${f.x}% ${f.y}%`, transform: `scale(${f.zoom})`, transformOrigin: `${f.x}% ${f.y}%` });
