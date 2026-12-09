import type { PipelineState } from '../domain/pipeline.ts'
import { Pipeline, STATE_KEY } from '../domain/pipeline-engine.ts'

// The pipeline runs in this browser. Records, reviews and source snapshots are kept in localStorage.
const memory = new Map<string, string>()
const fallbackStore = { getItem: (key: string) => memory.get(key) ?? null, setItem: (key: string, value: string) => { memory.set(key, value) }, removeItem: (key: string) => { memory.delete(key) } }
function browserStore() { try { localStorage.getItem(STATE_KEY); return localStorage } catch { return fallbackStore } }
export const pipeline = new Pipeline(typeof localStorage === 'undefined' ? fallbackStore : browserStore())

export async function fetchPipeline(): Promise<PipelineState> { return pipeline.state() }
export async function syncSource(source: string) { pipeline.start(source) }
export async function reviewRecord(id: string, disposition: string, note: string, hash: string) { pipeline.review(id, disposition, note, hash) }
export async function downloadSnapshot(id: string) {
  const snapshot = pipeline.snapshot(id)
  if (!snapshot) throw new Error('This snapshot is no longer stored in this browser.')
  downloadJson(snapshot, `source-snapshot-${id}.json`)
}
export function downloadJson(value: unknown, filename: string) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }))
  const link = document.createElement('a'); link.href = url; link.download = filename; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000)
}
