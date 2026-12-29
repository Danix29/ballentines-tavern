/**
 * Qué se firma y con qué contexto. Sin dependencias ni alias: lo usan tal cual la app y los scripts de Node,
 * para que quien firma y quien verifica construyan exactamente los mismos bytes.
 */
export const SIGNATURE_ALG = 'ML-DSA-44';
/** Separación de dominios (FIPS 204, `ctx`): una firma del catálogo nunca vale para una actualización, ni al revés. */
export const OTA_CONTEXT = 'ballentines-tavern/ota/v1';
export const CATALOG_CONTEXT = 'ballentines-stories/catalog/v1';

export interface Signature { alg: typeof SIGNATURE_ALG; value: string }

const utf8 = (s: string): Uint8Array<ArrayBuffer> => new TextEncoder().encode(s);

export function isSignature(v: unknown): v is Signature {
  const s = v as Partial<Signature> | null | undefined;
  return !!s && s.alg === SIGNATURE_ALG && typeof s.value === 'string' && /^[A-Za-z0-9+/]+={0,2}$/.test(s.value);
}

/** JSON con las claves ordenadas y sin espacios: el formato del archivo no altera la firma. */
export function canonicalJson(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonicalJson).join(',')}]`;
  if (v === null || typeof v !== 'object') return JSON.stringify(v ?? null);
  const o = v as Record<string, unknown>;
  return `{${Object.keys(o).filter((k) => o[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${canonicalJson(o[k])}`).join(',')}}`;
}

/** Manifiesto canónico de una actualización: versión, canal y hash del zip. */
export const otaMessage = (m: { version: string; channel: string; sha256: string }): Uint8Array<ArrayBuffer> =>
  utf8(canonicalJson({ version: m.version, channel: m.channel, sha256: m.sha256.toLowerCase() }));

/** Catálogo completo salvo la propia firma (también los campos que esta versión no conozca). */
export function catalogMessage(catalog: object): Uint8Array<ArrayBuffer> {
  const { signature: _s, ...rest } = catalog as Record<string, unknown>;
  return utf8(canonicalJson(rest));
}

export function fromBase64(s: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}
export const toBase64 = (u: Uint8Array): string => btoa(Array.from(u, (b) => String.fromCharCode(b)).join(''));
