/** Luz tras el personaje: acento del mundo + un tono propio y estable del personaje. */
const BY_ARCHETYPE: Record<string, string> = { errante: '224 150 60', erudito: '110 130 240', guardian: '110 190 200', sombra: '170 100 230', 'corsaria-bruma': '91 143 176', 'ronin-ceniza': '181 71 58', 'alquimista-dunas': '53 196 181', 'ilusionista-espejos': '201 154 74', 'cazarrecompensas-hierro': '184 115 61', 'ingeniera-abisal': '63 199 232', 'inquisidor-reliquias': '208 138 62', 'bardo-cronista': '201 135 63' };
const PALETTE = ['230 110 80', '90 200 140', '80 170 235', '200 110 210', '225 180 70', '120 140 250'];

const hash = (s: string): number => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);

export function characterTint(character?: { id: string; name: string; portraitKey?: string }): string {
  if (!character) return PALETTE[4]!;
  const archetype = character.portraitKey?.replace('arq:', '') ?? '';
  return BY_ARCHETYPE[archetype] ?? PALETTE[hash(`${character.id}${character.name}`) % PALETTE.length]!;
}

export function glowBackground(accent: string, character?: { id: string; name: string; portraitKey?: string }): string {
  const own = characterTint(character);
  // `closest-side`: el resplandor se apaga antes de tocar los bordes de su caja (sin cortes rectos sobre el negro).
  return `radial-gradient(closest-side at 50% 58%, rgb(${own} / 0.34), rgb(${own} / 0.12) 55%, transparent), radial-gradient(closest-side at 50% 68%, rgb(${accent} / 0.32), rgb(${accent} / 0.1) 55%, transparent)`;
}
