import type { StoryCartridge } from '@/core/schemas/story';

export const STORIES_REPO = 'Danix29/ballentines-stories';
export const LICENSES = ['CC BY 4.0', 'CC BY-SA 4.0', 'CC0 1.0'] as const;
export type OpenLicense = (typeof LICENSES)[number];
/** GitHub rechaza direcciones de más de unos 8 KB. */
const MAX_URL = 7800;

export const withLicense = (cart: StoryCartridge, license: OpenLicense): StoryCartridge => ({ ...cart, credits: { ...cart.credits, license } });

const link = (cart: StoryCartridge, block: string): string => {
  const body = `**Historia:** ${cart.title}\n**Autor:** ${cart.credits.author}\n**Licencia:** ${cart.credits.license}\n**Escenas:** ${Object.keys(cart.nodes).length}\n\nConfirmo que la historia es mía o que tengo permiso para compartirla con esta licencia.\n\n\`\`\`json\n${block}\n\`\`\`\n`;
  return `https://github.com/${STORIES_REPO}/issues/new?${new URLSearchParams({ title: `Historia: ${cart.title}`, body })}`;
};

/** Propuesta ya rellena en GitHub: la envía la propia persona desde su cuenta. Si la historia no cabe, el hueco pide pegarla. */
export function issueUrl(cart: StoryCartridge): { url: string; embedded: boolean } {
  const full = link(cart, JSON.stringify(cart));
  return full.length <= MAX_URL ? { url: full, embedded: true } : { url: link(cart, 'Pega aquí la historia (ya está copiada) o adjunta el archivo exportado.'), embedded: false };
}
