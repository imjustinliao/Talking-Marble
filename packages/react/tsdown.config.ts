import { defineConfig } from 'tsdown';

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
});
