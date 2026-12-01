import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

await build({
  absWorkingDir: fileURLToPath(new URL('.', import.meta.url)),
  entryPoints: ['reader.ts'], outfile: 'dist/reader.cjs',
  bundle: true, platform: 'node', target: 'node22', format: 'cjs',
  define: {'console.log':'console.error'}, // MCP reserves stdout for protocol frames.
});
