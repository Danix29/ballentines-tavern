import { ml_dsa44 } from '@noble/post-quantum/ml-dsa.js';
import { CATALOG_CONTEXT, OTA_CONTEXT, SIGNATURE_ALG, catalogMessage, otaMessage, toBase64, type Signature } from '@/core/signature';

const pair = (n: number) => ml_dsa44.keygen(new Uint8Array(32).fill(n));
/** Claves solo para pruebas: `reserve` es la segunda aceptada y `stranger` no la acepta nadie. */
export const KEYS = { main: pair(1), reserve: pair(2), catalog: pair(3), stranger: pair(4) };
/** Sustituto de `@/core/publicKeys` para `vi.mock`. */
export const testPublicKeys = { OTA_KEYS: [toBase64(KEYS.main.publicKey), toBase64(KEYS.reserve.publicKey)], CATALOG_KEYS: [toBase64(KEYS.catalog.publicKey)] };

type Pair = ReturnType<typeof pair>;
export const sign = (message: Uint8Array, context: string, key: Pair): Signature => ({ alg: SIGNATURE_ALG, value: toBase64(ml_dsa44.sign(message, key.secretKey, { context: new TextEncoder().encode(context) })) });
export const signManifest = <T extends { version: string; channel: string; sha256: string }>(m: T, key: Pair = KEYS.main) => ({ ...m, signature: sign(otaMessage(m), OTA_CONTEXT, key) });
export const signCatalog = (raw: string, key: Pair = KEYS.catalog): string => {
  const c = JSON.parse(raw) as object;
  return JSON.stringify({ ...c, signature: sign(catalogMessage(c), CATALOG_CONTEXT, key) });
};
