import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { boardFps, insertByTime, sameItems } from '@/core/perf';
import { ON_DEMAND } from '../scripts/sw-plugin';

const idle = { rolling: false, focusing: false, effect: false };

describe('consumo', () => {
  it('el tablero 3D duerme cuando no se mueve nada', () => {
    expect(boardFps(idle, 60)).toBe(0);
    for (const k of ['rolling', 'focusing', 'effect'] as const) expect(boardFps({ ...idle, [k]: true }, 30)).toBe(30);
  });
  it('inserta mensajes en orden sin reordenar la lista', () => {
    const list = [{ createdAt: 1 }, { createdAt: 3 }];
    expect(insertByTime(list, { createdAt: 4 }).map((m) => m.createdAt)).toEqual([1, 3, 4]);
    expect(insertByTime(list, { createdAt: 2 }).map((m) => m.createdAt)).toEqual([1, 2, 3]);
    expect(insertByTime([], { createdAt: 2 })).toHaveLength(1);
    expect(list).toHaveLength(2);
  });
  it('compara listas por contenido', () => {
    const a = {};
    expect(sameItems([a], [a])).toBe(true);
    expect(sameItems([a], [{}])).toBe(false);
    expect(sameItems([a], [])).toBe(false);
  });
  it('la caché sin conexión no descarga de antemano lo que casi nadie usa', () => {
    expect(ON_DEMAND.test('./assets/opendyslexic-latin-400-normal-x.woff2')).toBe(true);
    expect(ON_DEMAND.test('./assets/worker-x.js')).toBe(true);
    expect(ON_DEMAND.test('./assets/inter-latin-400-normal-x.woff2')).toBe(false);
  });
  it('el arranque no importa de forma estática ni Supabase ni el 3D', () => {
    const find = (base: string) => [base, `${base}.ts`, `${base}.tsx`, join(base, 'index.ts')].find((f) => existsSync(f) && statSync(f).isFile());
    const seen = new Set<string>();
    const heavy: string[] = [];
    const walk = (file: string) => {
      if (seen.has(file)) return;
      seen.add(file);
      for (const m of readFileSync(file, 'utf8').matchAll(/^(?:import|export)\s+(?!type\b)(?:[^'";]*?\sfrom\s+)?['"]([^'"]+)['"]/gm)) {
        const spec = m[1]!;
        if (/^(@supabase\/|three$|cannon-es$)/.test(spec)) heavy.push(`${file} -> ${spec}`);
        const local = spec.startsWith('@/') ? resolve('src', spec.slice(2)) : spec.startsWith('.') ? resolve(dirname(file), spec) : null;
        const next = local && find(local);
        if (next && /\.tsx?$/.test(next)) walk(next);
      }
    };
    walk(resolve('src/main.tsx'));
    expect(seen.size).toBeGreaterThan(20);
    expect(heavy).toEqual([]);
  });
});
