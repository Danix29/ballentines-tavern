import type { Character, WorldEntity } from './schemas/state';

export type DowntimeKind = 'descanso' | 'proyecto' | 'investigar' | 'vinculo';
export const DOWNTIME: { id: DowntimeKind; label: string; hint: string }[] = [
  { id: 'descanso', label: 'Descansar', hint: 'Recuperas 2 puntos de estrés' },
  { id: 'proyecto', label: 'Proyecto personal', hint: 'Entrenar, escribir, reparar… se anota como hito' },
  { id: 'investigar', label: 'Seguir una pista', hint: 'Abre un hilo suelto para la próxima historia' },
  { id: 'vinculo', label: 'Cuidar un vínculo', hint: '+1 confianza y +1 afecto con un contacto' },
];

export interface DowntimeResult { character: Character; log: string; thread?: Pick<WorldEntity, 'kind' | 'name' | 'summary' | 'active'> }

export function applyDowntime(ch: Character, kind: DowntimeKind, opts: { text?: string; bond?: string } = {}): DowntimeResult {
  const clamp = (n: number) => Math.max(0, Math.min(10, n));
  const text = opts.text?.trim() ?? '';
  switch (kind) {
    case 'descanso':
      return { character: { ...ch, stress: clamp(ch.stress - 2) }, log: `${ch.name} descansa y recupera el aliento (estrés ${ch.stress} → ${clamp(ch.stress - 2)}).` };
    case 'proyecto':
      if (!text) throw new Error('Describe el proyecto.');
      return { character: { ...ch, milestones: [...ch.milestones, `Proyecto: ${text}`] }, log: `${ch.name} dedica el tiempo libre a un proyecto: ${text}.` };
    case 'investigar':
      if (!text) throw new Error('Describe la pista que sigues.');
      return { character: ch, log: `${ch.name} sigue una pista: ${text}.`, thread: { kind: 'hilo', name: text.slice(0, 60), summary: `Pista abierta por ${ch.name} durante el tiempo libre.`, active: true } };
    case 'vinculo': {
      const bond = ch.bonds.find((b) => b.name === opts.bond);
      if (!bond) throw new Error('Elige un contacto.');
      const bonds = ch.bonds.map((b) => (b === bond ? { ...b, trust: clamp(b.trust + 1), affection: clamp(b.affection + 1) } : b));
      return { character: { ...ch, bonds }, log: `${ch.name} pasa tiempo con ${bond.name}: la relación se fortalece.` };
    }
  }
}
