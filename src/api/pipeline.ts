import type { PipelineState } from '../domain/pipeline.ts'

async function api(path: string, body?: unknown) {
  const response = await fetch(`/api/pipeline${path}`, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' })
  const payload = await response.json() as Record<string, unknown>
  if (!response.ok) throw new Error(typeof payload.error === 'string' ? payload.error : 'Pipeline service is unavailable.')
  return payload
}
export async function fetchPipeline(): Promise<PipelineState> { return await api('') as unknown as PipelineState }
export async function syncSource(source: string) { await api('/sync', { source }) }
export async function reviewRecord(id: string, disposition: string, note: string, hash: string) { await api('/review', { id, disposition, note, hash }) }
export async function downloadSnapshot(id: string) { downloadJson(await api(`/snapshots/${id}`), `source-snapshot-${id}.json`) }
export function downloadJson(value: unknown, filename: string) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }))
  const link = document.createElement('a'); link.href = url; link.download = filename; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000)
}
