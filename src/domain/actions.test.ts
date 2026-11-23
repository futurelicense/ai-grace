import { describe, expect, it } from 'vitest'
import { applyChange, applyClock, applyDecision, applyEvidence, applyFlow, applyPolicy, applyTest } from './actions.ts'
import { TESTS, seed } from './catalog.ts'
import { coverageLabel, evidenceState, gate, isAuthorized, testPass } from './rules.ts'
import type { Fields, Workspace } from './types.ts'

const evidenceFields = (control: string, verified = 'Verified'): Fields => ({
  control,
  kind: 'Deployment test',
  service: 'Demo Summarization Service',
  version: 'v1',
  handling: 'Authorized internal records',
  checked: '2026-11-21',
  expires: '2026-12-21',
  ref: `${control}-v1`,
  verified,
  reason: 'Deployment test matches v1 and the approved handling.',
})

const testFields = (id: string, passed: string): Fields => ({
  id,
  total: '20',
  passed,
  date: '2026-11-21',
  corpus: 'Synthetic holdout A',
  baseline: 'Manual review',
  note: 'Recorded against the fixed threshold.',
})

describe('release workspace', () => {
  it('walks the example from 33.3% coverage through a pilot and reopens it on v2', () => {
    let workspace = seed()
    expect(coverageLabel(gate(workspace))).toBe('33.3%')
    expect(gate(workspace).pending.map((item) => item.id)).toEqual(['P-05'])

    workspace = saved(applyPolicy(workspace, 'Policy reviewer', {
      id: 'P-05',
      status: 'Applicable',
      reason: 'The simulated organization is in scope for this internal pilot.',
    }))
    expect(workspace.scopeRevision).toBe(1)
    expect(gate(workspace).pending).toHaveLength(0)

    workspace = saved(applyPolicy(workspace, 'Policy reviewer', {
      id: 'P-05',
      status: 'Applicable',
      reason: 'Rationale clarified without a status change.',
    }))
    expect(workspace.scopeRevision).toBe(1)

    for (const control of ['retention', 'grounding']) {
      workspace = saved(applyEvidence(workspace, 'Evaluator', evidenceFields(control)))
    }
    expect(coverageLabel(gate(workspace))).toBe('100.0%')

    for (const test of TESTS) {
      workspace = saved(applyTest(workspace, 'Evaluator', testFields(test.id, '20')))
      expect(testPass(workspace, test)).toBe(true)
    }
    expect(gate(workspace).ready).toBe(true)

    const early = applyDecision(workspace, 'Release authority', {
      disposition: 'Authorize with conditions',
      next: '2026-10-01',
      reason: 'The review date is earlier than the as-of date.',
      conditions: 'Staff sign-off on summaries',
    })
    expect(early.saved).toBe(false)

    workspace = saved(applyDecision(workspace, 'Release authority', {
      disposition: 'Authorize with conditions',
      next: '2026-12-01',
      reason: 'Evidence, applicability, and evaluations are complete for v1.',
      conditions: 'Staff sign-off on summaries',
    }))
    expect(isAuthorized(workspace)).toBe(true)
    const signed = workspace.decisions[0]
    expect(signed?.snapshot.gate.ready).toBe(true)
    expect('decisions' in (signed?.snapshot ?? {})).toBe(false)

    workspace = saved(applyChange(workspace, 'Monitoring owner', {
      type: 'Deployment version change',
      version: 'v2',
      owner: 'Monitoring owner',
      due: '2026-11-21',
      note: 'Supplier shipped v2. Recheck evidence and tests.',
    }))
    expect(workspace.use.version).toBe('v2')
    expect(isAuthorized(workspace)).toBe(false)
    expect(gate(workspace).ready).toBe(false)
    expect(gate(workspace).missing.map((control) => control.id)).toEqual(['supplier', 'retention', 'grounding'])
  })

  it('keeps verification with the roles allowed to verify', () => {
    const registered = saved(applyEvidence(seed(), 'System owner', evidenceFields('retention')))
    expect(registered.evidence.at(-1)?.verified).toBe(false)
    expect(registered.audit[0]?.action).toContain('Unverified')
  })

  it('refuses an authorization while the gate is blocked', () => {
    const outcome = applyDecision(seed(), 'Release authority', {
      disposition: 'Authorize pilot',
      next: '2026-12-01',
      reason: 'The package is not ready.',
      conditions: 'Staff sign-off on summaries',
    })
    expect(outcome).toMatchObject({ saved: false, message: 'Resolve all release blockers first.' })
  })

  it('refuses a role that cannot record the action', () => {
    const outcome = applyPolicy(seed(), 'System owner', {
      id: 'P-05',
      status: 'Applicable',
      reason: 'The system owner cannot make this determination.',
    })
    expect(outcome.saved).toBe(false)
    expect(outcome.workspace.scopeRevision).toBe(0)
  })

  it('requires a different version before reopening the review', () => {
    const outcome = applyChange(seed(), 'Monitoring owner', {
      type: 'Deployment version change',
      version: 'v1',
      owner: 'Monitoring owner',
      due: '2026-11-21',
      note: 'No version change was entered.',
    })
    expect(outcome).toMatchObject({ saved: false, message: 'Enter a different deployment version.' })
  })

  it('reopens the review when a data flow changes', () => {
    const outcome = saved(applyFlow(seed(), 'Policy reviewer', {
      path: 'Inputs',
      purpose: 'Support authorized administrative summaries',
      category: 'Authorized internal records',
      recipient: 'Internal staff',
      owner: 'Privacy operations',
      days: '30',
      deletion: 'Verified for demo',
      ref: 'flow-inputs-v1',
    }))
    expect(outcome.scopeRevision).toBe(1)
    expect(outcome.flows[0]?.deletion).toBe('Verified for demo')
  })

  it('expires evidence from the review clock without treating that clock change as a new scope', () => {
    const workspace = saved(applyClock(seed(), 'Release authority', { asOf: '2026-12-02' }))
    expect(workspace.scopeRevision).toBe(0)
    expect(evidenceState(workspace, workspace.evidence[0]!)).toBe('Expired')
  })

  it('applies the published thresholds', () => {
    const grounding = TESTS.find((test) => test.id === 'grounding')
    const disclosure = TESTS.find((test) => test.id === 'disclosure')
    expect(grounding && disclosure).toBeTruthy()
    if (!grounding || !disclosure) return
    expect(testPass(saved(applyTest(seed(), 'Evaluator', testFields('grounding', '19'))), grounding)).toBe(true)
    expect(testPass(saved(applyTest(seed(), 'Evaluator', testFields('grounding', '18'))), grounding)).toBe(false)
    expect(testPass(saved(applyTest(seed(), 'Evaluator', testFields('disclosure', '19'))), disclosure)).toBe(false)
  })
})

function saved(outcome: { saved: boolean; workspace: Workspace }): Workspace {
  expect(outcome.saved).toBe(true)
  return outcome.workspace
}
