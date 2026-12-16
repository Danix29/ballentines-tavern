import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { TRAITS, TRAIT_LABEL, type Character } from '@/core/schemas/state';
import { ARCHETYPES, Portrait, type ArchetypeId } from '@/ui/art/portraits';
import { cachedImage } from '@/features/media/portrait';

const W = 800;
const H = 1200;

const loadImg = (src: string) =>
  new Promise<HTMLImageElement>((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = () => rej(new Error('No se pudo cargar el retrato'));
    i.src = src;
  });

function wrap(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lh: number, maxLines: number): number {
  const words = text.replace(/\s+/g, ' ').split(' ');
  let line = '';
  let lines = 0;
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (ctx.measureText(t).width > maxW && line) {
      ctx.fillText(lines === maxLines - 1 ? `${line}…` : line, x, y + lines * lh);
      lines++;
      line = w;
      if (lines >= maxLines) return lines;
    } else line = t;
  }
  if (line && lines < maxLines) {
    ctx.fillText(line, x, y + lines * lh);
    lines++;
  }
  return lines;
}

/** Tarjeta coleccionable del personaje (PNG 800×1200) dibujada en cliente con Canvas, sin dependencias de imagen. Devuelve base64. */
export async function renderCharacterCard(ch: Character, accentRgb = '217 160 66'): Promise<string> {
  await document.fonts?.ready;
  const accent = `rgb(${accentRgb.replace(/ /g, ',')})`;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d') as CanvasRenderingContext2D;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W / 2, 330, 20, W / 2, 330, 420);
  glow.addColorStop(0, `rgba(${accentRgb.replace(/ /g, ',')},0.35)`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.6;
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, W - 48, H - 48);
  ctx.globalAlpha = 1;

  const cached = await cachedImage(`portrait:${ch.id}`);
  const archId = (ARCHETYPES.find((a) => `arq:${a.id}` === ch.portraitKey)?.id ?? 'errante') as ArchetypeId;
  const svg = renderToStaticMarkup(createElement(Portrait, { id: archId, tint: accentRgb }));
  const svgUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '))}`;
  const img = await loadImg(cached ?? svgUrl);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(200, 80, 400, 400, 28);
  ctx.clip();
  ctx.drawImage(img, 200, 80, 400, 400);
  ctx.restore();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(200, 80, 400, 400, 28);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#f0f0f0';
  ctx.font = '64px "Pirata One", serif';
  ctx.fillText(ch.name, W / 2, 560, W - 120);
  ctx.fillStyle = '#9a9aa2';
  ctx.font = '500 20px Inter, sans-serif';
  ctx.fillText(ch.titles.length ? ch.titles.join(' · ').toUpperCase() : 'PERSONAJE', W / 2, 600);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#d8d8dc';
  ctx.font = 'italic 26px "Cormorant Garamond", serif';
  const used = wrap(ctx, ch.concept || '—', 80, 660, W - 160, 34, 5);

  const y0 = 660 + used * 34 + 40;
  ctx.textAlign = 'center';
  TRAITS.forEach((k, i) => {
    const x = 80 + (i + 0.5) * ((W - 160) / TRAITS.length);
    ctx.strokeStyle = '#2a2a2e';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x - 56, y0, 112, 96, 14);
    ctx.stroke();
    ctx.fillStyle = '#f0f0f0';
    ctx.font = '600 38px Inter, sans-serif';
    const v = ch.traits[k] ?? 0;
    ctx.fillText(v > 0 ? `+${v}` : String(v), x, y0 + 46);
    ctx.fillStyle = '#9a9aa2';
    ctx.font = '500 14px Inter, sans-serif';
    ctx.fillText(TRAIT_LABEL[k].toUpperCase(), x, y0 + 76);
  });

  ctx.textAlign = 'left';
  let y = y0 + 150;
  for (const q of ch.quirks) {
    ctx.fillStyle = q.kind === 'virtud' ? '#5adc8c' : '#ff6a6a';
    ctx.font = '600 16px Inter, sans-serif';
    ctx.fillText(q.kind.toUpperCase(), 80, y);
    ctx.fillStyle = '#e4e4e8';
    ctx.font = '26px "Cormorant Garamond", serif';
    ctx.fillText(q.name, 190, y);
    y += 38;
  }
  if (ch.milestones.length) {
    ctx.fillStyle = '#9a9aa2';
    ctx.font = '600 16px Inter, sans-serif';
    ctx.fillText('HITOS', 80, y + 20);
    ctx.fillStyle = '#e4e4e8';
    ctx.font = 'italic 24px "Cormorant Garamond", serif';
    wrap(ctx, ch.milestones.join(' · '), 80, y + 52, W - 160, 30, 3);
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = '34px "Pirata One", serif';
  ctx.fillText("Ballentine's Tavern", W / 2, H - 56);

  return c.toDataURL('image/png').split(',')[1] as string;
}
