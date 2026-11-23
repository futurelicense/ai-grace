import { createHash, randomUUID } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import type { PipelineRecord, PipelineRun, PipelineSource, PipelineState, SourceId } from '../src/domain/pipeline.ts'

export const SOURCES: PipelineSource[] = [
  { id: 'federal-register', name: 'Federal Register', kind: 'API', url: 'https://www.federalregister.gov/api/v1/documents.json', description: 'Latest 100 search results for artificial intelligence. Metadata and abstracts; not full legal text.' },
  { id: 'gsa-inventory', name: 'GSA AI use case inventory · 2025', kind: 'CSV dataset', url: 'https://www.gsa.gov/system/files/GSA-AI-use-case-inventory-2025.csv', description: 'Full published 2025 GSA inventory CSV. Public use cases are research references, not deployment evidence.' },
]
const digest = (value: string) => createHash('sha256').update(value).digest('hex')
const string = (value: unknown) => typeof value === 'string' ? value.trim() : ''
const object = (value: unknown): Record<string, unknown> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
const date = (value: unknown) => /^\d{4}-\d{2}-\d{2}$/.test(string(value)) && !Number.isNaN(Date.parse(string(value))) && new Date(string(value)).toISOString().slice(0, 10) === string(value) ? string(value) : ''
const safeUrl = (value: unknown, host: string) => { try { const url = new URL(string(value)); return url.protocol === 'https:' && url.hostname === host ? url.href : '' } catch { return '' } }

export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = [], field = '', quoted = false, closed = false
  const input = text.replace(/^\uFEFF/, '')
  for (let i = 0; i < input.length; i++) {
    const char = input[i]
    if (quoted) {
      if (char === '"') { if (input[i + 1] === '"') { field += '"'; i++ } else { quoted = false; closed = true } }
      else field += char
    } else if (char === '"') {
      if (field || closed) throw new Error('Malformed CSV quote.')
      quoted = true
    } else if (char === ',' || char === '\n' || char === '\r') {
      row.push(field.trim()); field = ''; closed = false
      if (char !== ',') { if (char === '\r' && input[i + 1] === '\n') i++; if (row.some(Boolean)) rows.push(row); row = [] }
    } else { if (closed && char.trim()) throw new Error('Unexpected content after CSV quote.'); if (!closed) field += char }
  }
  if (quoted) throw new Error('Unterminated CSV field.')
  if (field || closed || row.length) { row.push(field.trim()); if (row.some(Boolean)) rows.push(row) }
  return rows
}

export function classify(title: string, description: string) {
  const text = `${title} ${description}`
  const mappings: PipelineRecord['mappings'] = []
  const topics: string[] = []
  for (const [topic, expression, control] of [
    ['Data retention', /\b(retention|deletion|delete|retain)\b/i, 'retention'],
    ['Supplier assurance', /\b(supplier|vendor|procurement|acquisition|contracting)\b/i, 'supplier'],
    ['Source grounding', /\b(grounding|retrieval|rag|citations?|summari[sz]\w*)\b/i, 'grounding'],
    ['Privacy', /\b(privacy|personal data|identity|biometric)\b/i, ''],
    ['Human oversight', /\b(human|oversight|staff review)\b/i, ''],
  ] as const) {
    const match = expression.exec(text)
    if (match) { topics.push(topic); if (control) mappings.push({ control, reason: `Keyword rule v1 matched “${match[0]}” in title/description. Candidate mapping only.` }) }
  }
  return { topics, mappings }
}

type Candidate = { sourceKey: string; title: string; description: string; url: string; published: string; attributes: Record<string, string> }
export function normalize(source: SourceId, text: string): { candidates: Candidate[]; received: number; issues: string[] } {
  const candidates: Candidate[] = [], issues: string[] = []
  if (source === 'gsa-inventory') {
    const [headers, ...rows] = parseCsv(text)
    const expected = ['Use Case Name', 'What problem is the AI intended to solve?', 'Use Case Topic Area', 'AI Classification', 'Stage of Development']
    if (!headers || !expected.every((name) => headers.includes(name))) throw new Error('GSA CSV schema changed: required columns are missing.')
    rows.forEach((row, index) => {
      const get = (name: string) => row[headers.indexOf(name)] ?? ''
      const title = get(expected[0]), description = get(expected[1])
      if (row.length !== headers.length || !title || !description) { issues.push(`CSV row ${index + 2}: missing required values or column count mismatch.`); return }
      candidates.push({ sourceKey: title.toLowerCase(), title, description, url: 'https://www.gsa.gov/2025-gsa-ai-use-cases', published: '', attributes: Object.fromEntries(headers.map((name, i) => [name, row[i] ?? ''])) })
    })
    return { candidates, received: rows.length, issues }
  }
  const payload = object(JSON.parse(text))
  if (!Array.isArray(payload.results)) throw new Error('Federal Register response is missing results.')
  payload.results.forEach((raw, index) => {
    const item = object(raw), title = string(item.title), sourceKey = string(item.document_number), url = safeUrl(item.html_url, 'www.federalregister.gov'), published = date(item.publication_date)
    if (!title || !sourceKey || !url || !published) { issues.push(`API record ${index + 1}: missing title, document number, valid source URL, or publication date.`); return }
    candidates.push({ sourceKey, title, description: string(item.abstract), url, published, attributes: { document_number: sourceKey, type: string(item.type), agencies: Array.isArray(item.agencies) ? item.agencies.map((agency) => string(object(agency).name)).filter(Boolean).join(', ') : '' } })
  })
  return { candidates, received: payload.results.length, issues }
}

async function download(url: URL, fetchImpl: typeof fetch): Promise<string> {
  const response = await fetchImpl(url, { signal: AbortSignal.timeout(45_000), headers: { accept: 'application/json, text/csv', 'user-agent': 'AI-GRACE/1.0 public-source-sync' } })
  if (!response.ok) throw new Error(`Source returned HTTP ${response.status}. Retry the sync when the source is available.`)
  if (!response.body) throw new Error('Source returned an empty body.')
  const reader = response.body.getReader(), chunks: Uint8Array[] = []; let size = 0
  try { while (true) { const { done, value } = await reader.read(); if (done) break; size += value.byteLength; if (size > 5_000_000) throw new Error('Source exceeds the 5 MB ingestion limit.'); chunks.push(value) } } finally { await reader.cancel().catch(() => {}) }
  return Buffer.concat(chunks).toString('utf8')
}

export class Pipeline {
  private db: DatabaseSync
  private jobs = new Set<Promise<void>>()
  private fetchImpl: typeof fetch
  constructor(path: string, fetchImpl: typeof fetch = fetch) {
    this.fetchImpl = fetchImpl
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })
    this.db = new DatabaseSync(path)
    this.db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS state (id INTEGER PRIMARY KEY, payload TEXT NOT NULL); CREATE TABLE IF NOT EXISTS snapshots (id TEXT PRIMARY KEY, payload TEXT NOT NULL);')
    const state = this.state()
    for (const run of state.runs) if (run.status === 'Running') { run.status = 'Failed'; run.stage = 'Interrupted'; run.error = 'Server restarted during sync. Retry this source.'; run.finished = new Date().toISOString() }
    this.save(state)
  }
  state(): PipelineState {
    const row = this.db.prepare('SELECT payload FROM state WHERE id=1').get() as { payload: string } | undefined
    return row ? JSON.parse(row.payload) as PipelineState : { sources: structuredClone(SOURCES), runs: [], records: [] }
  }
  private save(state: PipelineState) { this.db.prepare('INSERT INTO state VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload').run(JSON.stringify(state)) }
  snapshot(id: string) { const row = this.db.prepare('SELECT payload FROM snapshots WHERE id=?').get(id) as { payload: string } | undefined; return row ? JSON.parse(row.payload) as Record<string, unknown> : null }
  start(sourceId: string): PipelineRun {
    const state = this.state(), source = state.sources.find((item) => item.id === sourceId)
    if (!source) throw new Error('Unknown source.')
    if (state.runs.some((run) => run.status === 'Running')) throw new Error('A sync is already running. Wait for it to finish.')
    const run: PipelineRun = { id: randomUUID(), source: source.id, started: new Date().toISOString(), status: 'Running', stage: 'Fetching source', received: 0, accepted: 0, rejected: 0, duplicates: 0, added: 0, changed: 0, unchanged: 0, issues: [], scope: source.description }
    source.lastAttempt = run.started; state.runs.unshift(run); this.save(state)
    const job = this.execute(run.id).finally(() => this.jobs.delete(job)); this.jobs.add(job)
    return run
  }
  async idle() { await Promise.all(this.jobs) }
  private async execute(id: string) {
    try {
      const initial = this.state(), run = initial.runs.find((item) => item.id === id)!, source = initial.sources.find((item) => item.id === run.source)!
      const url = new URL(source.url)
      if (source.id === 'federal-register') { url.searchParams.set('per_page', '100'); url.searchParams.set('order', 'newest'); url.searchParams.set('conditions[term]', '"artificial intelligence"'); for (const field of ['document_number', 'title', 'abstract', 'html_url', 'publication_date', 'type', 'agencies']) url.searchParams.append('fields[]', field) }
      const raw = await download(url, this.fetchImpl)
      const hash = digest(raw)
      this.db.prepare('INSERT INTO snapshots VALUES (?, ?)').run(id, JSON.stringify({ runId: id, source: source.id, url: url.href, retrievedAt: new Date().toISOString(), sha256: hash, raw }))
      let state = this.state(), current = state.runs.find((item) => item.id === id)!
      current.stage = 'Validating and processing'; current.snapshotHash = hash; this.save(state)
      const normalized = normalize(source.id, raw)
      state = this.state(); current = state.runs.find((item) => item.id === id)!
      current.received = normalized.received; current.rejected = normalized.issues.length; current.issues = normalized.issues
      const seen = new Set<string>()
      for (const candidate of normalized.candidates) {
        if (seen.has(candidate.sourceKey)) { current.duplicates++; continue }
        seen.add(candidate.sourceKey); current.accepted++
        const recordId = `${source.id}:${digest(candidate.sourceKey).slice(0, 24)}`, hash = digest(JSON.stringify(candidate)), found = state.records.find((record) => record.id === recordId)
        if (found?.hash === hash) { current.unchanged++; continue }
        const record: PipelineRecord = { ...candidate, ...classify(candidate.title, candidate.description), id: recordId, source: source.id, hash, runId: id, ingestedAt: new Date().toISOString(), review: 'Pending review', history: found?.history ?? [] }
        if (found) { state.records[state.records.indexOf(found)] = record; current.changed++ } else { state.records.push(record); current.added++ }
      }
      if (current.received > 0 && current.accepted === 0) { this.save(state); throw new Error('All source records failed validation. Previous records have been preserved.') }
      current.status = 'Succeeded'; current.stage = 'Complete'; current.finished = new Date().toISOString()
      const latestSource = state.sources.find((item) => item.id === source.id)!; latestSource.lastSuccess = current.finished; delete latestSource.error
      this.save(state)
    } catch (error) {
      const state = this.state(), current = state.runs.find((item) => item.id === id)!
      current.status = 'Failed'; current.stage = 'Failed'; current.error = error instanceof Error ? error.message : 'Sync failed.'; current.finished = new Date().toISOString()
      state.sources.find((source) => source.id === current.source)!.error = current.error; this.save(state)
    }
  }
  review(id: string, disposition: string, note: string, expectedHash: string) {
    if (!['Relevant', 'Dismissed'].includes(disposition) || !note.trim() || note.length > 1000) throw new Error('Choose a disposition and enter a rationale (up to 1,000 characters).')
    const state = this.state(), record = state.records.find((item) => item.id === id)
    if (!record) throw new Error('Record not found.')
    if (record.hash !== expectedHash) throw new Error('This source record changed. Reload it before reviewing.')
    const reviewedAt = new Date().toISOString()
    record.review = disposition as 'Relevant' | 'Dismissed'; record.reviewNote = note.trim(); record.reviewedAt = reviewedAt
    record.history.unshift({ at: reviewedAt, disposition, note: note.trim() }); this.save(state)
    return record
  }
  close() { this.db.close() }
}
