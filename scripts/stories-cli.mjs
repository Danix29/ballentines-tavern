#!/usr/bin/env node
// Valida y empaqueta historias (.json). Reutiliza el esquema real de la app cargándolo con Vite (ya es dependencia).
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runnerImport } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const load = async (file) => (await runnerImport(resolve(root, file), { configFile: false, root, logLevel: 'error' })).module;
const schema = await load('src/core/schemas/story.ts');
const { analyzeStory } = await load('src/core/stories/analyze.ts');
const { SETTINGS } = await load('src/core/templates.ts');

const USAGE = `Uso:
  node scripts/stories-cli.mjs validate <dir> [--min-nodes 12]
  node scripts/stories-cli.mjs build-catalog <dir> <salida.json> [--base-url https://...]`;

const flag = (args, name) => {
  const i = args.indexOf(name);
  return i < 0 ? undefined : args.splice(i, 2)[1];
};

/** Devuelve { file, cart, errors } por cada historia del directorio. */
export async function checkDir(dir, minNodes = 12) {
  const files = (await readdir(dir)).filter((f) => f.endsWith('.json') && f !== 'catalog.json').sort();
  const ids = new Set();
  const results = [];
  for (const file of files) {
    const errors = [];
    let cart;
    try {
      cart = schema.parseAndValidateCartridge(await readFile(join(dir, file), 'utf8'));
      const { unreachable, deadEnds, truncated } = analyzeStory(cart);
      if (unreachable.length) errors.push(`nodos inalcanzables: ${unreachable.join(', ')}`);
      if (deadEnds.length) errors.push(`callejones sin salida: ${deadEnds.join('; ')}`);
      if (truncated) errors.push('demasiadas combinaciones de marcas para comprobar la historia entera');
      const count = Object.keys(cart.nodes).length;
      if (count < minNodes) errors.push(`solo ${count} nodos (mínimo ${minNodes})`);
      const c = cart.credits;
      if (!c.sourceUrl && !c.downloadUrl) errors.push('créditos incompletos: falta sourceUrl o downloadUrl');
      if (!c.attributionNote) errors.push('créditos incompletos: falta attributionNote');
      if (ids.has(cart.id)) errors.push(`identificador repetido: ${cart.id}`);
      ids.add(cart.id);
      if (!/^[a-z0-9-]+(\.btstory)?\.json$/.test(file)) errors.push('nombre de archivo no válido (minúsculas, números y guiones)');
    } catch (e) {
      errors.push(e.message);
    }
    results.push({ file, cart, errors });
  }
  return results;
}

export function buildCatalog(results, baseUrl) {
  if (baseUrl && !baseUrl.startsWith('https://')) throw new Error('--base-url debe empezar por https://');
  const base = baseUrl ? baseUrl.replace(/\/?$/, '/') : './stories/';
  const world = (id) => SETTINGS.find((s) => s.id === id);
  const entries = results.map(({ file, cart }) => ({
    id: cart.id,
    title: cart.title,
    summary: cart.summary,
    settingId: cart.settingId,
    estimatedMinutes: cart.estimatedMinutes,
    tags: cart.tags?.length ? cart.tags : [world(cart.settingId)?.name ?? cart.settingId],
    credits: cart.credits,
    cartridgeUrl: base + basename(file),
  }));
  const groups = Map.groupBy(entries, (e) => e.settingId);
  // Solo packs de verdad: un mundo con una única historia no genera pack.
  const packs = [...groups].filter(([, list]) => list.length > 1).flatMap(([settingId, list]) => {
    const name = world(settingId)?.name ?? settingId;
    const chunks = Array.from({ length: Math.ceil(list.length / 100) }, (_, i) => list.slice(i * 100, i * 100 + 100));
    return chunks.map((chunk, i) => ({
      id: `pack-${settingId}${i ? `-${i + 1}` : ''}`,
      title: `${name}${i ? ` ${i + 1}` : ''}`,
      description: `${chunk.length} ${chunk.length === 1 ? 'historia' : 'historias'} de ${name.toLowerCase()}.`,
      settingId,
      storyIds: chunk.map((e) => e.id),
    }));
  });
  // schemaVersion 1 a propósito: los campos nuevos son opcionales y las apps 0.4.x siguen leyendo el catálogo.
  const catalog = { schemaVersion: 1, entries, packs };
  schema.StoryCatalogSchema.parse(catalog);
  return catalog;
}

async function main([command, ...args]) {
  const minNodes = Number(flag(args, '--min-nodes') ?? 12);
  const baseUrl = flag(args, '--base-url');
  const [dir, out] = args;
  if (!dir || (command !== 'validate' && command !== 'build-catalog') || (command === 'build-catalog' && !out)) {
    console.error(USAGE);
    return 1;
  }
  const results = await checkDir(dir, minNodes);
  for (const r of results) console.log(r.errors.length ? `FALLO ${r.file}\n  - ${r.errors.join('\n  - ')}` : `OK    ${r.file}`);
  const failed = results.filter((r) => r.errors.length).length;
  console.log(`${results.length - failed} de ${results.length} historias válidas`);
  if (failed || results.length === 0) return 1;
  if (command === 'build-catalog') {
    const catalog = buildCatalog(results, baseUrl);
    await writeFile(out, `${JSON.stringify(catalog, null, 1)}\n`, 'utf8');
    console.log(`Catálogo escrito en ${out}: ${catalog.entries.length} entradas, ${catalog.packs.length} packs`);
  }
  return 0;
}

process.exitCode = await main(process.argv.slice(2)).catch((e) => {
  console.error(e.message);
  return 1;
});
