import { create } from 'zustand';
import { kv } from '@/services/storage/prefs';
import type { Tone } from '@/core/schemas/state';

export interface CustomWorld {
  id: string;
  name: string;
  /** Plantilla base: aporta ilustración y acento. */
  settingId: string;
  premise: string;
  conflict: string;
  factions: string[];
  tone: Tone;
  magic?: number;
  tech?: number;
  /** Clave de la portada generada en la caché local. */
  coverKey?: string;
}
const KEY = 'bt.myWorlds';
const load = (): CustomWorld[] => {
  try {
    return JSON.parse(kv.getItem(KEY) ?? '[]') as CustomWorld[];
  } catch {
    return [];
  }
};

export const useMyWorlds = create<{ worlds: CustomWorld[]; add: (w: Omit<CustomWorld, 'id'>) => void; remove: (id: string) => void; restore: (w: CustomWorld) => void }>((set, get) => ({
  worlds: load(),
  add: (w) => {
    const worlds = [{ ...w, id: crypto.randomUUID() }, ...get().worlds].slice(0, 30);
    kv.setItem(KEY, JSON.stringify(worlds));
    set({ worlds });
  },
  remove: (id) => {
    const worlds = get().worlds.filter((w) => w.id !== id);
    kv.setItem(KEY, JSON.stringify(worlds));
    set({ worlds });
  },
  restore: (w) => {
    if (get().worlds.some((x) => x.id === w.id)) return;
    const worlds = [w, ...get().worlds].slice(0, 30);
    kv.setItem(KEY, JSON.stringify(worlds));
    set({ worlds });
  },
}));
