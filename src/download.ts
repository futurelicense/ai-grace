import { decisionPackage } from './domain/rules.ts'
import type { Workspace } from './domain/types.ts'

export function downloadDecisionPackage(workspace: Workspace) {
  const payload = JSON.stringify(decisionPackage(workspace), null, 2)
  const href = URL.createObjectURL(new Blob([payload], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = href
  link.download = 'AI-GRACE_AG-001_Decision_Package.json'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(href), 1000)
}
