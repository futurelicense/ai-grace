import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { resolve, extname, sep } from 'node:path'
import { Pipeline } from './pipeline.ts'
import { pipelineApi } from './pipeline-api.ts'
import { handleApi } from './api.ts'

try { process.loadEnvFile() } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error }
const root = resolve('dist'), pipeline = new Pipeline(resolve(process.env.AI_GRACE_DATA_DIR || '.data', 'pipeline.sqlite'))
const types: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' }
const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url ?? '/', 'http://localhost')
    if (url.pathname.startsWith('/api/')) {
      response.setHeader('content-type', 'application/json; charset=utf-8'); response.setHeader('cache-control', 'no-store')
      if (request.method === 'POST' && request.headers.origin && request.headers.origin !== `http://${request.headers.host}`) { response.statusCode = 403; response.end(JSON.stringify({ error: 'Cross-origin writes are not allowed.' })); return }
      let body: unknown; let size = 0; const chunks: Buffer[] = []
      for await (const chunk of request) { const buffer = Buffer.from(chunk); size += buffer.length; if (size > 8192) { response.statusCode = 413; response.end(JSON.stringify({ error: 'Request body is too large.' })); return }; chunks.push(buffer) }
      if (chunks.length) body = JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown
      const result = pipelineApi(pipeline, request.method ?? 'GET', url.pathname, body) ?? await handleApi(request.method ?? 'GET', url.pathname, url.searchParams, body, process.env)
      response.statusCode = result.status; response.end(JSON.stringify(result.body)); return
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') { response.statusCode = 405; response.end(); return }
    let path = resolve(root, '.' + decodeURIComponent(url.pathname))
    if (!path.startsWith(root + sep) && path !== root) { response.statusCode = 403; response.end(); return }
    try { if (!(await stat(path)).isFile()) path = resolve(root, 'index.html') } catch { if (extname(path)) { response.statusCode = 404; response.end(); return }; path = resolve(root, 'index.html') }
    response.setHeader('content-type', `${types[extname(path)] ?? 'application/octet-stream'}; charset=utf-8`)
    response.end(request.method === 'HEAD' ? undefined : await readFile(path))
  } catch { response.statusCode = 400; response.end(JSON.stringify({ error: 'Request could not be processed.' })) }
})
const port = Number(process.env.PORT || 4187)
server.listen(port, '127.0.0.1', () => console.log(`AI-GRACE listening at http://127.0.0.1:${port}`))
function shutdown() { server.close(() => { void pipeline.idle().finally(() => { pipeline.close(); process.exit(0) }) }) }
process.on('SIGINT', shutdown); process.on('SIGTERM', shutdown)
