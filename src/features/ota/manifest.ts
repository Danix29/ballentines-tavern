import { CapacitorHttp } from '@capacitor/core';
import { log } from '@/core/logger';
import { manifestUrl, validateManifest, type VersionManifest } from './version';

export interface HttpResponse {
  status: number;
  data: unknown;
}
export type HttpGet = (url: string) => Promise<HttpResponse>;

const parse = (d: unknown): unknown => {
  if (typeof d !== 'string') return d;
  try {
    return JSON.parse(d);
  } catch {
    return null;
  }
};

/**
 * Cliente nativo: CapacitorHttp usa la pila HTTP de Android, así que no hay CORS ni problemas con la
 * redirección de GitHub Releases (el WebView corre en https://localhost y fetch() fallaba).
 */
export const nativeGet: HttpGet = async (url) => {
  const r = await CapacitorHttp.get({ url, headers: { Accept: 'application/json' }, responseType: 'json', connectTimeout: 15000, readTimeout: 15000 });
  return { status: r.status, data: parse(r.data) };
};
export const webGet: HttpGet = async (url) => {
  const r = await fetch(url, { cache: 'no-store', headers: { Accept: 'application/json' }, signal: AbortSignal.timeout?.(15_000) });
  return { status: r.status, data: parse(await r.text()) };
};

interface GhAsset { name: string; browser_download_url: string; digest?: string }
interface GhRelease { tag_name?: string; body?: string; published_at?: string; prerelease?: boolean; assets?: GhAsset[] }

/** Construye el manifiesto desde la API pública de GitHub (sí envía CORS). El hash sale del campo `digest` del asset. */
export function manifestFromGithubRelease(json: unknown, channel: 'stable' | 'beta', version?: string): VersionManifest {
  const r = json as GhRelease | null;
  const zip = r?.assets?.find((a) => a.name === 'dist.zip');
  if (!r || !zip) throw new Error('La release no contiene dist.zip');
  const sha = /^sha256:([a-f0-9]{64})$/i.exec(zip.digest ?? '')?.[1];
  if (!sha) throw new Error('La release no publica el hash SHA-256');
  const tagVersion = r.tag_name?.replace(/^ota-v/, '');
  return validateManifest({ version: version ?? tagVersion, channel, url: zip.browser_download_url, sha256: sha, notes: r.body ?? '', publishedAt: r.published_at });
}

/** El manifiesto no lleva una firma nuestra: ni se ofrece ni se instala. */
export class UntrustedUpdateError extends Error {
  constructor() {
    super('La actualización no lleva una firma válida de Ballentine\'s Tavern y no se va a instalar.');
    this.name = 'UntrustedUpdateError';
  }
}

/** Comprueba firma y canal. El canal firmado debe ser el pedido: una beta no puede colarse como estable. */
export async function assertTrusted(m: VersionManifest, channel: 'stable' | 'beta'): Promise<void> {
  const { verifyOta } = await import('@/core/verify');
  if (m.channel !== channel || !verifyOta(m)) throw new UntrustedUpdateError();
}

export interface LoadedManifest {
  manifest: VersionManifest;
  /** `aviso`: leído de la API de GitHub, que no trae firma. Sirve para avisar, no para instalar. */
  origin: 'manifiesto' | 'aviso';
}

export class NetworkUnavailableError extends Error {
  constructor(offline: boolean) {
    super(offline ? 'Sin conexión a internet. Conéctate y vuelve a intentarlo.' : 'No se pudo contactar con GitHub para buscar actualizaciones.');
    this.name = 'NetworkUnavailableError';
  }
}

/** version.json primero; si falla (CORS, red, 404), respaldo con la API de GitHub. */
export async function loadManifest(repo: string, channel: 'stable' | 'beta', get: HttpGet, online: () => boolean = () => navigator.onLine !== false): Promise<LoadedManifest> {
  const errors: string[] = [];
  try {
    const r = await get(manifestUrl(repo, channel));
    if (r.status === 200 && r.data) return { manifest: validateManifest(r.data), origin: 'manifiesto' };
    errors.push(`version.json HTTP ${r.status}`);
  } catch (e) {
    errors.push(`version.json: ${(e as Error).message}`);
  }
  try {
    const api = channel === 'stable' ? `https://api.github.com/repos/${repo}/releases/latest` : `https://api.github.com/repos/${repo}/releases/tags/ota-beta-latest`;
    const r = await get(api);
    if (r.status === 200) return { manifest: manifestFromGithubRelease(r.data, channel), origin: 'aviso' };
    errors.push(`API HTTP ${r.status}`);
  } catch (e) {
    errors.push(`API: ${(e as Error).message}`);
  }
  log.warn('ota', 'No se pudo leer el manifiesto', errors);
  throw new NetworkUnavailableError(!online());
}
