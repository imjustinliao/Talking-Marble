import { readdirSync, readFileSync } from 'node:fs';
import { defineConfig } from 'tsdown';

/**
 * The files that hold React components say so, for frameworks with server components (Next.js): without it, using the
 * marble straight in a page fails the build. Only those files, so `palettes`, `states` and the rest stay plain data there.
 */
const COMPONENTS = /\/src\/(TalkingMarble\.tsx|palantir\/index\.ts)$/;

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    element: 'src/element.ts',
    // Editions are their own entry points: the main one ships none of their code.
    palantir: 'src/palantir/index.ts',
    'palantir-element': 'src/palantir/element.ts',
  },
  format: 'esm',
  dts: true,
  platform: 'browser',
  deps: { neverBundle: ['react', 'react/jsx-runtime'] },
  outputOptions: { banner: chunk => (chunk.fileName.endsWith('.js') && chunk.moduleIds.some(id => COMPONENTS.test(id)) ? '"use client";' : '') },
  onSuccess() {
    const marked = readdirSync('dist').filter(f => f.endsWith('.js') && /^["']use client["']/.test(readFileSync(`dist/${f}`, 'utf8')));
    if (marked.length !== 2 || !marked.includes('palantir.js') || marked.includes('index.js')) throw new Error(`"use client" belongs on the two component files, found on: ${marked.join(', ') || 'none'}`);
  },
});
