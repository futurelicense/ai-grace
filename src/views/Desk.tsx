import { useState } from 'react'
import { fetchBrief, fetchPolicy, type PolicyDocument } from '../api/client.ts'
import { BRIEF_FOCUSES, BRIEF_MODES, BRIEF_TEMPLATES, DESK_LINKS, INVENTORY, POLICY_TOPICS, REUSE_SCENARIOS, SOURCE_MODES } from '../domain/catalog.ts'
import { coverageLabel, evidenceState, gate, isAuthorized } from '../domain/rules.ts'
import type { EvidenceState } from '../domain/types.ts'
import { openView, useWorkspace } from '../state/store.ts'
import { AltButton, Badge, Card, ExternalLink, Field, Form, Grid, Hero, Metric, SelectInput, Table } from '../components/ui.tsx'

type ReuseResult = {
  state: EvidenceState
  id: string
  version: string
  expires: string
  deployment: string
}

type DraftResult = {
  counts: string
  detail: string
  text: string
}

export function DeskView() {
  const workspace = useWorkspace()
  const report = gate(workspace)
  const [comparison, setComparison] = useState<string[][] | null>(null)
  const [searching, setSearching] = useState(false)
  const [searchNote, setSearchNote] = useState('')
  const [documents, setDocuments] = useState<PolicyDocument[]>([])
  const [reuse, setReuse] = useState<ReuseResult | null>(null)
  const [drafting, setDrafting] = useState(false)
  const [draft, setDraft] = useState<DraftResult | null>(null)
  const candidates = workspace.requirements.filter((item) => item.id === 'P-05' || item.id === 'P-06')

  return (
    <>
      <Hero kicker="AI-GRACE · Governance review" title="Research studio">
        <p>Compare a public inventory example, inspect candidate policy sources, test evidence reuse, and assemble a human release decision.</p>
      </Hero>
      <Grid>
        <Metric label="Evidence coverage" value={coverageLabel(report)} detail={`Scoped to ${workspace.use.version}`} />
        <Metric label="Material questions" value={report.pending.length} detail="Require a policy owner" />
        <Metric label="Release gate" value={report.ready ? 'Ready' : 'Blocked'} detail={`${report.failing.length} required evaluations open`} />
      </Grid>
      <Card title="Benchmark the intake against a public inventory">
        <Form
          formKey="desk-inventory"
          submit="Compare with current intake"
          onSubmit={(fields) => {
            const item = INVENTORY.find((entry) => entry.name === fields.name)
            if (!item) return
            setComparison([
              ['Name', item.name, workspace.use.name],
              ['Context', item.topic, workspace.use.environment],
              ['Stage', item.stage, isAuthorized(workspace) ? 'Authorized in demo' : 'Under review'],
              ['Review prompt', item.lesson, 'Record owner, affected people and permitted actions.'],
            ])
          }}
        >
          <Field label="GSA inventory example">
            <SelectInput name="name" options={INVENTORY.map((item) => ({ value: item.name, label: item.name }))} />
          </Field>
        </Form>
        {comparison ? (
          <>
            <Table headers={['Field', 'Public GSA example', 'Current AI-GRACE use case']} rows={comparison} />
            <AltButton onClick={() => openView('Use-case intake')}>Open intake</AltButton>
          </>
        ) : null}
        <p>
          <ExternalLink href={DESK_LINKS[0][1]}>{DESK_LINKS[0][0]}</ExternalLink>
          {' · '}
          <ExternalLink href={DESK_LINKS[1][1]}>{DESK_LINKS[1][0]}</ExternalLink>
        </p>
      </Card>
      <Card title="Discover candidate policy sources">
        <Form
          formKey="desk-policy"
          submit="Find sources"
          onSubmit={(fields) => {
            if (searching) return
            setDocuments([])
            setSearchNote('')
            if (fields.mode !== 'Federal Register via local server') return
            setSearching(true)
            setSearchNote('Searching Federal Register…')
            void fetchPolicy(fields.topic ?? '')
              .then((found) => {
                setDocuments(found)
                setSearchNote(found.length ? `Federal Register returned ${found.length} results.` : 'No results returned.')
              })
              .catch((error: unknown) => {
                const message = error instanceof Error ? error.message : 'Service unavailable.'
                setSearchNote(`${message} Reference cards remain available.`)
              })
              .finally(() => setSearching(false))
          }}
        >
          <Grid>
            <Field label="Research topic">
              <SelectInput name="topic" options={POLICY_TOPICS.map((topic) => ({ value: topic, label: topic }))} />
            </Field>
            <Field label="Source mode">
              <SelectInput name="mode" options={SOURCE_MODES.map((mode) => ({ value: mode, label: mode }))} />
            </Field>
          </Grid>
        </Form>
        <div role="status" aria-busy={searching}>
          <ul>
            {DESK_LINKS.slice(2).map(([label, href]) => (
              <li key={href}>
                <ExternalLink href={href}>{label}</ExternalLink>
              </li>
            ))}
            {candidates.map((item) => (
              <li key={item.id}>
                {item.name} · candidate reference, applicability stays pending until a policy reviewer records it.
              </li>
            ))}
          </ul>
          {searchNote ? <p>{searchNote}</p> : null}
          {documents.length > 0 ? (
            <ul>
              {documents.map((document) => (
                <li key={document.url}>
                  <ExternalLink href={document.url}>{document.title}</ExternalLink>
                  {document.date ? ` · ${document.date}` : ''}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        <p>Discovery results inform research. Applicability stays pending until the policy owner records a determination.</p>
        <AltButton onClick={() => openView('Policy crosswalk')}>Open policy crosswalk</AltButton>
      </Card>
      <Card title="Test evidence portability">
        <Form
          formKey="desk-reuse"
          submit="Run scoped reuse check"
          onSubmit={(fields) => {
            const found = workspace.evidence.find((item) => item.control === 'supplier')
            if (!found) {
              setReuse(null)
              return
            }
            const candidate = { ...found }
            if (fields.scenario === 'Version mismatch') candidate.version = `${workspace.use.version}-different`
            if (fields.scenario === 'Expired evidence') candidate.expires = '1900-01-01'
            setReuse({
              state: evidenceState(workspace, candidate),
              id: candidate.id,
              version: candidate.version,
              expires: candidate.expires,
              deployment: workspace.use.version,
            })
          }}
        >
          <Field label="Scenario">
            <SelectInput name="scenario" options={REUSE_SCENARIOS.map((scenario) => ({ value: scenario, label: scenario }))} />
          </Field>
        </Form>
        <div role="status">
          {reuse ? (
            <p>
              <Badge tone={reuse.state === 'Valid' ? 'good' : 'warn'}>{reuse.state}</Badge> {reuse.id} · artifact scope {reuse.version} · current deployment {reuse.deployment} · artifact expires {reuse.expires}
            </p>
          ) : null}
        </div>
        <p className="row">
          <AltButton onClick={() => openView('Evidence register')}>Open evidence register</AltButton>
          <AltButton onClick={() => openView('Evaluations')}>Open evaluations</AltButton>
        </p>
      </Card>
      <Card title="Draft a reviewer brief">
        <Form
          formKey="desk-brief"
          submit="Draft brief"
          onSubmit={(fields) => {
            const focus = fields.focus ?? ''
            if (!(BRIEF_FOCUSES as readonly string[]).includes(focus) || drafting) return
            const template = BRIEF_TEMPLATES[focus as keyof typeof BRIEF_TEMPLATES]
            const counts = `${report.missing.length} mandatory evidence gaps · ${report.pending.length} pending material questions · ${report.failing.length} evaluation gaps · ${report.open.length} open monitoring items.`
            setDraft({ counts, detail: 'Offline template', text: template })
            if (fields.mode !== 'Live Hugging Face') return
            setDrafting(true)
            setDraft({ counts, detail: 'Requesting Hugging Face draft…', text: '' })
            void fetchBrief(focus)
              .then((result) => {
                setDraft({ counts, detail: `Hugging Face draft · ${result.model}`, text: result.brief })
              })
              .catch((error: unknown) => {
                const message = error instanceof Error ? error.message : 'Service unavailable.'
                setDraft({ counts, detail: `Offline template · ${message}`, text: template })
              })
              .finally(() => setDrafting(false))
          }}
        >
          <Grid>
            <Field label="Review focus">
              <SelectInput name="focus" options={BRIEF_FOCUSES.map((focus) => ({ value: focus, label: focus }))} />
            </Field>
            <Field label="Mode">
              <SelectInput name="mode" defaultValue="Live Hugging Face" options={BRIEF_MODES.map((mode) => ({ value: mode, label: mode }))} />
            </Field>
          </Grid>
        </Form>
        <div role="status" aria-busy={drafting}>
          {draft ? (
            <>
              <p>
                <strong>Current review:</strong> {draft.counts}
              </p>
              <p className="fine muted">{draft.detail}</p>
              {draft.text ? <p className="draft">{draft.text}</p> : null}
            </>
          ) : null}
        </div>
        <p>Hugging Face receives only a fixed focus label. Current gate counts are added in the browser. The draft has no release or applicability authority.</p>
        <AltButton onClick={() => openView('Release decision')}>Open human release decision</AltButton>
      </Card>
    </>
  )
}
