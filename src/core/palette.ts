/** Color de acento de una imagen (RGBA): el tono más presente entre los vivos, con luz suficiente para leerse sobre negro. O(píxeles). */
export function accentFromPixels(px: ArrayLike<number>): string | null {
  const bins = Array.from({ length: 24 }, () => ({ w: 0, r: 0, g: 0, b: 0 }));
  for (let i = 0; i + 3 < px.length; i += 4) {
    const [r, g, b, a] = [px[i]!, px[i + 1]!, px[i + 2]!, px[i + 3]!];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const d = max - min;
    if (a < 128 || max < 40 || d < 24) continue; // transparente, casi negro o gris
    const h = (max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4) * 4;
    const w = (d / max) * (max / 255);
    const bin = bins[Math.floor(h) % 24]!;
    bin.w += w; bin.r += r * w; bin.g += g * w; bin.b += b * w;
  }
  const best = bins.reduce((a, b) => (b.w > a.w ? b : a));
  if (!best.w) return null;
  const rgb = [best.r, best.g, best.b].map((v) => v / best.w);
  const lift = Math.max(1, 190 / Math.max(...rgb));
  return `#${rgb.map((v) => Math.min(255, Math.round(v * lift)).toString(16).padStart(2, '0')).join('')}`;
}
