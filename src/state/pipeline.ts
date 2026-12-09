import { useEffect, useState } from 'react'
import { pipeline } from '../api/pipeline.ts'
import { STATE_KEY } from '../domain/pipeline-engine.ts'
import type { PipelineState } from '../domain/pipeline.ts'

export function usePipeline() {
  const [state, setState] = useState<PipelineState | null>(() => pipeline.state())
  useEffect(() => {
    const refresh = () => setState(pipeline.state())
    const onStorage = (event: StorageEvent) => { if (event.key === null || event.key === STATE_KEY) refresh() }
    const unsubscribe = pipeline.subscribe(refresh)
    window.addEventListener('storage', onStorage)
    return () => { unsubscribe(); window.removeEventListener('storage', onStorage) }
  }, [])
  return { state, error: '' }
}
