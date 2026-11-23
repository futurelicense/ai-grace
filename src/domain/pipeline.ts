export type SourceId = 'federal-register' | 'gsa-inventory'
export type PipelineSource = {
  id: SourceId
  name: string
  kind: 'API' | 'CSV dataset'
  url: string
  description: string
  lastSuccess?: string
  lastAttempt?: string
  error?: string
}
export type PipelineRecord = {
  id: string
  source: SourceId
  sourceKey: string
  title: string
  description: string
  url: string
  published: string
  attributes: Record<string, string>
  hash: string
  runId: string
  ingestedAt: string
  topics: string[]
  mappings: { control: string; reason: string }[]
  review: 'Pending review' | 'Relevant' | 'Dismissed'
  reviewNote?: string
  reviewedAt?: string
  history: { at: string; disposition: string; note: string }[]
}
export type PipelineRun = {
  id: string
  source: SourceId
  started: string
  finished?: string
  status: 'Running' | 'Succeeded' | 'Failed'
  stage: string
  received: number
  accepted: number
  rejected: number
  duplicates: number
  added: number
  changed: number
  unchanged: number
  issues: string[]
  error?: string
  snapshotHash?: string
  scope: string
}
export type PipelineState = {
  sources: PipelineSource[]
  runs: PipelineRun[]
  records: PipelineRecord[]
}
