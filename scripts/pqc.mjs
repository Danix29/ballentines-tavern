// Utilidades de firma ML-DSA-44 para los scripts. La semilla privada nunca se imprime ni se escribe en el repositorio.
import { readFileSync } from 'node:fs';
import { ml_dsa44 } from '@noble/post-quantum/ml-dsa.js';
import { SIGNATURE_ALG, fromBase64, toBase64 } from '../src/core/signature.ts';

export function parseSeed(text, name) {
  const hex = (text ?? '').trim();
  if (!/^[0-9a-f]{64}$/i.test(hex)) throw new Error(`${name}: se esperaba una semilla de 32 bytes en hexadecimal`);
  return Uint8Array.from(Buffer.from(hex, 'hex'));
}
export const readSeed = (file) => parseSeed(readFileSync(file, 'utf8'), file);
export const publicKeyOf = (seed) => toBase64(ml_dsa44.keygen(seed).publicKey);

/** Firma y comprueba contra las claves que lleva la app: firmar con una clave que nadie acepta es un error, no un aviso. */
export function signFor(message, context, seed, trusted) {
  const { secretKey } = ml_dsa44.keygen(seed);
  const signature = { alg: SIGNATURE_ALG, value: toBase64(ml_dsa44.sign(message, secretKey, { context: new TextEncoder().encode(context) })) };
  if (!verifyFor(message, context, signature, trusted)) throw new Error('La clave de firma no corresponde a ninguna clave pública de la app (src/core/publicKeys.ts)');
  return signature;
}
export const verifyFor = (message, context, signature, trusted) =>
  trusted.some((k) => ml_dsa44.verify(fromBase64(signature.value), message, fromBase64(k), { context: new TextEncoder().encode(context) }));
