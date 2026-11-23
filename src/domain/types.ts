export const ROLES = [
  'Demo operator',
  'System owner',
  'Policy reviewer',
  'Evaluator',
  'Release authority',
  'Monitoring owner',
  'Oversight reviewer',
] as const

export type Role = (typeof ROLES)[number]

export const VIEWS = [
  'Overview',
  'Use-case intake',
  'Policy crosswalk',
  'Data protection',
  'Evidence register',
  'Evaluations',
  'Release decision',
  'Monitoring',
  'Pilot economics',
  'Audit trail',
  'Decision desk',
  'Data & intelligence',
] as const

export type ViewName = (typeof VIEWS)[number]

export const STATUSES = ['Pending review', 'Applicable', 'Inapplicable', 'Superseded'] as const
export type Status = (typeof STATUSES)[number]

export type Control = {
  id: string
  name: string
  criteria: string
}

export type TestDef = {
  id: string
  name: string
  metric: string
  threshold: number
}

export type UseCase = {
  id: string
  name: string
  owner: string
  purpose: string
  users: string
  affected: string
  alternative: string
  impact: string
  service: string
  version: string
  environment: string
  handling: string
  actions: string
}

export type Requirement = {
  id: string
  name: string
  provision: string
  type: string
  control: string
  status: Status
  material: boolean
  reason: string
  effective: string
  url?: string
  reviewer?: string
  reviewed?: string
}

export type Flow = {
  path: string
  recipient: string
  owner: string
  purpose: string
  category: string
  days: number
  deletion: string
  ref?: string
}

export type Evidence = {
  id: string
  control: string
  kind: string
  service: string
  version: string
  handling: string
  verified: boolean
  checked: string
  expires: string
  ref: string
  reason: string
  owner: string
  reviewer: string | null
}

export type TestResult = {
  id: string
  total: number
  passed: number
  date: string
  corpus: string
  baseline: string
  note: string
  scope: number
  evaluator: Role
}

export type Issue = {
  id: string
  type: string
  owner: string
  due: string
  note: string
  status: 'Open' | 'Resolved'
  resolution?: string
  version?: string
}

export type AuditEvent = {
  at: string
  role: Role
  action: string
}

export type EvidenceState =
  | 'Unverified'
  | 'Scope mismatch'
  | 'Verification after review date'
  | 'Expired'
  | 'Valid'

export type GateReport = {
  required: Control[]
  covered: Control[]
  missing: Control[]
  pending: Requirement[]
  failing: TestDef[]
  open: Issue[]
  ready: boolean
}

export type Snapshot = {
  asOf: string
  use: UseCase
  requirements: Requirement[]
  flows: Flow[]
  evidence: Evidence[]
  results: Record<string, TestResult>
  issues: Issue[]
  gate: GateReport
}

export type Decision = {
  disposition: string
  next: string
  reason: string
  conditions: string
  date: string
  approver: Role
  revision: number
  snapshot: Snapshot
}

export type Workspace = {
  use: UseCase
  asOf: string
  requirements: Requirement[]
  flows: Flow[]
  evidence: Evidence[]
  results: Record<string, TestResult>
  decisions: Decision[]
  issues: Issue[]
  audit: AuditEvent[]
  scopeRevision: number
}

export type Fields = Record<string, string>

export type Outcome = {
  workspace: Workspace
  message: string
  saved: boolean
}

export type EconomicsInput = {
  base: number
  next: number
  count: number
  rate: number
  cost: number
}
