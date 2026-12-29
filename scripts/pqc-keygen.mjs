// Genera las claves ML-DSA-44 (una sola vez) y escribe las públicas en src/core/publicKeys.ts.
// Uso: node scripts/pqc-keygen.mjs <carpeta-privada-fuera-del-repositorio>
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, isAbsolute } from 'node:path';
import { publicKeyOf, readSeed } from './pqc.mjs';

const dir = process.argv[2] && resolve(process.argv[2]);
if (!dir) throw new Error('Uso: node scripts/pqc-keygen.mjs <carpeta-privada>');
const rel = relative(process.cwd(), dir);
if (!rel.startsWith('..') && !isAbsolute(rel)) throw new Error('La carpeta privada debe estar fuera del repositorio');
mkdirSync(dir, { recursive: true, mode: 0o700 });

const pub = {};
for (const name of ['ota', 'ota-reserva', 'catalogo']) {
  const file = join(dir, `${name}.seed`);
  // Nunca se sobrescribe una clave: perderla deja sin actualizaciones a quien ya tiene la app.
  if (!existsSync(file)) writeFileSync(file, `${randomBytes(32).toString('hex')}\n`, { mode: 0o600, flag: 'wx' });
  pub[name] = publicKeyOf(readSeed(file));
  console.log(`${name}: huella pública ${createHash('sha256').update(Buffer.from(pub[name], 'base64')).digest('hex').slice(0, 16)}`);
}
writeFileSync('src/core/publicKeys.ts', `/** Claves públicas ML-DSA-44 en base64 (scripts/pqc-keygen.mjs). Quitar una invalida todo lo firmado con ella. */
/** Actualizaciones: la activa y la de reserva, por si la primera se pierde o se filtra. */
export const OTA_KEYS: readonly string[] = [
  '${pub.ota}',
  '${pub['ota-reserva']}',
];
/** Catálogo oficial de historias. */
export const CATALOG_KEYS: readonly string[] = [
  '${pub.catalogo}',
];
`);
