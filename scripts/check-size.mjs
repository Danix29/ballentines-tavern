/** Presupuesto de arranque: falla si lo que se descarga antes de pintar supera el límite (gzip). */
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const LIMIT_KB = Number(process.env.SIZE_LIMIT_KB ?? 150);
const html = readFileSync('dist/index.html', 'utf8');
const files = [...html.matchAll(/(?:src|href)="\.\/(assets\/[^"]+\.(?:js|css))"/g)].map((m) => m[1]);
if (!files.length) throw new Error('No se han encontrado ficheros de arranque en dist/index.html');
const kb = files.reduce((sum, f) => sum + gzipSync(readFileSync(`dist/${f}`)).length, 0) / 1024;
const heavy = files.filter((f) => /vendor-(3d|supabase|zod)|verify-/.test(f));
console.log(`Arranque: ${files.length} ficheros, ${kb.toFixed(1)} kB gzip (límite ${LIMIT_KB}).`);
if (heavy.length) console.error(`No deberían cargarse de entrada: ${heavy.join(', ')}`);
if (kb > LIMIT_KB || heavy.length) process.exit(1);
