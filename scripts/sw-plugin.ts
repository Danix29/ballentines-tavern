import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import type { Plugin } from 'vite';

/** Solo para quien los use (letra para dislexia, voz offline): se cachean al pedirlos la primera vez. */
export const ON_DEMAND = /\/(opendyslexic|worker)-[^/]*$/;

const walk = (dir: string): string[] => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)]));

/** Sustituye en dist/sw.js la versión y la lista de ficheros a precachear (shell, arte e historias). */
export function serviceWorkerManifest(version: string): Plugin {
  let out = 'dist';
  return {
    name: 'ballentines-sw',
    apply: 'build',
    configResolved: (c) => void (out = resolve(c.root, c.build.outDir)),
    closeBundle() {
      const sw = join(out, 'sw.js');
      const files = walk(out).map((f) => `./${relative(out, f).replace(/\\/g, '/')}`).filter((f) => f !== './sw.js' && !ON_DEMAND.test(f));
      writeFileSync(sw, readFileSync(sw, 'utf8').replace('__SW_VERSION__', version).replace('self.__PRECACHE__ || []', JSON.stringify(files)));
    },
  };
}
