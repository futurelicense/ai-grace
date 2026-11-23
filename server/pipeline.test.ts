import { afterEach, describe, expect, it } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Pipeline, classify, normalize, parseCsv } from './pipeline.ts'
import { pipelineApi } from './pipeline-api.ts'

const headers = 'Use Case Name,What problem is the AI intended to solve?,Use Case Topic Area,AI Classification,Stage of Development\r\n'
const csv = headers + 'Assistant,"Summarize records, with retrieval",Administration,Generative AI,Pilot\r\n'
const instances: Pipeline[] = [], folders: string[] = []
const pipeline = (fetcher: typeof fetch) => { const value = new Pipeline(':memory:', fetcher); instances.push(value); return value }
afterEach(() => { instances.splice(0).forEach((value) => value.close()); folders.splice(0).forEach((value) => rmSync(value, { recursive: true, force: true })) })

describe('persistent public data pipeline', () => {
  it('parses CSV quotes, commas, BOM, CRLF and embedded newlines, and rejects malformed quoting', () => {
    expect(parseCsv('\uFEFFname,note\r\n"a","line 1\nline ""2"""\r\n')).toEqual([['name', 'note'], ['a', 'line 1\nline "2"']])
    expect(() => parseCsv('a,"unfinished')).toThrow('Unterminated')
    expect(() => normalize('gsa-inventory', 'name,description\nA,B')).toThrow('schema changed')
  })
  it('normalizes, deduplicates, classifies and preserves original snapshots', async () => {
    const p = pipeline(async () => new Response(csv + 'Assistant,"Summarize records, with retrieval",Administration,Generative AI,Pilot\r\nBad,,,,\r\n'))
    const run = p.start('gsa-inventory'); await p.idle()
    const state = p.state(); expect(state.records).toHaveLength(1)
    expect(state.runs[0]).toMatchObject({ status: 'Succeeded', received: 3, accepted: 1, rejected: 1, duplicates: 1, added: 1 })
    expect(state.records[0].mappings[0].control).toBe('grounding')
    expect(p.snapshot(run.id)?.raw).toContain('Summarize records')
    expect(p.snapshot(run.id)?.sha256).toBe(state.runs[0].snapshotHash)
  })
  it('preserves reviews on unchanged records and reopens changed records with review history intact', async () => {
    let text = csv; const p = pipeline(async () => new Response(text))
    p.start('gsa-inventory'); await p.idle(); const record = p.state().records[0]
    p.review(record.id, 'Relevant', 'Relevant to deployment grounding review.', record.hash)
    p.start('gsa-inventory'); await p.idle(); expect(p.state().records[0].review).toBe('Relevant'); expect(p.state().runs[0].unchanged).toBe(1)
    text = csv.replace('Summarize records', 'Delete personal data'); p.start('gsa-inventory'); await p.idle()
    expect(p.state().runs[0].changed).toBe(1); expect(p.state().records[0].review).toBe('Pending review'); expect(p.state().records[0].history).toHaveLength(1)
    expect(() => p.review(record.id, 'Relevant', 'Stale review', record.hash)).toThrow('changed')
  })
  it('persists records and reviews across process instances', async () => {
    const folder = mkdtempSync(join(tmpdir(), 'ai-grace-test-')); folders.push(folder)
    const path = join(folder, 'pipeline.sqlite'), first = new Pipeline(path, async () => new Response(csv))
    first.start('gsa-inventory'); await first.idle(); const record = first.state().records[0]; first.review(record.id, 'Dismissed', 'Outside current scope.', record.hash); first.close()
    const second = new Pipeline(path); instances.push(second)
    expect(second.state().records[0].review).toBe('Dismissed'); expect(second.snapshot(second.state().runs[0].id)?.raw).toBe(csv)
  })
  it('keeps previous data when an upstream sync or schema validation fails', async () => {
    let text = csv; const p = pipeline(async () => new Response(text))
    p.start('gsa-inventory'); await p.idle(); text = '<html>Blocked</html>'
    p.start('gsa-inventory'); await p.idle(); expect(p.state().runs[0].status).toBe('Failed'); expect(p.state().records).toHaveLength(1)
    expect(p.state().sources[1].lastSuccess).toBeTruthy(); expect(p.state().sources[1].error).toContain('schema changed')
  })
  it('rejects malformed API records while processing valid metadata and safe source links', async () => {
    let requested = ''
    const p = pipeline(async (input) => { requested = String(input); return Response.json({ results: [
      { document_number: '2026-12345', title: 'AI supplier policy', abstract: 'Privacy and retention review', html_url: 'https://www.federalregister.gov/documents/2026/example', publication_date: '2026-11-20', agencies: [{ name: 'Agency' }], type: 'Notice' },
      { document_number: 'bad', title: 'Bad URL', html_url: 'javascript:alert(1)', publication_date: '2026-11-20' },
    ] }) })
    p.start('federal-register'); await p.idle(); expect(new URL(requested).searchParams.get('per_page')).toBe('100')
    expect(p.state().runs[0]).toMatchObject({ accepted: 1, rejected: 1 }); expect(p.state().records[0].attributes.agencies).toBe('Agency')
  })
  it('prevents overlapping syncs, accepts retries, and validates review and API requests', async () => {
    const p = pipeline(async () => new Response(csv))
    expect(pipelineApi(p, 'POST', '/api/pipeline/sync', { source: 'untrusted-url' })?.status).toBe(400)
    expect(pipelineApi(p, 'POST', '/api/pipeline/sync', { source: 'gsa-inventory' })?.status).toBe(202)
    expect(pipelineApi(p, 'POST', '/api/pipeline/sync', { source: 'gsa-inventory' })?.status).toBe(409)
    await p.idle(); const record = p.state().records[0]
    expect(() => p.review(record.id, 'Relevant', '', record.hash)).toThrow('rationale')
    expect(pipelineApi(p, 'POST', '/api/pipeline/review', { id: record.id, disposition: 'Relevant', note: 'Reviewed.', hash: record.hash })?.status).toBe(200)
    expect(classify('AI announcement', 'General information').mappings).toEqual([])
  })
  it('reports all-invalid inputs without discarding existing data', async () => {
    const p = pipeline(async () => new Response(headers + 'Bad,,,,\n'))
    p.start('gsa-inventory'); await p.idle()
    expect(p.state().runs[0]).toMatchObject({ status: 'Failed', received: 1, rejected: 1 }); expect(p.state().records).toHaveLength(0)
  })
})
