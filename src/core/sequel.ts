import type { CampaignConfig, Character, Message } from './schemas/state';

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
/** «Orvandel» → «Orvandel II» → «Orvandel III». */
export function sequelTitle(title: string): string {
  const m = / (II|III|IV|V|VI|VII|VIII|IX)$/.exec(title);
  return m ? `${title.slice(0, m.index)} ${ROMAN[ROMAN.indexOf(m[1]!) + 1]}` : `${title} II`;
}

/** Configuración de la continuación: mismo mundo y tono, memoria de lo ocurrido y sucesos a cero. */
export function sequelConfig(cfg: CampaignConfig, messages: readonly Message[]): CampaignConfig {
  const last = [...messages].filter((m) => m.kind === 'summary').sort((a, b) => b.createdAt - a.createdAt)[0]?.text;
  const before = last ? `Antes, en «${cfg.title}»: ${last.slice(0, 700)}` : `Continúa la historia de «${cfg.title}».`;
  return { ...cfg, title: sequelTitle(cfg.title), chapter: 1, demo: false, split: [], quests: (cfg.quests ?? []).filter((q) => q.status === 'abierta'), events: [], nextSession: '', premise: `${before}\n\n${cfg.premise}`.slice(0, 3000) };
}

/** Los personajes heredan cicatrices, talentos, títulos y vínculos; solo descansan. */
export const inherit = (c: Character, id: string): Character => ({ ...c, id, stress: 0, portraitKey: c.portraitKey?.startsWith('portrait:') ? undefined : c.portraitKey });
