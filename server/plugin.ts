import type { IncomingMessage, ServerResponse } from 'node:http'
import { resolve } from 'node:path'
import { Pipeline } from './pipeline.ts'
import { pipelineApi } from './pipeline-api.ts'
import { loadEnv, type Plugin } from 'vite'
import { handleApi, type ApiEnv } from './api.ts'

type Next = (error?: unknown) => void

function envFrom(raw: Record<string, string>): ApiEnv {
  return {
    HF_TOKEN: raw.HF_TOKEN,
    HUGGINGFACE_HUB_TOKEN: raw.HUGGINGFACE_HUB_TOKEN,
    HF_MODEL: raw.HF_MODEL,
  }
}

async function readBody(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    size += buffer.length
    if (size > 8192) throw new Error('Request body is too large.')
    chunks.push(buffer)
  }
  const text = Buffer.concat(chunks).toString('utf8').trim()
  if (!text) return {}
  return JSON.parse(text) as unknown
}

function attach(register: (handler: (request: IncomingMessage, response: ServerResponse, next: Next) => void) => void, env: ApiEnv, pipeline: Pipeline) {
  register((request, response, next) => {
    const url = new URL(request.url ?? '/', 'http://127.0.0.1')
    if (!url.pathname.startsWith('/api/')) {
      next()
      return
    }
    void (async () => {
      try {
        if (request.method === 'POST' && request.headers.origin && request.headers.origin !== `http://${request.headers.host}`) { response.statusCode = 403; response.end(JSON.stringify({ error: 'Cross-origin writes are not allowed.' })); return }
        const body = request.method === 'POST' ? await readBody(request) : undefined
        const result = pipelineApi(pipeline, request.method ?? 'GET', url.pathname, body) ?? await handleApi(request.method ?? 'GET', url.pathname, url.searchParams, body, env)
        response.statusCode = result.status
        response.setHeader('content-type', 'application/json; charset=utf-8')
        response.setHeader('cache-control', 'no-store')
        response.end(JSON.stringify(result.body))
      } catch {
        if (!response.headersSent) {
          response.statusCode = 400
          response.setHeader('content-type', 'application/json; charset=utf-8')
          response.end(JSON.stringify({ error: 'Request could not be read.' }))
        }
      }
    })()
  })
}

export function apiPlugin(): Plugin {
  const mount = (mode: string, root: string, use: Parameters<typeof attach>[0]) => {
    const pipeline = new Pipeline(resolve(root, '.data/pipeline.sqlite'))
    attach(use, envFrom(loadEnv(mode, root, '')), pipeline)
  }
  return {
    name: 'ai-grace-api',
    configureServer(server) {
      mount(server.config.mode, server.config.root, (handler) => server.middlewares.use(handler))
    },
    configurePreviewServer(server) {
      mount(server.config.mode, server.config.root, (handler) => server.middlewares.use(handler))
    },
  }
}
