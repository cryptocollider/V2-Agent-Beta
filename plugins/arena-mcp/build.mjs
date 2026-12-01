import { copyFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

await build({
  absWorkingDir: fileURLToPath(new URL('.', import.meta.url)),
  entryPoints: ['reader.ts'], outfile: 'dist/reader.cjs',
  bundle: true, platform: 'node', target: 'node22', format: 'cjs',
  define: {'console.log':'console.error'}, // MCP reserves stdout for protocol frames.
});

await copyFile(new URL('../../assets/public-rc1-20261104/sim_core-0.2.1.wasm',import.meta.url),new URL('dist/agent1-simulator.wasm',import.meta.url));
