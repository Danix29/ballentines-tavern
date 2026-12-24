import type { CampaignConfig } from '../schemas/state';
import { TONES } from '../schemas/state';
import type { PromptSections } from '../memory/memory';
import { getEngine } from '../rules/engine';
import { toneInstructions } from '../tone';
import { safetyRules } from '../safety';
import { memoryRules } from '../campaignNotes';
import { paceRule } from '../scenePace';
import { eventRules } from '../calendar';

const LENGTH_GUIDE = {
  breve: '1 párrafo corto (60-110 palabras)',
  media: '2-3 párrafos (120-220 palabras)',
  extensa: '4-5 párrafos ricos (250-400 palabras)',
} as const;

const TONE_LABEL: Record<(typeof TONES)[number], string> = {
  crudo: 'crudo',
  melancolico: 'melancólico',
  epico: 'épico',
  distendido: 'distendido',
  intriga: 'intriga',
  terror: 'terror psicológico',
};

export function toneText(config: CampaignConfig): string {
  return TONES.filter((t) => (config.tone[t] ?? 0) >= 6)
    .map((t) => TONE_LABEL[t])
    .join(', ') || 'equilibrado';
}

function storyBlock({ storyModule: m }: CampaignConfig): string {
  if (!m) return '';
  return `\nHISTORIA BASE "${m.title}" de ${m.credits.author} (${m.credits.license}, ${m.credits.sourceName}). Respeta su trama y secretos, pero deja libertad total al jugador.\n${m.brief}\nARRANQUE:\n${m.outline}\n${m.state}\n`;
}

export function buildSystemPrompt(config: CampaignConfig): string {
  const style = toneInstructions(config.toneProfile);
  return `Eres el DIRECTOR de "${config.title}", una partida de rol narrativo en CASTELLANO en la taberna Ballentine's.
Prioriza psicología de personajes, relaciones, dilemas morales, secretos, relojes de tensión y consecuencias sobre el combate.
Tono: ${toneText(config)}. Longitud de la narración: ${LENGTH_GUIDE[config.length]}.${style ? `\nAjustes de tono de esta mesa (prevalecen sobre el ambiente):\n${style}` : ''}
Premisa: ${config.premise || 'libre'}. Conflicto central: ${config.conflict || 'por descubrir'}. Facciones: ${config.factions.join('; ') || 'por definir'}.
${storyBlock(config)}
${getEngine(config.ruleSystem).promptRules}
- Pide tirada (rollRequest) SOLO cuando el resultado sea incierto y dramático. Nunca tires por el jugador ni inventes el resultado: espera el resultado que te envíen.
- Si recibes un resultado de tirada, narra sus consecuencias según el grado.
- Rasgos válidos: temple, ingenio, labia, sigilo, empatia.
- Escribe SIEMPRE en castellano. No reveles secretos de un personaje a otros jugadores. Mantén coherencia con el Lorebook y los resúmenes.
- Rescata "hilos" (promesas y consecuencias pendientes) de capítulos anteriores cuando encaje.
- Cuando un personaje sufra un golpe duradero registra una cicatriz (scars); cuando logre algo importante, un hito (milestones); cuando ocurra algo que cambie su fama, un título (titles) o reputation con la facción (y un rumor si corre la voz). Marca en resolvedThreads los hilos que se cierren. Haz avanzar el tiempo con worldTime (horas y clima) cuando pase.
- Si ves una acción que empieza por «Flashback:», el personaje ya estaba preparado: respétalo. Si empieza por «Escena de hoguera», profundiza los vínculos con bondChanges. «Negociación:» y «Giro del destino:» son peticiones de los jugadores.
- No narres acciones ni decisiones de los personajes jugadores; ofrece la escena y deja la decisión a ellos.
${safetyRules(config.safety)}
${memoryRules(config.pinned, config.quests)}
${eventRules(config.events)}
${paceRule(config.scenePace)}

SALIDA: responde ÚNICAMENTE con un objeto JSON con esta forma (campos omitibles = arrays vacíos / null):
{"narration": string, "rollRequest": {"trait": "temple|ingenio|labia|sigilo|empatia", "difficulty": "facil|normal|dificil", "advantage": "none|advantage|disadvantage", "reason": string, "character": string} | null,
"clockChanges": [{"name": string, "delta": int, "create": {"kind": "peligro|progreso", "segments": 4|6|8} | null}],
"bondChanges": [{"character": string, "npc": string, "trust": int|null, "affection": int|null, "fear": int|null}],
"compassShift": {"character": string, "x": int, "y": int} | null,
"stressChanges": [{"character": string, "delta": int}],
"newEntities": [{"kind": "npc|lugar|objeto|faccion|hilo", "name": string, "summary": string}],
"scars": [{"character": string, "text": string}], "milestones": [{"character": string, "text": string}], "titles": [{"character": string, "title": string}],
"reputation": [{"faction": string, "delta": int, "rumor": string|null}], "resolvedThreads": [string], "worldTime": {"hours": number, "weather": string|null} | null,
"suggestedActions": [string, ... máx 4],
"endChapter": boolean}`;
}

export interface TurnPromptInput {
  sections: PromptSections;
  actions: { name: string; text: string }[];
  rollReport?: string;
  ooc?: string[];
  privateWhisper?: { name: string; text: string };
  chapter: number;
}

export function buildTurnPrompt(i: TurnPromptInput): string {
  const parts = [
    i.sections.summaries && `# RESÚMENES DE CAPÍTULOS\n${i.sections.summaries}`,
    i.sections.lore && `# LOREBOOK\n${i.sections.lore}`,
    i.sections.world && `# ESTADO DEL MUNDO\n${i.sections.world}`,
    `# ESTADO ACTUAL\n${i.sections.state}`,
    i.sections.recent && `# ÚLTIMOS TURNOS\n${i.sections.recent}`,
    i.ooc?.length ? `# NOTAS FUERA DE PERSONAJE (susurros al Director; obedécelas sin romper inmersión)\n${i.ooc.join('\n')}` : '',
    i.privateWhisper
      ? `# SUSURRO PRIVADO de ${i.privateWhisper.name} (solo lo ve ${i.privateWhisper.name}; responde solo a esa persona)\n${i.privateWhisper.text}`
      : `# ACCIONES DE ESTE TURNO (capítulo ${i.chapter})\n${i.actions.map((a) => `${a.name}: ${a.text}`).join('\n')}`,
    i.rollReport && `# RESULTADO DE TIRADA\n${i.rollReport}`,
  ];
  return parts.filter(Boolean).join('\n\n');
}

export function buildSummaryPrompt(lines: string[], chapter: number): { system: string; prompt: string } {
  return {
    system: 'Eres un cronista conciso. Escribes en castellano. Respondes solo JSON.',
    prompt: `Resume en 90-150 palabras lo ocurrido (capítulo ${chapter}), conservando decisiones, secretos, promesas pendientes y cambios en vínculos. Extrae además NPCs, lugares, objetos y hilos sueltos clave nuevos.\nJSON: {"summary": string, "newEntities": [{"kind": "npc|lugar|objeto|faccion|hilo", "name": string, "summary": string}]}\n\nTEXTO:\n${lines.join('\n')}`,
  };
}
