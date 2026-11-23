import { ACCESS, CONTROLS, TESTS } from './catalog.ts'
import type {
  Decision,
  EconomicsInput,
  Evidence,
  EvidenceState,
  GateReport,
  Role,
  Snapshot,
  TestDef,
  ViewName,
  Workspace,
} from './types.ts'

export function isDemo(role: Role): role is 'Demo operator' {
  return role === 'Demo operator'
}

export function canView(role: Role, view: ViewName): boolean {
  if (isDemo(role)) return true
  if (view === 'Overview' || view === 'Data & intelligence') return true
  return ACCESS[role].includes(view)
}

const ACTION_ROLES = {
  intake: ['System owner'],
  policy: ['Policy reviewer'],
  flow: ['System owner', 'Policy reviewer'],
  evidence: ['System owner', 'Policy reviewer', 'Evaluator'],
  verify: ['Policy reviewer', 'Evaluator'],
  test: ['Evaluator'],
  decision: ['Release authority'],
  clock: ['Monitoring owner', 'Release authority'],
  change: ['Monitoring owner', 'Release authority'],
  resolve: ['Monitoring owner', 'Release authority'],
  reset: [],
} as const

export type ActionName = keyof typeof ACTION_ROLES

export function canAct(role: Role, action: ActionName): boolean {
  if (isDemo(role)) return true
  return (ACTION_ROLES[action] as readonly Role[]).includes(role)
}

export function evidenceState(workspace: Workspace, item: Evidence): EvidenceState {
  if (!item.verified) return 'Unverified'
  const use = workspace.use
  if (item.service !== use.service || item.version !== use.version || item.handling !== use.handling) {
    return 'Scope mismatch'
  }
  if (workspace.asOf < item.checked) return 'Verification after review date'
  if (workspace.asOf > item.expires) return 'Expired'
  return 'Valid'
}

export function testPass(workspace: Workspace, test: TestDef): boolean {
  const result = workspace.results[test.id]
  if (!result || result.total <= 0) return false
  return (
    result.scope === workspace.scopeRevision &&
    result.date <= workspace.asOf &&
    result.passed * 100 >= test.threshold * result.total
  )
}

export function gate(workspace: Workspace): GateReport {
  const required = CONTROLS.filter((control) =>
    workspace.requirements.some((item) => item.control === control.id && item.status === 'Applicable'),
  )
  const covered = required.filter((control) =>
    workspace.evidence.some((item) => item.control === control.id && evidenceState(workspace, item) === 'Valid'),
  )
  const missing = required.filter((control) => !covered.includes(control))
  const pending = workspace.requirements.filter((item) => item.material && item.status === 'Pending review')
  const failing = TESTS.filter((test) => !testPass(workspace, test))
  const open = workspace.issues.filter((item) => item.status === 'Open')
  return {
    required,
    covered,
    missing,
    pending,
    failing,
    open,
    ready: missing.length === 0 && pending.length === 0 && failing.length === 0 && open.length === 0,
  }
}

export function coverageLabel(report: GateReport): string {
  if (report.required.length === 0) return 'N/A'
  return `${((100 * report.covered.length) / report.required.length).toFixed(1)}%`
}

export function blockers(report: GateReport): string[] {
  return [
    ...report.missing.map((control) => `${control.name} evidence open`),
    ...report.pending.map((item) => `${item.id} applicability pending`),
    ...report.failing.map((test) => `${test.name} evaluation open`),
    ...report.open.map((item) => `${item.type} monitoring item open`),
  ]
}

export function snapshot(workspace: Workspace): Snapshot {
  return structuredClone({
    asOf: workspace.asOf,
    use: workspace.use,
    requirements: workspace.requirements,
    flows: workspace.flows,
    evidence: workspace.evidence,
    results: workspace.results,
    issues: workspace.issues,
    gate: gate(workspace),
  })
}

export function latestDecision(workspace: Workspace): Decision | undefined {
  return workspace.decisions[0]
}

export function isAuthorized(workspace: Workspace): boolean {
  const decision = latestDecision(workspace)
  if (!decision) return false
  const authorizing = decision.disposition === 'Authorize pilot' || decision.disposition === 'Authorize with conditions'
  return (
    authorizing &&
    decision.revision === workspace.scopeRevision &&
    decision.next >= workspace.asOf &&
    gate(workspace).ready
  )
}

export function dispositionOptions(ready: boolean): string[] {
  return ready ? ['Authorize pilot', 'Authorize with conditions', 'Defer', 'Decline'] : ['Defer', 'Decline']
}

export function economicsCalc(input: EconomicsInput) {
  const saved = input.base - input.next
  const gross = saved * input.count * input.rate
  return {
    saved,
    gross,
    net: gross - input.cost,
    reduction: input.base > 0 ? (100 * saved) / input.base : null,
    breakEven: saved * input.rate > 0 ? Math.ceil(input.cost / (saved * input.rate)) : null,
  }
}

export function decisionPackage(workspace: Workspace) {
  return {
    framework: 'AI-GRACE',
    synthetic: true,
    drafting: { provider: 'huggingface', authority: 'none' },
    current: snapshot(workspace),
    decision: latestDecision(workspace) ?? null,
  }
}
