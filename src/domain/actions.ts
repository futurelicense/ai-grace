import {
  CHANGE_TYPES,
  CONTROLS,
  DELETION_STATES,
  EVIDENCE_KINDS,
  FLOW_NAMES,
  TESTS,
  VERIFICATION_STATES,
  seed,
} from './catalog.ts'
import { canAct, evidenceState, gate, snapshot } from './rules.ts'
import type { Fields, Flow, Outcome, Requirement, Role, Status, UseCase, Workspace } from './types.ts'
import { STATUSES } from './types.ts'

const SCOPE_FIELDS = ['service', 'version', 'environment', 'handling', 'purpose', 'actions', 'users', 'affected'] as const

function fail(workspace: Workspace, message: string): Outcome {
  return { workspace, message, saved: false }
}

function commit(workspace: Workspace, role: Role, action: string): Outcome {
  return {
    workspace: {
      ...workspace,
      audit: [{ at: new Date().toISOString(), role, action }, ...workspace.audit],
    },
    message: action,
    saved: true,
  }
}

function reopen(workspace: Workspace): Workspace {
  return { ...workspace, scopeRevision: workspace.scopeRevision + 1 }
}

function text(fields: Fields, key: string, max: number): { value: string; error: string | null } {
  const value = (fields[key] ?? '').trim()
  if (!value) return { value, error: 'Complete the required fields.' }
  if (value.length > max) return { value, error: 'Shorten the text and try again.' }
  return { value, error: null }
}

function isDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return false
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

function integer(value: string, min: number, max: number): number | null {
  if (!/^\d+$/.test(value)) return null
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) return null
  return parsed
}

function isStatus(value: string): value is Status {
  return (STATUSES as readonly string[]).includes(value)
}

function denied(workspace: Workspace, role: Role, action: Parameters<typeof canAct>[1]): Outcome | null {
  if (canAct(role, action)) return null
  return fail(workspace, 'This role cannot record that action.')
}

export function applyIntake(workspace: Workspace, role: Role, fields: Fields): Outcome {
  const blocked = denied(workspace, role, 'intake')
  if (blocked) return blocked
  const name = text(fields, 'name', 200)
  const owner = text(fields, 'owner', 200)
  const purpose = text(fields, 'purpose', 700)
  const users = text(fields, 'users', 200)
  const affected = text(fields, 'affected', 200)
  const alternative = text(fields, 'alternative', 240)
  const impact = text(fields, 'impact', 240)
  const service = text(fields, 'service', 200)
  const version = text(fields, 'version', 80)
  const environment = text(fields, 'environment', 200)
  const handling = text(fields, 'handling', 200)
  const actions = text(fields, 'actions', 240)
  const parts = [name, owner, purpose, users, affected, alternative, impact, service, version, environment, handling, actions]
  const error = parts.find((part) => part.error)?.error
  if (error) return fail(workspace, error)

  const nextUse: UseCase = {
    id: workspace.use.id,
    name: name.value,
    owner: owner.value,
    purpose: purpose.value,
    users: users.value,
    affected: affected.value,
    alternative: alternative.value,
    impact: impact.value,
    service: service.value,
    version: version.value,
    environment: environment.value,
    handling: handling.value,
    actions: actions.value,
  }
  const changed = SCOPE_FIELDS.some((key) => workspace.use[key] !== nextUse[key])
  let next: Workspace = { ...workspace, use: nextUse }
  if (changed) {
    next = reopen(next)
    next = {
      ...next,
      issues: [
        ...next.issues,
        {
          id: `CH-${next.issues.length + 1}`,
          type: 'Intake scope reassessment',
          owner: nextUse.owner,
          due: workspace.asOf,
          note: 'Deployment context changed. Recheck affected evidence and evaluations.',
          status: 'Open',
        },
      ],
    }
  }
  return commit(next, role, changed ? 'Intake saved; review reopened.' : 'Intake saved.')
}

export function applyPolicy(workspace: Workspace, role: Role, fields: Fields): Outcome {
  const blocked = denied(workspace, role, 'policy')
  if (blocked) return blocked
  const id = (fields.id ?? '').trim()
  const status = (fields.status ?? '').trim()
  const reason = text(fields, 'reason', 700)
  if (reason.error) return fail(workspace, reason.error)
  const current = workspace.requirements.find((item) => item.id === id)
  if (!current || !isStatus(status)) return fail(workspace, 'Choose a valid option.')
  const statusChanged = current.status !== status
  let next: Workspace = {
    ...workspace,
    requirements: workspace.requirements.map((item) =>
      item.id === id ? ({ ...item, status, reason: reason.value, reviewer: role, reviewed: workspace.asOf } satisfies Requirement) : item,
    ),
  }
  if (statusChanged) next = reopen(next)
  return commit(next, role, `${id} applicability recorded.`)
}

export function applyFlow(workspace: Workspace, role: Role, fields: Fields): Outcome {
  const blocked = denied(workspace, role, 'flow')
  if (blocked) return blocked
  const path = (fields.path ?? '').trim()
  const purpose = text(fields, 'purpose', 240)
  const category = text(fields, 'category', 200)
  const recipient = text(fields, 'recipient', 200)
  const owner = text(fields, 'owner', 200)
  const reference = text(fields, 'ref', 160)
  const deletion = (fields.deletion ?? '').trim()
  const days = integer((fields.days ?? '').trim(), 0, 3650)
  const error = [purpose, category, recipient, owner, reference].find((part) => part.error)?.error
  if (error) return fail(workspace, error)
  if (!(FLOW_NAMES as readonly string[]).includes(path) || !(DELETION_STATES as readonly string[]).includes(deletion)) {
    return fail(workspace, 'Choose a valid option.')
  }
  if (days === null) return fail(workspace, 'Enter a whole number of retention days.')
  if (!workspace.flows.some((item) => item.path === path)) return fail(workspace, 'Choose a valid option.')
  const nextFlow: Flow = {
    path,
    purpose: purpose.value,
    category: category.value,
    recipient: recipient.value,
    owner: owner.value,
    days,
    deletion,
    ref: reference.value,
  }
  const next = reopen({
    ...workspace,
    flows: workspace.flows.map((item) => (item.path === path ? nextFlow : item)),
  })
  return commit(next, role, 'Data flow updated; prior evaluations require review.')
}

export function applyEvidence(workspace: Workspace, role: Role, fields: Fields): Outcome {
  const blocked = denied(workspace, role, 'evidence')
  if (blocked) return blocked
  const control = (fields.control ?? '').trim()
  const kind = (fields.kind ?? '').trim()
  const service = text(fields, 'service', 200)
  const version = text(fields, 'version', 80)
  const handling = text(fields, 'handling', 200)
  const checked = (fields.checked ?? '').trim()
  const expires = (fields.expires ?? '').trim()
  const reference = text(fields, 'ref', 160)
  const reason = text(fields, 'reason', 700)
  const verifiedLabel = (fields.verified ?? '').trim()
  const error = [service, version, handling, reference, reason].find((part) => part.error)?.error
  if (error) return fail(workspace, error)
  if (!CONTROLS.some((item) => item.id === control) || !(EVIDENCE_KINDS as readonly string[]).includes(kind)) {
    return fail(workspace, 'Choose a valid option.')
  }
  if (!isDate(checked) || !isDate(expires)) return fail(workspace, 'Complete the required fields.')
  if (expires < checked) return fail(workspace, 'Expiry must be on or after the recorded date.')
  if (!(VERIFICATION_STATES as readonly string[]).includes(verifiedLabel)) return fail(workspace, 'Choose a valid option.')
  const verified = verifiedLabel === 'Verified' && canAct(role, 'verify')
  const item = {
    id: `EV-${String(workspace.evidence.length + 1).padStart(3, '0')}`,
    control,
    kind,
    service: service.value,
    version: version.value,
    handling: handling.value,
    verified,
    checked,
    expires,
    ref: reference.value,
    reason: reason.value,
    owner: role,
    reviewer: verified ? role : null,
  }
  const next: Workspace = { ...workspace, evidence: [...workspace.evidence, item] }
  return commit(next, role, `Evidence registered. ${evidenceState(next, item)}.`)
}

export function applyVerify(workspace: Workspace, role: Role, fields: Fields): Outcome {
  const blocked = denied(workspace, role, 'verify')
  if (blocked) return blocked
  const id = (fields.id ?? '').trim()
  const reason = text(fields, 'reason', 700)
  if (reason.error) return fail(workspace, reason.error)
  const current = workspace.evidence.find((item) => item.id === id && !item.verified)
  if (!current) return fail(workspace, 'Choose a valid option.')
  if (workspace.asOf > current.expires) return fail(workspace, 'This evidence has expired. Register a current artifact.')
  const next: Workspace = {
    ...workspace,
    evidence: workspace.evidence.map((item) =>
      item.id === id ? { ...item, verified: true, checked: workspace.asOf, reason: reason.value, reviewer: role } : item,
    ),
  }
  return commit(next, role, `${id} verified.`)
}

export function applyTest(workspace: Workspace, role: Role, fields: Fields): Outcome {
  const blocked = denied(workspace, role, 'test')
  if (blocked) return blocked
  const id = (fields.id ?? '').trim()
  const total = integer((fields.total ?? '').trim(), 1, 10000)
  const passed = integer((fields.passed ?? '').trim(), 0, 10000)
  const date = (fields.date ?? '').trim()
  const corpus = text(fields, 'corpus', 200)
  const baseline = text(fields, 'baseline', 200)
  const note = text(fields, 'note', 700)
  const error = [corpus, baseline, note].find((part) => part.error)?.error
  if (error) return fail(workspace, error)
  if (!TESTS.some((item) => item.id === id) || total === null || passed === null || passed > total || !isDate(date) || date > workspace.asOf) {
    return fail(workspace, 'Check sample size, passing count, and result date.')
  }
  const next: Workspace = {
    ...workspace,
    results: {
      ...workspace.results,
      [id]: {
        id,
        total,
        passed,
        date,
        corpus: corpus.value,
        baseline: baseline.value,
        note: note.value,
        scope: workspace.scopeRevision,
        evaluator: role,
      },
    },
  }
  return commit(next, role, 'Evaluation recorded.')
}

export function applyDecision(workspace: Workspace, role: Role, fields: Fields): Outcome {
  const blocked = denied(workspace, role, 'decision')
  if (blocked) return blocked
  const disposition = (fields.disposition ?? '').trim()
  const nextReview = (fields.next ?? '').trim()
  const reason = text(fields, 'reason', 700)
  const conditions = text(fields, 'conditions', 240)
  if (reason.error) return fail(workspace, reason.error)
  if (conditions.error) return fail(workspace, conditions.error)
  const ready = gate(workspace).ready
  if (disposition.startsWith('Authorize') && !ready) return fail(workspace, 'Resolve all release blockers first.')
  const allowed = ready
    ? ['Authorize pilot', 'Authorize with conditions', 'Defer', 'Decline']
    : ['Defer', 'Decline']
  if (!allowed.includes(disposition)) return fail(workspace, 'Choose a valid option.')
  if (!isDate(nextReview) || nextReview < workspace.asOf || (disposition === 'Authorize with conditions' && !conditions.value)) {
    return fail(workspace, 'Enter a valid review date and any required conditions.')
  }
  const decision = {
    disposition,
    next: nextReview,
    reason: reason.value,
    conditions: conditions.value,
    date: workspace.asOf,
    approver: role,
    revision: workspace.scopeRevision,
    snapshot: snapshot(workspace),
  }
  return commit({ ...workspace, decisions: [decision, ...workspace.decisions] }, role, `Decision recorded: ${disposition}.`)
}

export function applyClock(workspace: Workspace, role: Role, fields: Fields): Outcome {
  const blocked = denied(workspace, role, 'clock')
  if (blocked) return blocked
  const asOf = (fields.asOf ?? '').trim()
  if (!isDate(asOf)) return fail(workspace, 'Complete the required fields.')
  return commit({ ...workspace, asOf }, role, 'Review date updated.')
}

export function applyChange(workspace: Workspace, role: Role, fields: Fields): Outcome {
  const blocked = denied(workspace, role, 'change')
  if (blocked) return blocked
  const type = (fields.type ?? '').trim()
  const version = (fields.version ?? '').trim()
  const owner = text(fields, 'owner', 200)
  const due = (fields.due ?? '').trim()
  const note = text(fields, 'note', 700)
  if (owner.error) return fail(workspace, owner.error)
  if (note.error) return fail(workspace, note.error)
  if (!(CHANGE_TYPES as readonly string[]).includes(type) || !isDate(due)) return fail(workspace, 'Choose a valid option.')
  if (version.length > 80) return fail(workspace, 'Shorten the text and try again.')
  let use = workspace.use
  if (type === 'Deployment version change') {
    if (!version || version === workspace.use.version) return fail(workspace, 'Enter a different deployment version.')
    use = { ...workspace.use, version }
  }
  const next = reopen({
    ...workspace,
    use,
    issues: [
      ...workspace.issues,
      {
        id: `CH-${workspace.issues.length + 1}`,
        type,
        version,
        owner: owner.value,
        due,
        note: note.value,
        status: 'Open',
      },
    ],
  })
  return commit(next, role, 'Reassessment opened.')
}

export function applyResolve(workspace: Workspace, role: Role, fields: Fields): Outcome {
  const blocked = denied(workspace, role, 'resolve')
  if (blocked) return blocked
  const id = (fields.id ?? '').trim()
  const reason = text(fields, 'reason', 700)
  if (reason.error) return fail(workspace, reason.error)
  const current = workspace.issues.find((item) => item.id === id && item.status === 'Open')
  if (!current) return fail(workspace, 'Choose a valid option.')
  const next: Workspace = {
    ...workspace,
    issues: workspace.issues.map((item) =>
      item.id === id ? { ...item, status: 'Resolved', resolution: reason.value } : item,
    ),
  }
  return commit(next, role, `${id} resolved.`)
}

export function applyReset(workspace: Workspace, role: Role): Outcome {
  const blocked = denied(workspace, role, 'reset')
  if (blocked) return blocked
  return commit(seed(), role, 'Demo reset')
}
