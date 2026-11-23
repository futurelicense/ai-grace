import { useSyncExternalStore } from 'react'
import {
  applyChange,
  applyClock,
  applyDecision,
  applyEvidence,
  applyFlow,
  applyIntake,
  applyPolicy,
  applyReset,
  applyResolve,
  applyTest,
  applyVerify,
} from '../domain/actions.ts'
import { DEFAULT_ECONOMICS, seed } from '../domain/catalog.ts'
import { canView } from '../domain/rules.ts'
import type { EconomicsInput, Fields, Role, ViewName, Workspace } from '../domain/types.ts'

const STORAGE_KEY = 'ai-grace-workspace-v1'

export type UiState = {
  page: ViewName
  role: Role
  notice: string
  saveCount: number
  economics: EconomicsInput
}

function isWorkspace(value: unknown): value is Workspace {
  if (!value || typeof value !== 'object') return false
  const candidate = value as Partial<Workspace>
  const use = candidate.use
  return Boolean(
    use &&
      typeof use === 'object' &&
      typeof use.id === 'string' &&
      typeof use.service === 'string' &&
      typeof use.version === 'string' &&
      typeof use.handling === 'string' &&
      typeof candidate.asOf === 'string' &&
      Array.isArray(candidate.requirements) &&
      Array.isArray(candidate.flows) &&
      Array.isArray(candidate.evidence) &&
      candidate.results &&
      typeof candidate.results === 'object' &&
      Array.isArray(candidate.decisions) &&
      Array.isArray(candidate.issues) &&
      Array.isArray(candidate.audit) &&
      typeof candidate.scopeRevision === 'number',
  )
}

function loadWorkspace(): Workspace {
  if (typeof localStorage === 'undefined') return seed()
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return seed()
    const parsed: unknown = JSON.parse(raw)
    return isWorkspace(parsed) ? parsed : seed()
  } catch {
    return seed()
  }
}

let workspace = loadWorkspace()
let ui: UiState = {
  page: 'Overview',
  role: 'Demo operator',
  notice: '',
  saveCount: 0,
  economics: { ...DEFAULT_ECONOMICS },
}

const listeners = new Set<() => void>()

function emit() {
  listeners.forEach((listener) => listener())
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace))
  } catch {
    ui = { ...ui, notice: 'This browser could not store the workspace. The latest change is still on screen.' }
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function run(outcome: { workspace: Workspace; message: string; saved: boolean }) {
  if (outcome.saved) {
    workspace = outcome.workspace
    ui = { ...ui, notice: outcome.message, saveCount: ui.saveCount + 1 }
    persist()
  } else {
    ui = { ...ui, notice: outcome.message }
  }
  emit()
}

export function getWorkspace(): Workspace {
  return workspace
}

export function getUi(): UiState {
  return ui
}

export function useWorkspace(): Workspace {
  return useSyncExternalStore(subscribe, getWorkspace, getWorkspace)
}

export function useUi(): UiState {
  return useSyncExternalStore(subscribe, getUi, getUi)
}

export function setRole(role: Role) {
  ui = { ...ui, role, page: 'Overview', notice: '' }
  emit()
}

export function openView(page: ViewName) {
  if (!canView(ui.role, page)) return
  ui = { ...ui, page, notice: '' }
  emit()
}

export function saveIntake(fields: Fields) {
  run(applyIntake(workspace, ui.role, fields))
}

export function savePolicy(fields: Fields) {
  run(applyPolicy(workspace, ui.role, fields))
}

export function saveFlow(fields: Fields) {
  run(applyFlow(workspace, ui.role, fields))
}

export function saveEvidence(fields: Fields) {
  run(applyEvidence(workspace, ui.role, fields))
}

export function verifyEvidence(fields: Fields) {
  run(applyVerify(workspace, ui.role, fields))
}

export function saveTest(fields: Fields) {
  run(applyTest(workspace, ui.role, fields))
}

export function saveDecision(fields: Fields) {
  run(applyDecision(workspace, ui.role, fields))
}

export function saveClock(fields: Fields) {
  run(applyClock(workspace, ui.role, fields))
}

export function saveChange(fields: Fields) {
  run(applyChange(workspace, ui.role, fields))
}

export function saveResolution(fields: Fields) {
  run(applyResolve(workspace, ui.role, fields))
}

export function saveEconomics(economics: EconomicsInput) {
  ui = { ...ui, economics, notice: 'Pilot economics recalculated.' }
  emit()
}

export function notify(message: string) {
  ui = { ...ui, notice: message }
  emit()
}

export function resetDemo() {
  run(applyReset(workspace, ui.role))
}
