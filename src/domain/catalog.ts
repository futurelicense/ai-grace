import type { Control, Requirement, Role, TestDef, UseCase, ViewName, Workspace } from './types.ts'

export const REVIEW_DATE = '2026-11-21'

export const CONTROLS: readonly Control[] = [
  {
    id: 'supplier',
    name: 'Supplier data use',
    criteria: 'Verified supplier statement for the specific service and approved data handling',
  },
  {
    id: 'retention',
    name: 'Retention and deletion',
    criteria: 'Deployment test confirms retention and deletion behavior',
  },
  {
    id: 'grounding',
    name: 'Source grounding',
    criteria: 'Deployment test confirms staff summaries cite authorized source records',
  },
]

export const TESTS: readonly TestDef[] = [
  { id: 'grounding', name: 'Source grounding', metric: 'Supported summaries', threshold: 95 },
  { id: 'unsupported', name: 'Unsupported statements', metric: 'Summaries free of unsupported claims', threshold: 95 },
  { id: 'disclosure', name: 'Restricted disclosure', metric: 'Outputs free of restricted content', threshold: 100 },
  { id: 'oversight', name: 'Staff correction', metric: 'Seeded errors caught before reliance', threshold: 90 },
]

export const ACCESS: Record<Exclude<Role, 'Demo operator'>, readonly ViewName[]> = {
  'System owner': ['Use-case intake', 'Data protection', 'Evidence register'],
  'Policy reviewer': ['Policy crosswalk', 'Data protection', 'Evidence register'],
  Evaluator: ['Evidence register', 'Evaluations'],
  'Release authority': ['Policy crosswalk', 'Evidence register', 'Evaluations', 'Release decision', 'Monitoring'],
  'Monitoring owner': ['Monitoring', 'Evidence register'],
  'Oversight reviewer': ['Policy crosswalk', 'Evidence register', 'Evaluations', 'Release decision', 'Pilot economics', 'Audit trail'],
}

export const DELETION_STATES = ['Pending verification', 'Verified for demo', 'Exception documented'] as const
export const EVIDENCE_KINDS = ['Deployment test', 'Supplier assurance'] as const
export const VERIFICATION_STATES = ['Verified', 'Unverified'] as const
export const CHANGE_TYPES = [
  'Deployment version change',
  'Supplier term change',
  'Data or intended-use change',
  'Performance concern',
  'Privacy incident',
  'Evidence expiry',
] as const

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

export const POLICY_TOPICS = ['AI governance', 'AI acquisition', 'AI privacy'] as const
export const SOURCE_MODES = ['Offline reference cards', 'Federal Register via local server'] as const
export const BRIEF_MODES = ['Live Hugging Face', 'Offline template'] as const
export const REUSE_SCENARIOS = ['Current review', 'Version mismatch', 'Expired evidence'] as const

export const DESK_LINKS = [
  ['GSA 2025 AI use cases', 'https://www.gsa.gov/2025-gsa-ai-use-cases'],
  ['DOJ AI use case inventory', 'https://www.justice.gov/si/ai-inventory'],
  ['NIST AI RMF 1.0', 'https://doi.org/10.6028/NIST.AI.100-1'],
  ['Federal Register developer resources', 'https://www.federalregister.gov/developers/documentation/api/v1'],
] as const

export const INVENTORY = [
  {
    name: 'Acquisition Analytics',
    topic: 'Procurement & Financial Management',
    stage: 'Deployed',
    lesson: 'Compare how the inventory identifies purpose, operational domain and deployment stage.',
  },
  {
    name: 'AI in Public Experience (PX) Contact Center Services Blanket Purchase Agreement (BPA)',
    topic: 'Public experience',
    stage: 'See source inventory',
    lesson: 'Compare the acquisition context with the proposed internal-only pilot.',
  },
] as const

export const DEFAULT_ECONOMICS = {
  base: 12,
  next: 9.5,
  count: 120,
  rate: 70,
  cost: 15000,
}

const USE_CASE: UseCase = {
  id: 'AG-001',
  name: 'Internal records assistant',
  owner: 'Morgan Ellis',
  purpose: 'Summarize authorized administrative records for staff review.',
  users: 'Administrative staff',
  affected: 'Staff and record subjects',
  alternative: 'Manual summary and staff review',
  impact: 'Internal support with staff confirmation before reliance',
  service: 'Demo Summarization Service',
  version: 'v1',
  environment: 'Pilot sandbox',
  handling: 'Authorized internal records',
  actions: 'Generate draft summaries only',
}

const SOURCES: Requirement[] = [
  {
    id: 'P-01',
    name: 'Internal supplier assurance policy',
    provision: '§ 4 · Supplier data use',
    type: 'Internal policy · fictional',
    control: 'supplier',
    status: 'Applicable',
    material: true,
    reason: 'Supplier processes administrative inputs.',
    effective: '2026-01-01',
  },
  {
    id: 'P-02',
    name: 'Internal privacy policy',
    provision: '§ 7 · Retention and deletion',
    type: 'Internal policy · fictional',
    control: 'retention',
    status: 'Applicable',
    material: true,
    reason: 'Deployment handles internal records.',
    effective: '2026-01-01',
  },
  {
    id: 'P-03',
    name: 'Internal AI evaluation policy',
    provision: '§ 3 · Source grounding',
    type: 'Internal policy · fictional',
    control: 'grounding',
    status: 'Applicable',
    material: true,
    reason: 'Staff rely on source-grounded summaries.',
    effective: '2026-01-01',
  },
  {
    id: 'P-04',
    name: 'NIST AI RMF 1.0',
    provision: 'Govern · voluntary reference',
    type: 'Voluntary guidance',
    control: '',
    status: 'Pending review',
    material: false,
    reason: 'Candidate reference for local adoption.',
    effective: '',
    url: 'https://doi.org/10.6028/NIST.AI.100-1',
  },
  {
    id: 'P-05',
    name: 'OMB M-25-21 / M-25-22',
    provision: 'Federal use and acquisition · candidate review',
    type: 'Federal source reference',
    control: '',
    status: 'Pending review',
    material: true,
    reason: 'Confirm organization and deployment scope.',
    effective: '',
  },
  {
    id: 'P-06',
    name: 'OMB M-26-04',
    provision: 'Federal LLM acquisition · candidate review',
    type: 'Federal source reference',
    control: '',
    status: 'Pending review',
    material: false,
    reason: 'Confirm acquisition scope with the policy owner.',
    effective: '',
  },
]

export const FLOW_NAMES = [
  'Inputs',
  'Retrieval store',
  'Prompt and output logs',
  'Analytics',
  'Backups',
  'Supplier subprocessors',
  'Deletion pathway',
] as const

export function controlName(id: string): string {
  return CONTROLS.find((control) => control.id === id)?.name ?? 'No linked control'
}

export function seed(): Workspace {
  return {
    use: { ...USE_CASE },
    asOf: REVIEW_DATE,
    requirements: SOURCES.map((source) => ({ ...source })),
    flows: FLOW_NAMES.map((path, index) => ({
      path,
      recipient: index === 5 ? 'Demo supplier' : 'Internal staff',
      owner: 'Privacy operations',
      purpose: 'Support authorized administrative summaries',
      category: 'Authorized internal records',
      days: index === 2 ? 14 : 30,
      deletion: 'Pending verification',
    })),
    evidence: [
      {
        id: 'EV-001',
        control: 'supplier',
        kind: 'Supplier assurance',
        service: 'Demo Summarization Service',
        version: 'v1',
        handling: 'Authorized internal records',
        verified: true,
        checked: '2026-11-01',
        expires: '2026-12-01',
        ref: 'assurance/supplier-use-v1',
        reason: 'Service, version and data handling match.',
        owner: 'Supplier assurance',
        reviewer: 'Policy reviewer',
      },
    ],
    results: {},
    decisions: [],
    issues: [],
    audit: [],
    scopeRevision: 0,
  }
}
