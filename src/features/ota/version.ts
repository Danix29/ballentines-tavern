import { isSignature, type Signature } from '@/core/signature';

export interface VersionManifest {
  version: string;
  channel: 'stable' | 'beta';
  url: string;
  sha256: string;
  notes: string;
  publishedAt?: string;
  /** Firma ML-DSA-44 de versión + canal + SHA-256. Falta en el respaldo por la API de GitHub. */
  signature?: Signature;
}

/** Compara semver con prerelease: devuelve >0 si a > b. */
export function compareVersions(a: string, b: string): number {
  const parse = (v: string) => {
    const [core = '', pre] = v.replace(/^v/, '').split('-', 2);
    const nums = core.split('.').map((n) => parseInt(n, 10) || 0);
    return { nums: [nums[0] ?? 0, nums[1] ?? 0, nums[2] ?? 0], pre: pre ?? '' };
  };
  const pa = parse(a);
  const pb = parse(b);
  for (let i = 0; i < 3; i++) {
    const d = (pa.nums[i] as number) - (pb.nums[i] as number);
    if (d !== 0) return d;
  }
  if (pa.pre === pb.pre) return 0;
  if (!pa.pre) return 1; // estable > prerelease
  if (!pb.pre) return -1;
  return pa.pre.localeCompare(pb.pre, undefined, { numeric: true });
}

export function validateManifest(raw: unknown): VersionManifest {
  const m = raw as Partial<VersionManifest> | null;
  if (!m || typeof m.version !== 'string' || typeof m.url !== 'string' || typeof m.sha256 !== 'string') throw new Error('version.json inválido');
  if (!/^https:\/\/github\.com\/[^/]+\/[^/]+\/releases\/download\//.test(m.url)) throw new Error('URL de bundle no permitida (solo GitHub Releases)');
  if (!/^[a-f0-9]{64}$/i.test(m.sha256)) throw new Error('SHA-256 inválido');
  return { version: m.version, channel: m.channel === 'beta' ? 'beta' : 'stable', url: m.url, sha256: m.sha256, notes: m.notes ?? '', publishedAt: m.publishedAt, ...(isSignature(m.signature) ? { signature: { alg: m.signature.alg, value: m.signature.value } } : {}) };
}

export const manifestUrl = (repo: string, channel: 'stable' | 'beta'): string =>
  channel === 'stable' ? `https://github.com/${repo}/releases/latest/download/version.json` : `https://github.com/${repo}/releases/download/ota-beta-latest/version.json`;

export function isUpdateAvailable(current: string, manifest: VersionManifest): boolean {
  return compareVersions(manifest.version, current) > 0;
}
