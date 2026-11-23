import { afterEach, describe, expect, it } from 'vitest'
import { DEFAULT_MODEL, buildBriefMessages, handleApi, resetApiLimits } from './api.ts'

afterEach(() => {
  resetApiLimits()
})

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
}

describe('Hugging Face drafting API', () => {
  it('reports the default model without exposing a token', async () => {
    const health = await handleApi('GET', '/api/health', new URLSearchParams(), undefined, {})
    expect(health.status).toBe(200)
    expect(health.body).toMatchObject({ provider: 'huggingface', model: DEFAULT_MODEL, configured: false, task: 'reviewer-brief' })
  })

  it('falls back when the token is missing', async () => {
    const result = await handleApi('POST', '/api/brief', new URLSearchParams(), { focus: 'Evidence reuse' }, {})
    expect(result.status).toBe(503)
    expect(result.body.provider).toBe('huggingface')
  })

  it('sends only the focus label and fixed instruction', async () => {
    let captured = ''
    let authorization = ''
    const fetchImpl: typeof fetch = async (_input, init) => {
      captured = String(init?.body ?? '')
      authorization = new Headers(init?.headers).get('authorization') ?? ''
      return jsonResponse({ choices: [{ message: { content: 'Check the artifact scope before reuse.' } }] })
    }
    const result = await handleApi(
      'POST',
      '/api/brief',
      new URLSearchParams(),
      { focus: 'Evidence reuse', evidence: 'EV-001 secret supplier file', owner: 'Morgan Ellis' },
      { HF_TOKEN: 'hf_test_token' },
      fetchImpl,
    )
    expect(result.status).toBe(200)
    expect(result.body).toMatchObject({ brief: 'Check the artifact scope before reuse.', model: DEFAULT_MODEL, provider: 'huggingface' })
    expect(authorization).toBe('Bearer hf_test_token')
    expect(captured).toContain('Focus label: Evidence reuse')
    expect(captured).toContain('Verify service, deployment version')
    expect(captured).not.toContain('EV-001')
    expect(captured).not.toContain('secret')
    expect(captured).not.toContain('Morgan Ellis')
    expect(captured).not.toContain('hf_test_token')
    expect(JSON.stringify(buildBriefMessages('Release blockers'))).not.toContain('AG-001')
  })

  it('rejects an unknown focus and an invalid model id', async () => {
    expect((await handleApi('POST', '/api/brief', new URLSearchParams(), { focus: 'Approve it' }, { HF_TOKEN: 'hf_test_token' })).status).toBe(400)
    const invalid = await handleApi('POST', '/api/brief', new URLSearchParams(), { focus: 'Deployment change' }, { HF_TOKEN: 'hf_test_token', HF_MODEL: 'not a model' })
    expect(invalid.status).toBe(400)
  })

  it('searches Federal Register with the mapped topic', async () => {
    let address = ''
    const fetchImpl: typeof fetch = async (input) => {
      address = String(input)
      return jsonResponse({
        results: [{ title: 'AI Governance Notice', html_url: 'https://www.federalregister.gov/documents/example', publication_date: '2026-11-01' }],
      })
    }
    const result = await handleApi('GET', '/api/policy', new URLSearchParams({ topic: 'AI governance' }), undefined, {}, fetchImpl)
    expect(result.status).toBe(200)
    expect(new URL(address).searchParams.get('conditions[term]')).toBe('artificial intelligence governance')
    expect(result.body.documents).toEqual([
      { title: 'AI Governance Notice', url: 'https://www.federalregister.gov/documents/example', date: '2026-11-01' },
    ])
  })
})
