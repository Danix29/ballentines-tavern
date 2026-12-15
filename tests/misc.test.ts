import { describe, expect, it } from 'vitest';
import { compareVersions, isUpdateAvailable, manifestUrl, validateManifest } from '@/features/ota/version';
import { DEFAULT_FLAGS, mergeFlags } from '@/core/flags';
import { redact } from '@/core/logger';
import { buildReport } from '@/core/report';
import { buildCharacter, emptyDraft, traitsValid, validateDraft } from '@/core/characterBuilder';
import { QUIRKS } from '@/core/templates';
import { createDieShape, readTopValue, combineD100, DIE_SIDES, type DieType } from '@/features/dice3d/geometry';
import * as THREE from 'three';

describe('OTA', () => {
  it('compara versiones con prerelease', () => {
    expect(compareVersions('1.2.0', '1.1.9')).toBeGreaterThan(0);
    expect(compareVersions('1.0.0', '1.0.0-beta.2')).toBeGreaterThan(0);
    expect(compareVersions('1.0.0-beta.10', '1.0.0-beta.2')).toBeGreaterThan(0);
    expect(compareVersions('v0.1.0', '0.1.0')).toBe(0);
  });
  const good = { version: '0.2.0', channel: 'stable', url: 'https://github.com/u/r/releases/download/ota-v0.2.0/dist.zip', sha256: 'a'.repeat(64), notes: 'n' };
  it('valida el manifiesto y solo admite URLs de GitHub Releases', () => {
    expect(validateManifest(good).version).toBe('0.2.0');
    expect(() => validateManifest({ ...good, url: 'https://evil.example/dist.zip' })).toThrow();
    expect(() => validateManifest({ ...good, sha256: 'zz' })).toThrow();
    expect(() => validateManifest(null)).toThrow();
  });
  it('detecta actualización y construye URLs por canal', () => {
    expect(isUpdateAvailable('0.1.0', validateManifest(good))).toBe(true);
    expect(isUpdateAvailable('0.2.0', validateManifest(good))).toBe(false);
    expect(manifestUrl('u/r', 'stable')).toContain('/releases/latest/download/version.json');
    expect(manifestUrl('u/r', 'beta')).toContain('ota-beta-latest');
  });
});

describe('flags, logger y reporte', () => {
  it('mezcla solo booleanos remotos', () => {
    const m = mergeFlags(DEFAULT_FLAGS, { tts: false, hack: 'x', nuevo: true });
    expect(m.tts).toBe(false);
    expect(m.nuevo).toBe(true);
    expect(m['hack']).toBeUndefined();
    expect(mergeFlags(DEFAULT_FLAGS, 'basura')).toBe(DEFAULT_FLAGS);
  });
  it('redacta API keys y JWT', () => {
    expect(redact('key=' + 'AI' + 'zaSyA-' + 'a'.repeat(32) + ' fin')).toContain('[REDACTED]');
    expect(redact('eyJhbGciOiJIUzI1NiIsInR5cCI.eyJzdWIiOiIxMjM0NTY3ODkwIn0.abc_def-123')).toBe('[REDACTED]');
  });
  it('el reporte no contiene claves', () => {
    const r = buildReport({ appVersion: '1', bundleVersion: '1', channel: 'stable', platform: 'web', userAgent: 'ua', keyCount: 2, lastLatencyMs: 800, lastModel: 'm', calls: 3, tokens: { in: 1, out: 2 }, lockState: 'libre', fps3d: 58, flags: { a: true }, logs: [], supabaseConfigured: false });
    expect(r).toContain('API Keys locales: 2');
    expect(r).not.toMatch(/AIza/);
  });
});

describe('personaje', () => {
  it('valida el reparto de rasgos y construye el personaje', () => {
    expect(traitsValid({ temple: 3, ingenio: 2, labia: 1, sigilo: 0, empatia: -1 })).toBe(true);
    expect(traitsValid({ temple: 3, ingenio: 3, labia: 1, sigilo: 0, empatia: -1 })).toBe(false);
    const d = emptyDraft();
    expect(validateDraft(d).length).toBeGreaterThan(0);
    Object.assign(d, { name: 'Elara', traits: { temple: 3, ingenio: 2, labia: 1, sigilo: 0, empatia: -1 }, dilemmaChoices: [0, 1, 0], virtue: QUIRKS[0], flaw: QUIRKS[5], ally: 'Brannoc', rival: 'Sira', debt: '', secret: 'x' });
    const c = buildCharacter(d, 'owner');
    expect(c.bonds).toHaveLength(2);
    expect(c.quirks).toHaveLength(2);
    expect(c.dilemmas).toHaveLength(3);
    expect(Math.abs(c.compass.x)).toBeLessThanOrEqual(100);
  });
});

describe('geometría de dados', () => {
  const types: DieType[] = ['d4', 'd6', 'd8', 'd10', 'd12', 'd20'];
  it.each(types)('%s tiene las caras y valores correctos', (t) => {
    const s = createDieShape(t);
    expect(s.faces).toHaveLength(DIE_SIDES[t]);
    expect(s.faces.map((f) => f.value).sort((a, b) => a - b)).toEqual(Array.from({ length: DIE_SIDES[t] }, (_, i) => i + 1));
    for (const f of s.faces) expect(f.normal.dot(f.center)).toBeGreaterThan(0); // normales hacia fuera
  });
  it.each(types.filter((t) => t !== 'd4'))('%s: caras opuestas suman n+1', (t) => {
    const s = createDieShape(t);
    for (const f of s.faces) {
      const opp = s.faces.find((o) => o.normal.dot(f.normal) < -0.99);
      expect(opp).toBeDefined();
      expect((opp?.value ?? 0) + f.value).toBe(DIE_SIDES[t] + 1);
    }
  });
  it('lee la cara superior según la orientación', () => {
    const s = createDieShape('d20');
    const target = s.faces[7]!;
    const q = new THREE.Quaternion().setFromUnitVectors(target.normal, new THREE.Vector3(0, 1, 0));
    expect(readTopValue(s, q)).toBe(target.value);
    const d4 = createDieShape('d4');
    const f = d4.faces[2]!;
    const q4 = new THREE.Quaternion().setFromUnitVectors(f.normal, new THREE.Vector3(0, -1, 0));
    expect(readTopValue(d4, q4)).toBe(f.value);
  });
  it('combina d100', () => {
    expect(combineD100(10, 10)).toBe(100);
    expect(combineD100(3, 7)).toBe(37);
    expect(combineD100(10, 5)).toBe(5);
  });
});
