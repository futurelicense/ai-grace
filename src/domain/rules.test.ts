import { describe, expect, it } from 'vitest'
import { seed } from './catalog.ts'
import { canView, economicsCalc, evidenceState } from './rules.ts'

describe('evidence state', () => {
  const workspace = seed()
  const item = workspace.evidence[0]!

  it('checks verification before scope, review date, and expiry', () => {
    expect(evidenceState(workspace, item)).toBe('Valid')
    expect(evidenceState(workspace, { ...item, verified: false, expires: '1900-01-01' })).toBe('Unverified')
    expect(evidenceState(workspace, { ...item, version: 'v9', expires: '1900-01-01' })).toBe('Scope mismatch')
    expect(evidenceState({ ...workspace, asOf: '2026-10-31' }, item)).toBe('Verification after review date')
    expect(evidenceState({ ...workspace, asOf: '2026-12-01' }, item)).toBe('Valid')
    expect(evidenceState({ ...workspace, asOf: '2026-12-02' }, item)).toBe('Expired')
  })
})

describe('access', () => {
  it('keeps the decision desk with the demo operator and shares overview', () => {
    expect(canView('Demo operator', 'Decision desk')).toBe(true)
    expect(canView('Oversight reviewer', 'Decision desk')).toBe(false)
    expect(canView('Oversight reviewer', 'Overview')).toBe(true)
    expect(canView('Evaluator', 'Use-case intake')).toBe(false)
    expect(canView('System owner', 'Data protection')).toBe(true)
    expect(canView('Release authority', 'Monitoring')).toBe(true)
    expect(canView('Monitoring owner', 'Release decision')).toBe(false)
    expect(canView('Policy reviewer', 'Pilot economics')).toBe(false)
  })
})

describe('pilot economics', () => {
  it('calculates the seeded staff-time comparison', () => {
    const result = economicsCalc({ base: 12, next: 9.5, count: 120, rate: 70, cost: 15000 })
    expect(result.saved).toBe(2.5)
    expect(result.gross).toBe(21000)
    expect(result.net).toBe(6000)
    expect(result.breakEven).toBe(86)
    expect(result.reduction).toBeCloseTo(20.833, 2)
  })
})
