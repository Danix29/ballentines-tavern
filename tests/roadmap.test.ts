import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('docs/ROADMAP_100.md', () => {
  const rows = readFileSync('docs/ROADMAP_100.md', 'utf8').split('\n').filter((l) => /^\| \d+ \|/.test(l));
  it('tiene exactamente 100 funcionalidades numeradas 1..100', () => {
    expect(rows).toHaveLength(100);
    expect(rows.map((r) => Number(r.split('|')[1]))).toEqual(Array.from({ length: 100 }, (_, i) => i + 1));
  });
  it('usa solo estados válidos', () => {
    for (const r of rows) expect(r).toMatch(/`(IMPLEMENTADO|BASE_LISTA|PENDIENTE)`/);
  });
});
