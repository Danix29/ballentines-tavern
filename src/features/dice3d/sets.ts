export type DiceSetId = 'obsidiana' | 'ambar' | 'hueso' | 'escarcha' | 'espectro' | 'bronce';
export type TrayId = 'terciopelo' | 'madera' | 'piedra' | 'neon';

export interface DiceSet { id: DiceSetId; name: string; body: number; number: string; metalness: number; roughness: number; tens: number; art?: string }
export const DICE_SETS: DiceSet[] = [
  { id: 'obsidiana', name: 'Obsidiana AMOLED', body: 0x0b0b0e, number: '#e8e8f0', metalness: 0.6, roughness: 0.25, tens: 0x1a1a2a, art: './art/dice/obsidiana.webp' },
  { id: 'ambar', name: 'Ámbar Ballentine', body: 0xb86e12, number: '#fff4d6', metalness: 0.2, roughness: 0.35, tens: 0x7a4608, art: './art/dice/ambar.webp' },
  { id: 'hueso', name: 'Hueso Antiguo', body: 0xe6dcc2, number: '#2a1c0c', metalness: 0.0, roughness: 0.7, tens: 0xc9bd9c, art: './art/dice/hueso.webp' },
  { id: 'escarcha', name: 'Escarcha', body: 0x6fb7d8, number: '#ffffff', metalness: 0.1, roughness: 0.08, tens: 0x4a8fb0, art: './art/dice/escarcha.webp' },
  { id: 'espectro', name: 'Espectro', body: 0x3b1f6b, number: '#d9c6ff', metalness: 0.4, roughness: 0.3, tens: 0x2a0a3a },
  { id: 'bronce', name: 'Bronce Rúnico', body: 0x8a5a2b, number: '#1a0e05', metalness: 0.9, roughness: 0.32, tens: 0x6a4420 },
];
export interface TraySet { id: TrayId; name: string; floor: number; wall: number; art?: string }
export const TRAYS: TraySet[] = [
  { id: 'terciopelo', name: 'Terciopelo negro', floor: 0x050507, wall: 0x111118 },
  { id: 'madera', name: 'Madera de taberna', floor: 0x3a2412, wall: 0x24160a },
  { id: 'piedra', name: 'Piedra rúnica', floor: 0x2b2d33, wall: 0x1a1b20 },
  { id: 'neon', name: 'Rejilla fría', floor: 0x02060c, wall: 0x00343a },
];
