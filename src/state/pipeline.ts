import { useEffect, useState } from 'react'
import { fetchPipeline } from '../api/pipeline.ts'
import type { PipelineState } from '../domain/pipeline.ts'

export function usePipeline() {
  const [state, setState] = useState<PipelineState | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let cancelled = false, timer: ReturnType<typeof setTimeout>
    const refresh = async () => {
      try { const next = await fetchPipeline(); if (!cancelled) { setState(next); setError('') } }
      catch (error) { if (!cancelled) setError(error instanceof Error ? error.message : 'Pipeline unavailable.') }
      if (!cancelled) timer = setTimeout(() => { void refresh() }, 2000)
    }
    void refresh()
    return () => { cancelled = true; clearTimeout(timer) }
  }, [])
  return { state, error }
}
