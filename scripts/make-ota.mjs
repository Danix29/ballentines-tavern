// Genera ota-out/dist.zip + ota-out/version.json a partir de dist/.
// Firma ML-DSA-44: semilla en la variable OTA_SIGNING_SEED. En GitHub Actions es obligatoria.
// Uso: node scripts/make-ota.mjs --repo owner/repo [--channel stable|beta] [--tag ota-v0.1.0] [--notes NOTES.md]
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import AdmZip from 'adm-zip';
import { OTA_KEYS } from '../src/core/publicKeys.ts';
import { OTA_CONTEXT, otaMessage } from '../src/core/signature.ts';
import { parseSeed, signFor } from './pqc.mjs';

const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : def;
};
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const repo = arg('repo', process.env.GITHUB_REPOSITORY);
if (!repo) throw new Error('Falta --repo owner/repo');
if (!existsSync('dist/index.html')) throw new Error('No existe dist/index.html: ejecuta npm run build antes');

const channel = arg('channel', pkg.version.includes('-') ? 'beta' : 'stable');
const tag = arg('tag', channel === 'beta' ? 'ota-beta-latest' : `ota-v${pkg.version}`);
const notesFile = arg('notes');
const notes = notesFile && existsSync(notesFile) ? readFileSync(notesFile, 'utf8').trim() : `Versión ${pkg.version}`;

const seed = process.env.OTA_SIGNING_SEED;
if (!seed && process.env.GITHUB_ACTIONS) throw new Error('Falta el secreto OTA_SIGNING_SEED: sin firma, los móviles rechazarían la actualización');

mkdirSync('ota-out', { recursive: true });
const zip = new AdmZip();
zip.addLocalFolder('dist'); // index.html queda en la raíz del zip (requisito del plugin)
zip.writeZip('ota-out/dist.zip');
const sha256 = createHash('sha256').update(readFileSync('ota-out/dist.zip')).digest('hex');

const manifest = {
  version: pkg.version,
  channel,
  url: `https://github.com/${repo}/releases/download/${tag}/dist.zip`,
  sha256,
  notes,
  publishedAt: new Date().toISOString(),
};
if (seed) manifest.signature = signFor(otaMessage(manifest), OTA_CONTEXT, parseSeed(seed, 'OTA_SIGNING_SEED'), OTA_KEYS);
else console.warn('AVISO: manifiesto SIN FIRMAR (falta OTA_SIGNING_SEED). Solo para pruebas: la app no lo instalará.');
writeFileSync('ota-out/version.json', JSON.stringify(manifest, null, 2));
console.log(`OTA ${manifest.version} (${channel}) → ${manifest.url}\nsha256 ${sha256}`);
