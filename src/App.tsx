import { useState } from 'react'
import { Icon } from './components/Icon.tsx'
import { ModelChip } from './components/ModelChip.tsx'
import { ROLES, VIEWS } from './domain/types.ts'
import { canView } from './domain/rules.ts'
import { openView, setRole, useUi, useWorkspace } from './state/store.ts'
import { AuditView } from './views/Audit.tsx'
import { DeskView } from './views/Desk.tsx'
import { EconomicsView } from './views/Economics.tsx'
import { EvaluationsView } from './views/Evaluations.tsx'
import { EvidenceView } from './views/Evidence.tsx'
import { IntakeView } from './views/Intake.tsx'
import { MonitoringView } from './views/Monitoring.tsx'
import { PipelineView } from './views/Pipeline.tsx'
import { OverviewView } from './views/Overview.tsx'
import { PolicyView } from './views/Policy.tsx'
import { ProtectionView } from './views/Protection.tsx'
import { ReleaseView } from './views/Release.tsx'

const PAGES = {
  Overview: OverviewView,
  'Data & intelligence': PipelineView,
  'Use-case intake': IntakeView,
  'Policy crosswalk': PolicyView,
  'Data protection': ProtectionView,
  'Evidence register': EvidenceView,
  Evaluations: EvaluationsView,
  'Release decision': ReleaseView,
  Monitoring: MonitoringView,
  'Pilot economics': EconomicsView,
  'Audit trail': AuditView,
  'Decision desk': DeskView,
} as const

const LABELS: Record<string, string> = { Overview: 'Dashboard', 'Decision desk': 'Research studio' }
const ICONS = ['overview', 'intake', 'policy', 'shield', 'evidence', 'evaluations', 'release', 'monitoring', 'economics', 'audit', 'desk', 'monitoring']
const GROUPS = [{ name: 'WORKSPACE', views: [...VIEWS.slice(0, 2), VIEWS[11]] }, { name: 'ASSURANCE', views: VIEWS.slice(2, 8) }, { name: 'INSIGHTS & TOOLS', views: VIEWS.slice(8, 11) }]

export function App() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const workspace = useWorkspace()
  const ui = useUi()
  const Page = PAGES[ui.page]
  const visible = VIEWS.filter((view) => canView(ui.role, view))

  return (
    <div className="layout">
      <a className="skip" href="#workspace">
        Skip to workspace
      </a>
      <aside className={menuOpen ? 'sidebar is-open' : 'sidebar'}>
        <a className="brand" href="/" aria-label="AI-GRACE home"><span className="logo"><Icon name="shield" size={25} /></span><span>AI-GRACE<span className="brand-caption">ASSURANCE, CONNECTED.</span></span></a>
        <div className="workspace-label"><span className="workspace-avatar">G</span><div>Governance workspace<small>Demo environment</small></div></div>
        <nav aria-label="Workspace">
          {GROUPS.map((group) => {
            const pages = group.views.filter((view) => visible.includes(view))
            return pages.length ? <div className="nav-group" key={group.name}><small>{group.name}</small>{pages.map((view) => <button key={view} type="button" className={view === ui.page ? 'active' : undefined} aria-current={view === ui.page ? 'page' : undefined} onClick={() => { openView(view); setMenuOpen(false) }}><Icon name={ICONS[VIEWS.indexOf(view)]} /><span>{LABELS[view] ?? view}</span></button>)}</div> : null
          })}
        </nav>
        <div className="sidebar-bottom"><Icon name="shield" /><p>Human judgment. Clear evidence.<small>Every decision has a trace.</small></p></div>
      </aside>
      {menuOpen && <button className="sidebar-overlay" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}
      <div className="workspace">
        <header className="topbar">
          <div className="row"><button className="icon-button mobile-menu" aria-label="Open navigation" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}><Icon name="menu" /></button><span className="breadcrumb">Workspace <span>/</span> <strong>{LABELS[ui.page] ?? ui.page}</strong></span></div>
          <div className="topbar-tools">
            <div className="search-wrap"><Icon name="search" size={17} /><input aria-label="Find a workspace page" placeholder="Find a page…" value={search} onFocus={() => setSearchOpen(true)} onChange={(event) => { setSearch(event.target.value); setSearchOpen(true) }} onKeyDown={(event) => { if (event.key === 'Escape') setSearchOpen(false) }} />{searchOpen && <div className="search-results"><div className="search-heading">Workspace pages<button className="icon-button" aria-label="Close search" onClick={() => setSearchOpen(false)}><Icon name="close" size={16} /></button></div>{visible.filter((view) => `${view} ${LABELS[view] ?? ''}`.toLowerCase().includes(search.toLowerCase())).map((view) => <button key={view} onClick={() => { openView(view); setSearch(''); setSearchOpen(false) }}>{LABELS[view] ?? view}</button>)}{!visible.some((view) => `${view} ${LABELS[view] ?? ''}`.toLowerCase().includes(search.toLowerCase())) && <p>No matching pages.</p>}</div>}</div>
            <span className="demo-label">Synthetic demo</span><span className="user-avatar" aria-hidden="true">GR</span>
          </div>
        </header>
        <div className="contextbar"><span>{workspace.use.id} <span className="context-divider">/</span> {workspace.use.version} <span className="context-divider">/</span> Review date {workspace.asOf}</span><label className="inline-field" htmlFor="role">Viewing as<select id="role" value={ui.role} onChange={(event) => setRole(event.target.value as (typeof ROLES)[number])}>{ROLES.map((role) => <option key={role} value={role}>{role}</option>)}</select></label></div>
        <main id="workspace">
          <div id="notice" role="status">{ui.notice && <p>{ui.notice}</p>}</div>
          <Page />
          <footer className="workspace-footer"><span>AI-GRACE · Governance with a clear record</span><ModelChip /></footer>
        </main>
      </div>
    </div>
  )
}
