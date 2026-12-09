// Packages the Vite build and the stateless API into Vercel's Build Output API layout.
import { cp, mkdir, rm, writeFile } from 'node:fs/promises'
import { build } from 'rolldown'

const out = '.vercel/output'
await rm(out, { recursive: true, force: true })
await mkdir(`${out}/functions/api.func`, { recursive: true })
await cp('dist', `${out}/static`, { recursive: true })

await build({
  input: 'server/vercel.ts',
  platform: 'node',
  output: { file: `${out}/functions/api.func/index.mjs`, format: 'esm' },
})
await writeFile(
  `${out}/functions/api.func/.vc-config.json`,
  JSON.stringify({ runtime: 'nodejs22.x', handler: 'index.mjs', launcherType: 'Nodejs', maxDuration: 60 }, null, 2),
)
await writeFile(`${out}/functions/api.func/package.json`, JSON.stringify({ type: 'module' }))

await writeFile(
  `${out}/config.json`,
  JSON.stringify(
    {
      version: 3,
      routes: [
        { src: '^/api(?:/.*)?$', dest: '/api' },
        { handle: 'filesystem' },
        { src: '^/assets/.*$', status: 404 },
        { src: '^/.*$', dest: '/index.html' },
      ],
    },
    null,
    2,
  ),
)
console.log('Vercel output written to .vercel/output')
