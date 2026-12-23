import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { docsData } from './scripts/docs-data.ts';
import { PALANTIR_OUT } from './src/release.ts';

const coreDir = fileURLToPath(new URL('../../packages/core', import.meta.url));
const genScript = fileURLToPath(new URL('../../packages/react/scripts/gen-core.mjs', import.meta.url));

/** Regenerates the package's copy of packages/core/ (shader, presets) whenever a core file changes in dev. */
function watchCore(): Plugin {
  return {
    name: 'talking-marble-core',
    configureServer(server) {
      server.watcher.add(coreDir);
      server.watcher.on('change', file => {
        if (file.startsWith(coreDir)) execFileSync(process.execPath, [genScript], { stdio: 'inherit' });
      });
    },
  };
}

/** Until the Palantir is out (src/release.ts), nothing in the build shows it or speaks of it: its pictures and film, its lines for crawlers. */
function palantirWaits(): Plugin {
  let out = '';
  return {
    name: 'palantir-waits', apply: 'build',
    configResolved(config) { out = resolve(config.root, config.build.outDir); },
    closeBundle() {
      if (PALANTIR_OUT) return;
      for (const file of readdirSync(out, { recursive: true, encoding: 'utf8' })) if (/palantir[^/]*$/.test(file)) rmSync(join(out, file), { recursive: true });
      const edit = (file: string, change: (text: string) => string) => writeFileSync(join(out, file), change(readFileSync(join(out, file), 'utf8')));
      edit('sitemap.xml', text => text.replace(/\s*<url>(?:(?!<\/url>)[\s\S])*palantir[\s\S]*?<\/url>/g, ''));
      edit('llms.txt', text => text.split('\n').filter(line => !/palantir/i.test(line)).join('\n'));
    },
  };
}

export default defineConfig({
  // Served from the host's root (Vercel, F-81).
  base: '/',
  plugins: [react(), watchCore(), docsData(), palantirWaits()],
  // In the workspace, import the package's TypeScript source for instant reloads; releases use dist.
  resolve: { conditions: ['talking-marble-source'] },
  server: { port: 5173, strictPort: true, host: '127.0.0.1' },
  // Real HTML pages, so search engines and AI crawlers read each without JavaScript.
  build: {
    rollupOptions: {
      input: {
        home: fileURLToPath(new URL('index.html', import.meta.url)),
        docs: fileURLToPath(new URL('docs/index.html', import.meta.url)),
        ...(PALANTIR_OUT && { palantir: fileURLToPath(new URL('palantir/index.html', import.meta.url)) }),
      },
    },
  },
});
