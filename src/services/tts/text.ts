const WEB_CHUNK = 220;
const NATIVE_TARGET = 2400;
const NATIVE_HARD_LIMIT = 3500;

/** Divide por frase (. ! ? ;) y, si una frase aún supera el límite, por espacios. */
export function chunkText(text: string, max = WEB_CHUNK): string[] {
  const out: string[] = [];
  for (const sentence of text.match(/[^.!?;]+[.!?;]*\s*/g) ?? [text]) {
    let rest = sentence.trim();
    while (rest.length > max) {
      const cut = rest.lastIndexOf(' ', max);
      const at = cut > 0 ? cut : max;
      out.push(rest.slice(0, at).trim());
      rest = rest.slice(at).trim();
    }
    if (rest) out.push(rest);
  }
  return out;
}

/** Piper: frases agrupadas en bloques de unos 180-260 caracteres para empezar a sonar cuanto antes. */
export function piperChunks(text: string, max = 240): string[] {
  const out: string[] = [];
  let buffer = '';
  for (const piece of chunkText(text.replace(/[«»"]/g, '').replace(/\s+/g, ' ').trim(), max)) {
    if (buffer && buffer.length + piece.length + 1 > max) {
      out.push(buffer);
      buffer = '';
    }
    buffer = buffer ? `${buffer} ${piece}` : piece;
  }
  if (buffer) out.push(buffer);
  return out;
}

/** Web Speech: narrador y diálogos (otro tono) en tramos cortos para evitar cortes del navegador. */
export function splitSpeech(text: string): { text: string; dialogue: boolean }[] {
  return text
    .split(/(«[^»]*»|"[^"]*"|—[^—\n]*)/g)
    .filter((p) => p.trim())
    .flatMap((p) => {
      const dialogue = /^(«|"|—)/.test(p);
      return chunkText(p.replace(/[«»"—]/g, '').trim()).map((t) => ({ text: t, dialogue }));
    });
}

/** Motor nativo: párrafos enteros y agrupados (sin microcortes entre frases); solo se parte un párrafo desmesurado. */
export function nativeChunks(text: string): string[] {
  const out: string[] = [];
  let buffer = '';
  const flush = () => {
    if (buffer) out.push(buffer);
    buffer = '';
  };
  for (const paragraph of text.split(/\n+/).map((p) => p.replace(/[«»"]/g, '').trim()).filter(Boolean)) {
    if (paragraph.length >= NATIVE_HARD_LIMIT) {
      flush();
      let part = '';
      for (const piece of chunkText(paragraph, NATIVE_TARGET)) {
        if (part && part.length + piece.length + 1 > NATIVE_TARGET) {
          out.push(part);
          part = '';
        }
        part = part ? `${part} ${piece}` : piece;
      }
      if (part) out.push(part);
    } else if (buffer && buffer.length + paragraph.length + 1 > NATIVE_TARGET) {
      flush();
      buffer = paragraph;
    } else buffer = buffer ? `${buffer}\n${paragraph}` : paragraph;
  }
  flush();
  return out;
}
