import { buildTimeline } from '@/core/derive';
import type { Message } from '@/core/schemas/state';

interface Source { title: string; premise?: string; messages: readonly Message[] }
const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c] as string);

/** Crónica en Markdown: las escenas del Director como prosa y las acciones de los jugadores como citas. */
export function chronicleMarkdown(s: Source): string {
  const out = [`# ${s.title}`, ''];
  if (s.premise) out.push(`*${s.premise}*`, '');
  let chapter = 0;
  for (const i of buildTimeline(s.messages)) {
    if (i.chapter !== chapter) {
      chapter = i.chapter;
      out.push(`## Capítulo ${chapter}`, '');
    }
    if (i.kind === 'escena') out.push(i.text, '');
    else if (i.kind === 'decision') out.push(`> **${i.author}:** ${i.text}`, '');
    else if (i.kind === 'tirada') out.push(`*${i.text}*`, '');
  }
  return out.join('\n').trim() + '\n';
}

/** HTML imprimible (también sirve para guardar como PDF desde el diálogo de impresión). */
export function chronicleHtml(s: Source): string {
  let chapter = 0;
  const body = buildTimeline(s.messages)
    .map((i) => {
      const head = i.chapter !== chapter ? ((chapter = i.chapter), `<h2>Capítulo ${chapter}</h2>`) : '';
      if (i.kind === 'escena') return `${head}<p>${esc(i.text).replace(/\n/g, '<br>')}</p>`;
      if (i.kind === 'decision') return `${head}<blockquote><b>${esc(i.author)}:</b> ${esc(i.text)}</blockquote>`;
      if (i.kind === 'tirada') return `${head}<p class="roll">${esc(i.text)}</p>`;
      return head;
    })
    .join('\n');
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${esc(s.title)}</title><style>
body{font:18px/1.7 Georgia,serif;max-width:680px;margin:2rem auto;padding:0 1rem;color:#111}h1{font-size:2.4rem;text-align:center}h2{margin-top:2.4rem;border-bottom:1px solid #999}
blockquote{margin:1rem 0;padding-left:1rem;border-left:3px solid #999;font-style:italic}.roll{font-size:.85rem;color:#555;text-align:center}.sub{text-align:center;font-style:italic;color:#555}
@media print{body{margin:0}}</style></head><body><h1>${esc(s.title)}</h1>${s.premise ? `<p class="sub">${esc(s.premise)}</p>` : ''}${body}</body></html>`;
}
