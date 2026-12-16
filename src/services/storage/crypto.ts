/** Cifrado de copias de seguridad con Web Crypto: PBKDF2-SHA256 (310 000 iteraciones) + AES-GCM 256. Todo local. */
const ITERATIONS = 310_000;
const enc = new TextEncoder();
const dec = new TextDecoder();

const b64 = (u: Uint8Array): string => {
  let s = '';
  for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); // por bloques: sin O(n) concatenaciones ni desbordar la pila
  return btoa(s);
};
const unb64 = (s: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function deriveKey(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export interface EncryptedEnvelope {
  app: 'ballentines-tavern';
  encrypted: true;
  v: 1;
  iterations: number;
  salt: string;
  iv: string;
  data: string;
}

export const isEncryptedEnvelope = (text: string): boolean => {
  try {
    const j = JSON.parse(text) as Partial<EncryptedEnvelope>;
    return j.app === 'ballentines-tavern' && j.encrypted === true;
  } catch {
    return false;
  }
};

export async function encryptText(plain: string, password: string, iterations = ITERATIONS): Promise<string> {
  if (password.length < 6) throw new Error('La contraseña debe tener al menos 6 caracteres.');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt, iterations);
  const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(plain)));
  const env: EncryptedEnvelope = { app: 'ballentines-tavern', encrypted: true, v: 1, iterations, salt: b64(salt), iv: b64(iv), data: b64(data) };
  return JSON.stringify(env);
}

export async function decryptText(envelope: string, password: string): Promise<string> {
  let env: EncryptedEnvelope;
  try {
    env = JSON.parse(envelope) as EncryptedEnvelope;
  } catch {
    throw new Error('El archivo no es una copia cifrada válida.');
  }
  const bad = (v: unknown) => typeof v !== 'string' || v.length === 0;
  // Se valida antes de derivar la clave: un archivo manipulado no puede forzar un coste de CPU absurdo.
  if (env.app !== 'ballentines-tavern' || !env.encrypted || typeof env.iterations !== 'number' || !(env.iterations >= 100_000 && env.iterations <= 2_000_000) || bad(env.salt) || bad(env.iv) || bad(env.data)) throw new Error('El archivo no es una copia cifrada válida.');
  try {
    const key = await deriveKey(password, unb64(env.salt), env.iterations);
    return dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(env.iv) }, key, unb64(env.data)));
  } catch {
    throw new Error('Contraseña incorrecta o archivo dañado.');
  }
}
