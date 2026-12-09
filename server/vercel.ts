import type { IncomingMessage, ServerResponse } from 'node:http'
import { handleApi } from './api.ts'

// Serverless entry for Vercel. Exposes only the stateless endpoints
// (/api/health, /api/policy, /api/brief). The SQLite ingestion pipeline needs a
// persistent disk, a job worker and authentication, so it is not served here.
export default async function handler(request: IncomingMessage, response: ServerResponse) {
  const send = (status: number, body: Record<string, unknown>) => {
    response.statusCode = status
    response.setHeader('content-type', 'application/json; charset=utf-8')
    response.setHeader('cache-control', 'no-store')
    response.end(JSON.stringify(body))
  }
  try {
    const url = new URL(request.url ?? '/', 'http://localhost')
    const method = request.method ?? 'GET'
    if (url.pathname.startsWith('/api/pipeline')) {
      send(503, { error: 'The data pipeline is not available in the hosted demo. Run AI-GRACE locally to sync public sources.' })
      return
    }
    const origin = request.headers.origin
    if (method === 'POST' && origin && origin !== `https://${request.headers.host}`) {
      send(403, { error: 'Cross-origin writes are not allowed.' })
      return
    }
    let body: unknown
    if (method === 'POST') {
      const chunks: Buffer[] = []
      let size = 0
      for await (const chunk of request) {
        const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
        size += buffer.length
        if (size > 8192) {
          send(413, { error: 'Request body is too large.' })
          return
        }
        chunks.push(buffer)
      }
      const text = Buffer.concat(chunks).toString('utf8').trim()
      body = text ? (JSON.parse(text) as unknown) : {}
    }
    const result = await handleApi(method, url.pathname, url.searchParams, body, process.env)
    send(result.status, result.body)
  } catch {
    send(400, { error: 'Request could not be processed.' })
  }
}
