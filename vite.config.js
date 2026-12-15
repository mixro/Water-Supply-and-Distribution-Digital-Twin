import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

/** After a build, list every emitted asset in dist/sw.js so the installed app works offline on every page,
 *  and version the cache by the build so phones pick up new releases. */
function precacheServiceWorker() {
  let files = [];
  return {
    name: 'aquatwin-precache',
    apply: 'build',
    generateBundle(_, bundle) {
      files = Object.keys(bundle).filter((f) => f.startsWith('assets/') && !f.endsWith('.map')).map((f) => `/${f}`);
    },
    closeBundle() {
      const sw = resolve('dist/sw.js');
      if (!existsSync(sw)) return;
      const version = createHash('sha1').update(files.sort().join('|') + readFileSync(sw, 'utf8')).digest('hex').slice(0, 10);
      const src = readFileSync(sw, 'utf8')
        .replace("const VERSION = 'aquatwin-v1';", `const VERSION = 'aquatwin-${version}';`)
        .replace('const BUILD_ASSETS = [];', `const BUILD_ASSETS = ${JSON.stringify(files)};`);
      writeFileSync(sw, src);
    },
  };
}

export default defineConfig({
  plugins: [react(), precacheServiceWorker()],
  build: {
    chunkSizeWarningLimit: 1200,
  },
});
