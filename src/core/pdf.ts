/** PDF de texto mínimo (Helvetica, A4) sin dependencias. Devuelve los bytes como cadena latin1. */
import { TRAITS, TRAIT_LABEL, type Character } from './schemas/state';

const latin = (s: string) => s.replace(/[“”«»]/g, '"').replace(/[‘’]/g, "'").replace(/[–—−]/g, '-').replace(/…/g, '...').replace(/→/g, '->').replace(/[^\x20-\xff]/g, '?');
const esc = (s: string) => latin(s).replace(/[\\()]/g, '\\$&');

export function wrap(text: string, max: number): string[] {
  return text.split('\n').flatMap((p) => {
    const lines: string[] = [];
    let cur = '';
    for (const w of p.split(/\s+/)) {
      if (cur && `${cur} ${w}`.length > max) { lines.push(cur); cur = w; } else cur = cur ? `${cur} ${w}` : w;
    }
    return [...lines, cur];
  });
}

export function textPdf(title: string, body: readonly string[]): string {
  const lines = body.flatMap((l) => wrap(l, 88));
  const pages: string[][] = [];
  for (let i = 0; i < Math.max(1, lines.length); i += 46) pages.push(lines.slice(i, i + 46));
  const objects: string[] = ['<< /Type /Catalog /Pages 2 0 R >>', `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${4 + i * 2} 0 R`).join(' ')}] >>`, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'];
  pages.forEach((p, i) => {
    const stream = `BT /F1 20 Tf 50 790 Td (${esc(title)}) Tj /F1 11 Tf 0 -30 Td 15 TL ${p.map((l) => `(${esc(l)}) Tj T*`).join(' ')} ET`;
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + i * 2} 0 R >>`, `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
  });
  let out = '%PDF-1.4\n';
  const offsets = objects.map((o, i) => { const at = out.length; out += `${i + 1} 0 obj\n${o}\nendobj\n`; return at; });
  const xref = out.length;
  return `${out}xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
}

export const sheetLines = (c: Character): string[] => [
  c.concept, '', TRAITS.map((t) => `${TRAIT_LABEL[t]} ${(c.traits[t] ?? 0) >= 0 ? '+' : ''}${c.traits[t] ?? 0}`).join('   '), `Estrés ${c.stress}/10   Determinación ${c.determination}/5`,
  '', ...c.quirks.map((q) => `${q.kind === 'virtud' ? 'Virtud' : 'Defecto'}: ${q.name}. ${q.description}`),
  ...(c.bonds.length ? ['', 'Vínculos:', ...c.bonds.map((b) => `- ${b.name} (${b.role})`)] : []),
  ...(c.scars.length ? ['', `Cicatrices: ${c.scars.join('; ')}`] : []), ...(c.milestones.length ? ['', 'Hitos:', ...c.milestones.map((m) => `- ${m}`)] : []),
  ...(c.backstory ? ['', 'Trasfondo:', c.backstory] : []),
];
