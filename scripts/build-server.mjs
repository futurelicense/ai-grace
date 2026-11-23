import { build } from 'rolldown';
await build({ input: 'server/start.ts', platform: 'node', output: { file: 'dist-server/start.mjs', format: 'esm' } });
