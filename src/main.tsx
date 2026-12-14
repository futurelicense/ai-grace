import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { Landing } from './Landing.tsx'
const App = lazy(() => import('./App.tsx').then((module) => ({ default: module.App })))
const workspaceRoute = /^\/(workspace|app|dashboard)(\/|$)/.test(window.location.pathname)
document.title = workspaceRoute ? 'AI-GRACE · Governance Workspace' : 'AI-GRACE · From evidence to clear decisions'
import './styles.css'

const root = document.getElementById('root')
if (!root) throw new Error('Root element missing')

createRoot(root).render(
  <StrictMode>
    {workspaceRoute ? <Suspense fallback={<p role="status" style={{ padding: 32 }}>Opening governance workspace…</p>}><App /></Suspense> : <Landing />}
  </StrictMode>,
)
