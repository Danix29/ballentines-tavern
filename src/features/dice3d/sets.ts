export type DiceSetId = 'obsidiana' | 'ambar' | 'hueso' | 'escarcha' | 'espectro' | 'bronce' | 'obsidiana-carmesi' | 'hielo-abisal' | 'jade-imperial' | 'laton-relojero' | 'nebulosa-astral' | 'hueso-dorado';
export type TrayId = 'terciopelo' | 'madera' | 'piedra' | 'neon' | 'mesa-cartografo' | 'altar-obsidiana' | 'cubierta-galeon' | 'tatami-laca' | 'consola-neon';

export interface DiceSet { id: DiceSetId; name: string; body: number; number: string; metalness: number; roughness: number; tens: number; art?: string }
export const DICE_SETS: DiceSet[] = [
  { id: 'obsidiana', name: 'Obsidiana AMOLED', body: 0x0b0b0e, number: '#e8e8f0', metalness: 0.6, roughness: 0.25, tens: 0x1a1a2a, art: './art/dice/obsidiana.webp' },
  { id: 'ambar', name: 'Ámbar Ballentine', body: 0xb86e12, number: '#fff4d6', metalness: 0.2, roughness: 0.35, tens: 0x7a4608, art: './art/dice/ambar.webp' },
  { id: 'hueso', name: 'Hueso Antiguo', body: 0xe6dcc2, number: '#2a1c0c', metalness: 0.0, roughness: 0.7, tens: 0xc9bd9c, art: './art/dice/hueso.webp' },
  { id: 'escarcha', name: 'Escarcha', body: 0x6fb7d8, number: '#ffffff', metalness: 0.1, roughness: 0.08, tens: 0x4a8fb0, art: './art/dice/escarcha.webp' },
  { id: 'espectro', name: 'Espectro', body: 0x3b1f6b, number: '#d9c6ff', metalness: 0.4, roughness: 0.3, tens: 0x2a0a3a, art: './art/dice/espectro.webp' },
  { id: 'bronce', name: 'Bronce Rúnico', body: 0x8a5a2b, number: '#1a0e05', metalness: 0.9, roughness: 0.32, tens: 0x6a4420, art: './art/dice/bronce.webp' },
  { id: 'obsidiana-carmesi', name: 'Obsidiana carmesí', body: 0x0a0709, number: '#fff0ea', metalness: 0.3, roughness: 0.25, tens: 0x2a0c0c, art: './art/dice/obsidiana-carmesi.webp' },
  { id: 'hielo-abisal', name: 'Hielo abisal', body: 0x0b1a2b, number: '#effaff', metalness: 0.05, roughness: 0.1, tens: 0x12385e, art: './art/dice/hielo-abisal.webp' },
  { id: 'jade-imperial', name: 'Jade imperial', body: 0x0f3a2a, number: '#f4cf6a', metalness: 0.1, roughness: 0.2, tens: 0x0a2a1e, art: './art/dice/jade-imperial.webp' },
  { id: 'laton-relojero', name: 'Latón relojero', body: 0x8c6c2c, number: '#fff0c2', metalness: 0.93, roughness: 0.35, tens: 0x6a5020, art: './art/dice/laton-relojero.webp' },
  { id: 'nebulosa-astral', name: 'Nebulosa astral', body: 0x130a24, number: '#f6ecff', metalness: 0.25, roughness: 0.2, tens: 0x2a1450, art: './art/dice/nebulosa-astral.webp' },
  { id: 'hueso-dorado', name: 'Hueso dorado', body: 0xd9ccab, number: '#2a1708', metalness: 0, roughness: 0.7, tens: 0xb8a97e, art: './art/dice/hueso-dorado.webp' },
];
export interface TraySet { id: TrayId; name: string; floor: number; wall: number; art?: string }
export const TRAYS: TraySet[] = [
  { id: 'terciopelo', name: 'Terciopelo negro', floor: 0x050507, wall: 0x111118, art: './art/tables/terciopelo.webp' },
  { id: 'madera', name: 'Madera de taberna', floor: 0x3a2412, wall: 0x24160a, art: './art/tables/madera.webp' },
  { id: 'piedra', name: 'Piedra rúnica', floor: 0x2b2d33, wall: 0x1a1b20, art: './art/tables/piedra.webp' },
  { id: 'neon', name: 'Rejilla fría', floor: 0x02060c, wall: 0x00343a, art: './art/tables/neon.webp' },
  { id: 'mesa-cartografo', name: 'Mesa de cartógrafo', floor: 0x8f7647, wall: 0x3b2415, art: './art/tables/mesa-cartografo.webp' },
  { id: 'altar-obsidiana', name: 'Altar de obsidiana', floor: 0x09090d, wall: 0x1b1b22, art: './art/tables/altar-obsidiana.webp' },
  { id: 'cubierta-galeon', name: 'Cubierta de galeón', floor: 0x5a3c22, wall: 0x2a190c, art: './art/tables/cubierta-galeon.webp' },
  { id: 'tatami-laca', name: 'Tatami de laca', floor: 0x0b0807, wall: 0x0e0b0b, art: './art/tables/tatami-laca.webp' },
  { id: 'consola-neon', name: 'Consola neón', floor: 0x0c1219, wall: 0x18202a, art: './art/tables/consola-neon.webp' },
];
