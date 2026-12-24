/** Reparto de voces: quién dice cada frase, deducido del propio relato. Módulo puro. */
export interface CastSegment { text: string; /** Nombre completo del personaje, o null si lee el narrador. */ speaker: string | null }
export interface VoiceCue { gemini: string; /** Multiplicador del tono en las voces del dispositivo. */ pitch: number }

/** Cada tramo puede ser una petición a la voz IA: a partir de aquí sigue el narrador. */
const MAX_SEGMENTS = 12;
const SKIP = new Set(['el', 'la', 'los', 'las', 'un', 'una', 'de', 'del', 'don', 'doña', 'señor', 'señora', 'capitán', 'capitana', 'maestro', 'maestra', 'rey', 'reina', 'padre', 'madre']);
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

interface Named { name: string; re: RegExp }
function matchers(cast: readonly string[]): Named[] {
  return [...new Set(cast)].flatMap((name) => {
    const short = name.split(/\s+/).find((w) => w.length > 2 && !SKIP.has(w.toLowerCase()));
    return short ? [{ name, re: new RegExp(`(?:^|[^\\p{L}\\p{N}])${escape(short)}(?![\\p{L}\\p{N}])`, 'u') }] : [];
  });
}

/** Nombre más cercano al principio (o al final) de un fragmento de narración. */
function nearest(text: string, names: Named[], from: 'start' | 'end'): string | null {
  let best: { name: string; d: number } | null = null;
  for (const n of names) {
    const hits = [...text.matchAll(new RegExp(n.re.source, 'gu'))];
    const hit = from === 'start' ? hits[0] : hits.at(-1);
    if (!hit) continue;
    const d = from === 'start' ? hit.index : text.length - hit.index;
    if (!best || d < best.d) best = { name: n.name, d };
  }
  return best?.name ?? null;
}

/** Divide un párrafo en tramos de narración y de diálogo (comillas o raya con incisos). */
function pieces(par: string): { text: string; dialogue: boolean }[] {
  if (/^\s*—/.test(par)) {
    const parts = par.split(/(?=—)/);
    let speaking = false;
    return parts.map((text) => {
      if (text.startsWith('—')) speaking = !speaking;
      return { text, dialogue: speaking && /[\p{L}\p{N}]/u.test(text) };
    });
  }
  return par.split(/(«[^»]*»|"[^"]*"|“[^”]*”)/).filter(Boolean).map((text) => ({ text, dialogue: /^[«"“]/.test(text) && text.length > 1 }));
}

/** Unir `text` de todos los tramos reproduce el original exacto. Sin un nombre conocido cerca, lee el narrador. */
export function castSegments(text: string, cast: readonly string[]): CastSegment[] {
  const names = matchers(cast);
  const out: CastSegment[] = [];
  for (const par of text.split(/(\n+)/)) {
    if (!par) continue;
    const ps = pieces(par);
    let last: string | null = null;
    ps.forEach((p, i) => {
      let speaker: string | null = null;
      if (p.dialogue) {
        const next = ps[i + 1];
        const prev = ps[i - 1];
        // Solo la frase que sigue al diálogo («dijo Marta.»), no lo que venga después.
        const after = next && !next.dialogue ? (/^[^.!?\n]*/.exec(next.text)?.[0] ?? '') : '';
        const before = prev && !prev.dialogue && !par.trimStart().startsWith('—') ? (/[^.!?\n]*$/.exec(prev.text)?.[0] ?? '') : '';
        speaker = nearest(after, names, 'start') ?? nearest(before, names, 'end') ?? (par.trimStart().startsWith('—') ? last : null);
        last = speaker;
      }
      const tail = out.at(-1);
      if (tail && (tail.speaker === speaker || !/[\p{L}\p{N}]/u.test(p.text) || (out.length >= MAX_SEGMENTS && tail.speaker === null))) tail.text += p.text;
      else out.push({ text: p.text, speaker: out.length >= MAX_SEGMENTS - 1 ? null : speaker });
    });
  }
  return out;
}

const HIGH: VoiceCue[] = [{ gemini: 'Aoede', pitch: 1.12 }, { gemini: 'Kore', pitch: 1.25 }];
const LOW: VoiceCue[] = [{ gemini: 'Fenrir', pitch: 0.8 }, { gemini: 'Orus', pitch: 0.9 }, { gemini: 'Charon', pitch: 0.72 }];

/** Voz estable de un personaje: siempre la misma para el mismo nombre y nunca la del narrador. */
export function voiceCue(name: string, narrator: string): VoiceCue {
  const first = name.split(/\s+/).find((w) => !SKIP.has(w.toLowerCase())) ?? name;
  const pool = (/a$/i.test(first) || /^(la|doña|señora) /i.test(name) ? HIGH : LOW).filter((v) => v.gemini !== narrator);
  let h = 0;
  for (const c of name) h = (h * 31 + c.codePointAt(0)!) >>> 0;
  return pool[h % pool.length]!;
}
