// Busca emoticonos y símbolos pictográficos en src/ (la UI usa solo iconos SVG propios). Uso: node scripts/scan-glyphs.mjs
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

export const GLYPH = /[\p{Extended_Pictographic}\u2600-\u27BF\u25A0-\u25FF\u2B00-\u2BFF\uFE0F\uFF0B]/u;

export function scan(dir = 'src') {
  const hits = [];
  const walk = (d) => {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(tsx?|css|html)$/.test(f)) {
        readFileSync(p, 'utf8').split('\n').forEach((line, i) => {
          const m = GLYPH.exec(line);
          if (m) hits.push(`${p}:${i + 1} ${m[0]} ${line.trim().slice(0, 80)}`);
        });
      }
    }
  };
  walk(dir);
  return hits;
}
if (process.argv[1]?.endsWith('scan-glyphs.mjs')) {
  const hits = scan();
  console.log(hits.length ? hits.join('\n') : 'Sin emoticonos ni símbolos pictográficos en src/');
  process.exit(hits.length ? 1 : 0);
}
