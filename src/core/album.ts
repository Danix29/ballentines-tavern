import type { Message } from './schemas/state';

const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const picture = (src: string | undefined, alt: string): string => (src && /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(src) ? `<img src="${src}" alt="${esc(alt)}">` : '');

export interface AlbumInput {
  title: string;
  characters: { name: string; concept: string; portrait?: string }[];
  messages: readonly Message[];
  /** Ilustraciones por id de mensaje (data URL). */
  images: Readonly<Record<string, string>>;
}

/** Álbum de la campaña en un solo HTML sin dependencias ni scripts: se abre y se imprime en cualquier sitio. Los susurros no salen. */
export function buildAlbum({ title, characters, messages, images }: AlbumInput): string {
  const pages = messages.filter((m) => m.visibility === 'public' && m.channel === 'ic' && (m.kind === 'msg' || m.kind === 'roll') && m.role !== 'system' || (m.kind === 'roll' && m.visibility === 'public'));
  let chapter = 0;
  const body = pages.map((m) => {
    const head = m.chapter !== chapter ? `<h2>Capítulo ${(chapter = m.chapter)}</h2>` : '';
    const img = picture(images[m.id] ?? m.meta?.image, 'Ilustración de la escena');
    if (m.kind === 'roll') return `${head}<p class="roll">${esc(m.text)}</p>`;
    return `${head}<article class="${m.role === 'narrator' ? 'scene' : 'line'}">${img}${m.role === 'narrator' ? '' : `<b>${esc(m.authorName)}</b> `}${esc(m.text).replace(/\n+/g, '<br>')}</article>`;
  }).join('\n');
  const cast = characters.map((c) => `<figure>${picture(c.portrait, `Retrato de ${c.name}`)}<figcaption><b>${esc(c.name)}</b><br>${esc(c.concept)}</figcaption></figure>`).join('');
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>
body{margin:0 auto;max-width:46rem;padding:3rem 1.25rem;font:1.15rem/1.65 Georgia,serif;background:#f6efdf;color:#2b1d10}h1{font-size:2.6rem;text-align:center;line-height:1.1}h2{margin:3rem 0 1rem;border-bottom:1px solid #b79a66}
.cast{display:flex;flex-wrap:wrap;gap:1rem;justify-content:center}figure{margin:0;width:9rem;text-align:center;font-size:.9rem}img{max-width:100%;border-radius:.5rem;display:block;margin:0 auto .6rem}
.scene{margin:1.4rem 0;break-inside:avoid}.line{margin:.8rem 0 .8rem 1.5rem;font-style:italic}.roll{font-size:.85rem;color:#7a5a2c;text-align:center}@media print{body{background:#fff;padding:0}}
</style></head><body><h1>${esc(title)}</h1><div class="cast">${cast}</div>
${body}
</body></html>`;
}
