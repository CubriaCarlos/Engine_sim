import { readdirSync } from 'node:fs';
import { build } from 'esbuild';
import { defineConfig } from 'vitest/config';
import { viteSingleFile } from 'vite-plugin-singlefile';

/** Each folder in there is one engine, named by its id. */
const engines = readdirSync('src/engines', { withFileTypes: true }).filter((f) => f.isDirectory()).map((f) => f.name);

const ID = 'virtual:synth-worklet';

/** Bundles the audio worklet to a string so the finished page is one file that opens from disk. */
const worklet = {
  name: 'synth-worklet',
  resolveId: (id: string) => (id === ID ? `\0${ID}` : null),
  async load(id: string) {
    if (id !== `\0${ID}`) return null;
    const out = await build({ entryPoints: ['src/audio/worklet.ts'], bundle: true, write: false, format: 'iife', minify: true });
    return `export default ${JSON.stringify(out.outputFiles[0].text)}`;
  },
};

export default defineConfig({
  plugins: [worklet, viteSingleFile()],
  build: { chunkSizeWarningLimit: 4000 },
  test: {
    testTimeout: 30000,
    // Every engine is a run of its own, so they go side by side. `npm test -- --project vfr800` picks one.
    projects: engines.map((id) => ({ extends: true, test: { name: id, env: { ENGINE: id } } })),
  },
});
