import { useEffect, useState } from 'react'
import { fetchHealth, type Health } from '../api/client.ts'

export function ModelChip() {
  const [health, setHealth] = useState<Health | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    fetchHealth(controller.signal)
      .then((next) => {
        setHealth(next)
        setFailed(false)
      })
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === 'AbortError') return
        setFailed(true)
      })
    return () => controller.abort()
  }, [])

  if (failed) return <span className="chip warn">Hugging Face unavailable</span>
  if (!health) return <span className="chip">Checking Hugging Face…</span>
  const tone = !health.configured || !health.modelValid ? 'chip warn' : 'chip'
  const status = !health.modelValid ? 'Invalid model id' : health.configured ? 'Ready' : 'Token not set'
  return (
    <span className={tone} title="Reviewer drafts only. The model cannot authorize a release.">
      Hugging Face · <code>{health.model}</code> · {status}
    </span>
  )
}
