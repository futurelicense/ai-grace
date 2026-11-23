export const DEFAULT_MODEL = 'Qwen/Qwen2.5-7B-Instruct'

export const BRIEF_FOCUSES = ['Evidence reuse', 'Release blockers', 'Deployment change'] as const
export type BriefFocus = (typeof BRIEF_FOCUSES)[number]

export const BRIEF_TEMPLATES: Record<BriefFocus, string> = {
  'Evidence reuse':
    'Verify service, deployment version, permitted data handling and review dates before relying on a supplier artifact. Request deployment-specific evidence where the scope differs.',
  'Release blockers':
    'Review mandatory gaps, pending material applicability, failed or missing evaluations and unresolved monitoring items. Record a human disposition only after checking the gate.',
  'Deployment change':
    'Review the affected controls against the new deployment version and repeat impacted tests. Retain the earlier decision snapshot for reconstruction.',
}

const TOPIC_TERMS: Record<string, string> = {
  'AI governance': 'artificial intelligence governance',
  'AI acquisition': 'artificial intelligence acquisition',
  'AI privacy': 'artificial intelligence privacy',
}

const SYSTEM_PROMPT = [
  'You are the drafting model for AI-GRACE, an AI assurance workspace.',
  'Rewrite the fixed reviewer instruction into a short brief a human can edit.',
  'You have no authority to decide policy applicability, verify evidence, or authorize a release.',
  'Do not invent controls, citations, evidence results, dates, counts, or approval language.',
  'Use plain sentences. Stay under 140 words.',
].join(' ')

export type ApiEnv = {
  HF_TOKEN?: string
  HUGGINGFACE_HUB_TOKEN?: string
  HF_MODEL?: string
}

export type ApiResult = {
  status: number
  body: Record<string, unknown>
}

const hits = new Map<string, number[]>()

export function resetApiLimits(): void {
  hits.clear()
}

function limited(key: string): boolean {
  const now = Date.now()
  const recent = (hits.get(key) ?? []).filter((stamp) => now - stamp < 60_000)
  if (recent.length >= 30) {
    hits.set(key, recent)
    return true
  }
  recent.push(now)
  hits.set(key, recent)
  return false
}

export function resolveModel(env: ApiEnv): { model: string; valid: boolean } {
  const raw = env.HF_MODEL?.trim()
  if (!raw) return { model: DEFAULT_MODEL, valid: true }
  if (!/^[A-Za-z0-9][A-Za-z0-9_.:/-]{1,160}$/.test(raw)) return { model: raw.slice(0, 80), valid: false }
  return { model: raw, valid: true }
}

export function huggingFaceToken(env: ApiEnv): string {
  return (env.HF_TOKEN || env.HUGGINGFACE_HUB_TOKEN || '').trim()
}

export function buildBriefMessages(focus: BriefFocus) {
  return [
    { role: 'system' as const, content: SYSTEM_PROMPT },
    {
      role: 'user' as const,
      content: `Focus label: ${focus}\n\nFixed instruction:\n${BRIEF_TEMPLATES[focus]}\n\nRewrite that instruction as a reviewer brief. Do not add facts or a decision.`,
    },
  ]
}

function isFocus(value: string): value is BriefFocus {
  return (BRIEF_FOCUSES as readonly string[]).includes(value)
}

function messageText(payload: unknown): string {
  if (!payload || typeof payload !== 'object') return ''
  const choices = (payload as { choices?: unknown }).choices
  if (!Array.isArray(choices) || !choices[0] || typeof choices[0] !== 'object') return ''
  const content = (choices[0] as { message?: { content?: unknown } }).message?.content
  if (typeof content === 'string') return content.trim()
  if (!Array.isArray(content)) return ''
  return content
    .map((part) => {
      if (!part || typeof part !== 'object' || !('text' in part)) return ''
      const text = (part as { text?: unknown }).text
      return typeof text === 'string' ? text : ''
    })
    .join('')
    .trim()
}

function focusFrom(body: unknown): string {
  if (!body || typeof body !== 'object' || !('focus' in body)) return ''
  const focus = (body as { focus?: unknown }).focus
  return typeof focus === 'string' ? focus : ''
}

async function draftBrief(focus: BriefFocus, env: ApiEnv, fetchImpl: typeof fetch): Promise<ApiResult> {
  const { model, valid } = resolveModel(env)
  if (!valid) return { status: 400, body: { error: 'HF_MODEL is not a valid Hugging Face model id.', model } }
  const token = huggingFaceToken(env)
  if (!token) {
    return {
      status: 503,
      body: {
        error: 'Set HF_TOKEN to use the Hugging Face model. The offline template remains available.',
        provider: 'huggingface',
        model,
      },
    }
  }
  const messages = buildBriefMessages(focus)
  let response: Response
  try {
    response = await fetchImpl('https://router.huggingface.co/v1/chat/completions', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ model, messages, max_tokens: 400, temperature: 0.2 }),
      signal: AbortSignal.timeout(45_000),
    })
  } catch {
    return { status: 502, body: { error: 'Hugging Face could not be reached.', provider: 'huggingface', model } }
  }
  if (!response.ok) {
    let detail = `Hugging Face returned ${response.status}.`
    try {
      const payload = (await response.json()) as { error?: { message?: string } | string }
      const message = typeof payload.error === 'string' ? payload.error : payload.error?.message
      if (message) detail = message.slice(0, 300)
    } catch {
      detail = `Hugging Face returned ${response.status}.`
    }
    return { status: 502, body: { error: detail, provider: 'huggingface', model } }
  }
  const brief = messageText(await response.json()).slice(0, 2000)
  if (!brief) return { status: 502, body: { error: 'Hugging Face returned an empty draft.', provider: 'huggingface', model } }
  return { status: 200, body: { brief, provider: 'huggingface', model } }
}

async function searchRegister(topic: string, fetchImpl: typeof fetch): Promise<ApiResult> {
  const term = TOPIC_TERMS[topic]
  if (!term) return { status: 400, body: { error: 'Unknown research topic.' } }
  const endpoint = new URL('https://www.federalregister.gov/api/v1/documents.json')
  endpoint.searchParams.set('per_page', '5')
  endpoint.searchParams.set('order', 'newest')
  endpoint.searchParams.set('conditions[term]', term)
  endpoint.searchParams.append('fields[]', 'title')
  endpoint.searchParams.append('fields[]', 'html_url')
  endpoint.searchParams.append('fields[]', 'publication_date')
  let response: Response
  try {
    response = await fetchImpl(endpoint, { signal: AbortSignal.timeout(20_000) })
  } catch {
    return { status: 502, body: { error: 'Federal Register is unavailable.' } }
  }
  if (!response.ok) return { status: 502, body: { error: 'Federal Register is unavailable.' } }
  let payload: unknown
  try {
    payload = await response.json()
  } catch {
    return { status: 502, body: { error: 'Federal Register is unavailable.' } }
  }
  const results = payload && typeof payload === 'object' ? (payload as { results?: unknown }).results : undefined
  const documents = Array.isArray(results)
    ? results.flatMap((item) => {
        if (!item || typeof item !== 'object') return []
        const document = item as { title?: unknown; html_url?: unknown; publication_date?: unknown }
        if (typeof document.title !== 'string' || typeof document.html_url !== 'string') return []
        return [{ title: document.title, url: document.html_url, date: typeof document.publication_date === 'string' ? document.publication_date : '' }]
      })
    : []
  return { status: 200, body: { documents } }
}

export async function handleApi(
  method: string,
  pathname: string,
  query: URLSearchParams,
  body: unknown,
  env: ApiEnv,
  fetchImpl: typeof fetch = fetch,
): Promise<ApiResult> {
  const path = pathname.replace(/\/$/, '') || '/'
  if (path === '/api/health' && method === 'GET') {
    const { model, valid } = resolveModel(env)
    return { status: 200, body: { provider: 'huggingface', model, modelValid: valid, configured: Boolean(huggingFaceToken(env)), task: 'reviewer-brief' } }
  }
  if (path === '/api/policy' && method === 'GET') {
    if (limited('policy')) return { status: 429, body: { error: 'Too many policy searches. Wait a minute and try again.' } }
    return searchRegister(query.get('topic') ?? '', fetchImpl)
  }
  if (path === '/api/brief' && method === 'POST') {
    if (limited('brief')) return { status: 429, body: { error: 'Too many draft requests. Wait a minute and try again.' } }
    const focus = focusFrom(body)
    if (!isFocus(focus)) return { status: 400, body: { error: 'Unknown review focus.' } }
    return draftBrief(focus, env, fetchImpl)
  }
  if (path === '/api/health' || path === '/api/policy' || path === '/api/brief') {
    return { status: 405, body: { error: 'Method not allowed.' } }
  }
  return { status: 404, body: { error: 'Not found.' } }
}
