import type { Pipeline } from './pipeline.ts'
import type { ApiResult } from './api.ts'

export function pipelineApi(pipeline: Pipeline, method: string, path: string, body: unknown): ApiResult | null {
  if (!path.startsWith('/api/pipeline')) return null
  const fields = body && typeof body === 'object' ? body as Record<string, unknown> : {}
  if (path === '/api/pipeline' && method === 'GET') return { status: 200, body: { ...pipeline.state() } }
  if (path === '/api/pipeline/sync' && method === 'POST') {
    if (typeof fields.source !== 'string') return { status: 400, body: { error: 'Choose a source.' } }
    try { return { status: 202, body: { run: pipeline.start(fields.source) } } } catch (error) { const message = error instanceof Error ? error.message : 'Could not start sync.'; return { status: message.includes('already running') ? 409 : 400, body: { error: message } } }
  }
  if (path === '/api/pipeline/review' && method === 'POST') {
    if (typeof fields.id !== 'string' || typeof fields.disposition !== 'string' || typeof fields.note !== 'string' || typeof fields.hash !== 'string') return { status: 400, body: { error: 'Record, disposition, and rationale are required.' } }
    try { return { status: 200, body: { record: pipeline.review(fields.id, fields.disposition, fields.note, fields.hash) } } } catch (error) { return { status: 400, body: { error: error instanceof Error ? error.message : 'Review failed.' } } }
  }
  const match = /^\/api\/pipeline\/snapshots\/([a-f0-9-]{36})$/.exec(path)
  if (match && method === 'GET') { const snapshot = pipeline.snapshot(match[1]); return snapshot ? { status: 200, body: snapshot } : { status: 404, body: { error: 'Snapshot not found.' } } }
  return { status: 404, body: { error: 'Pipeline endpoint not found.' } }
}
