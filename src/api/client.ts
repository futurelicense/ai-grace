export type Health = {
  provider: string
  model: string
  modelValid: boolean
  configured: boolean
  task: string
}

export type PolicyDocument = {
  title: string
  url: string
  date: string
}

async function readPayload(response: Response): Promise<Record<string, unknown>> {
  try {
    const payload: unknown = await response.json()
    if (payload && typeof payload === 'object') return payload as Record<string, unknown>
  } catch {
    return {}
  }
  return {}
}

async function request(path: string, init?: RequestInit): Promise<Record<string, unknown>> {
  const response = await fetch(path, { ...init, cache: 'no-store' })
  const payload = await readPayload(response)
  if (!response.ok) {
    const message = typeof payload.error === 'string' ? payload.error : 'Service unavailable.'
    throw new Error(message)
  }
  return payload
}

export async function fetchHealth(signal?: AbortSignal): Promise<Health> {
  const payload = await request('/api/health', { signal })
  return {
    provider: typeof payload.provider === 'string' ? payload.provider : 'huggingface',
    model: typeof payload.model === 'string' ? payload.model : '',
    modelValid: payload.modelValid !== false,
    configured: payload.configured === true,
    task: typeof payload.task === 'string' ? payload.task : 'reviewer-brief',
  }
}

export async function fetchPolicy(topic: string): Promise<PolicyDocument[]> {
  const payload = await request(`/api/policy?topic=${encodeURIComponent(topic)}`)
  if (!Array.isArray(payload.documents)) return []
  return payload.documents.flatMap((item) => {
    if (!item || typeof item !== 'object') return []
    const document = item as { title?: unknown; url?: unknown; date?: unknown }
    if (typeof document.title !== 'string' || typeof document.url !== 'string') return []
    return [{ title: document.title, url: document.url, date: typeof document.date === 'string' ? document.date : '' }]
  })
}

export async function fetchBrief(focus: string): Promise<{ brief: string; model: string; provider: string }> {
  const payload = await request('/api/brief', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ focus }),
  })
  if (typeof payload.brief !== 'string' || !payload.brief.trim()) throw new Error('Hugging Face returned an empty draft.')
  return {
    brief: payload.brief.trim(),
    model: typeof payload.model === 'string' ? payload.model : 'Hugging Face',
    provider: typeof payload.provider === 'string' ? payload.provider : 'huggingface',
  }
}
