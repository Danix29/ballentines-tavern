/** Verificador ML-DSA-44 (FIPS 204). Cargar siempre con `import()`: arrastra la criptografía y las claves públicas. */
import { ml_dsa44 } from '@noble/post-quantum/ml-dsa.js';
import { CATALOG_KEYS, OTA_KEYS } from './publicKeys';
import { CATALOG_CONTEXT, OTA_CONTEXT, catalogMessage, fromBase64, isSignature, otaMessage } from './signature';

const PUBLIC_KEY_BYTES = 1312;
const SIGNATURE_BYTES = 2420;

export function verifySignature(message: Uint8Array, context: string, signature: unknown, keys: readonly string[]): boolean {
  if (!isSignature(signature)) return false;
  try {
    const sig = fromBase64(signature.value);
    if (sig.length !== SIGNATURE_BYTES) return false;
    const ctx = new TextEncoder().encode(context);
    return keys.map(fromBase64).some((k) => k.length === PUBLIC_KEY_BYTES && ml_dsa44.verify(sig, message, k, { context: ctx }));
  } catch {
    return false; // una firma que no se puede leer es una firma inválida
  }
}

export const verifyOta = (m: { version: string; channel: string; sha256: string; signature?: unknown }): boolean =>
  verifySignature(otaMessage(m), OTA_CONTEXT, m.signature, OTA_KEYS);

/** `json`: el catálogo tal como se ha leído, antes de que Zod descarte campos. */
export const verifyCatalog = (json: unknown): boolean =>
  !!json && typeof json === 'object' && verifySignature(catalogMessage(json), CATALOG_CONTEXT, (json as { signature?: unknown }).signature, CATALOG_KEYS);
