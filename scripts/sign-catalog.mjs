// Añade el SHA-256 de cada historia y firma catalog.json con ML-DSA-44. Es el último paso antes de publicar el catálogo.
// Uso: node scripts/sign-catalog.mjs <repo-historias> <semilla.seed>
//      node scripts/sign-catalog.mjs <repo-historias> --check
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { CATALOG_KEYS } from '../src/core/publicKeys.ts';
import { CATALOG_CONTEXT, catalogMessage, isSignature } from '../src/core/signature.ts';
import { readSeed, signFor, verifyFor } from './pqc.mjs';

const [repo, seedFile] = process.argv.slice(2);
if (!repo || !seedFile) throw new Error('Uso: node scripts/sign-catalog.mjs <repo-historias> <semilla.seed | --check>');
const file = join(repo, 'catalog.json');
const catalog = JSON.parse(readFileSync(file, 'utf8'));
// GitHub sirve los archivos con LF (.gitattributes): se calcula igual aunque la copia de trabajo tenga CRLF.
const hashOf = (e) => createHash('sha256').update(readFileSync(join(repo, 'stories', basename(e.cartridgeUrl)), 'utf8').replace(/\r\n/g, '\n')).digest('hex');
const stories = catalog.entries.filter((e) => e.cartridgeUrl);

if (seedFile === '--check') {
  const stale = stories.filter((e) => e.cartridgeSha256 !== hashOf(e)).map((e) => e.id);
  if (stale.length) throw new Error(`Huella desactualizada: ${stale.join(', ')}. Vuelve a firmar el catálogo.`);
  if (!isSignature(catalog.signature) || !verifyFor(catalogMessage(catalog), CATALOG_CONTEXT, catalog.signature, CATALOG_KEYS)) throw new Error('Firma del catálogo ausente o inválida. Vuelve a firmarlo.');
  console.log(`Catálogo verificado: ${stories.length} historias`);
} else {
  for (const e of stories) e.cartridgeSha256 = hashOf(e);
  catalog.signature = signFor(catalogMessage(catalog), CATALOG_CONTEXT, readSeed(seedFile), CATALOG_KEYS);
  writeFileSync(file, `${JSON.stringify(catalog, null, 1)}\n`, 'utf8');
  console.log(`Catálogo firmado: ${stories.length} historias`);
}
