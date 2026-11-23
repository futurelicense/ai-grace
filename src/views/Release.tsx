import { blockers, canAct, dispositionOptions, gate, isAuthorized, latestDecision } from '../domain/rules.ts'
import { downloadDecisionPackage } from '../download.ts'
import { saveDecision, useUi, useWorkspace } from '../state/store.ts'
import { AltButton, Badge, Card, DateInput, Field, Form, Grid, Note, PageTitle, SelectInput, TextArea, TextInput } from '../components/ui.tsx'

export function ReleaseView() {
  const workspace = useWorkspace()
  const { role, saveCount } = useUi()
  const report = gate(workspace)
  const decision = latestDecision(workspace)
  const open = blockers(report)
  const live = isAuthorized(workspace)
  const nextDefault = workspace.asOf < '2026-12-01' ? '2026-12-01' : workspace.asOf

  return (
    <>
      <PageTitle title="Release decision" subtitle="A designated authority records the decision after reviewing the evidence and exceptions." />
      <Card title="Release gate">
        <p>
          <Badge tone={report.ready ? 'good' : 'warn'}>{report.ready ? 'Ready for human decision' : 'Blocked'}</Badge>
        </p>
        {open.length > 0 ? (
          <ul>
            {open.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        ) : (
          <p>Mandatory evidence, material applicability, required evaluations, and monitoring checks are complete.</p>
        )}
        {decision ? (
          <>
            <p>
              <strong>Latest decision:</strong> {decision.disposition} · {decision.date} · Review due {decision.next}
            </p>
            <p>{decision.reason}</p>
            <p>
              <Badge tone={live ? 'good' : 'warn'}>{live ? 'Authorization current' : 'No current pilot authorization'}</Badge>
            </p>
          </>
        ) : null}
      </Card>
      {canAct(role, 'decision') ? (
        <Card title="Sign a disposition">
          <Form formKey={`decision-${saveCount}-${report.ready}`} submit="Record decision" onSubmit={saveDecision}>
            <Grid>
              <Field label="Disposition">
                <SelectInput
                  name="disposition"
                  options={dispositionOptions(report.ready).map((item) => ({ value: item, label: item }))}
                />
              </Field>
              <Field label="Next review date">
                <DateInput name="next" defaultValue={nextDefault} min={workspace.asOf} />
              </Field>
            </Grid>
            <Field label="Decision rationale">
              <TextArea name="reason" />
            </Field>
            <Field label="Conditions or follow-up">
              <TextInput name="conditions" defaultValue="Staff sign-off on summaries" maxLength={240} />
            </Field>
          </Form>
        </Card>
      ) : (
        <Note>A release authority records the disposition. The gate does not authorize itself.</Note>
      )}
      <Card title="Decision package">
        <p>Download a synthetic JSON package for an independent review of sources, controls, evidence, outcomes, and the signed snapshot. Drafting is labeled as Hugging Face with no decision authority.</p>
        <AltButton onClick={() => downloadDecisionPackage(workspace)}>Download decision package</AltButton>
      </Card>
    </>
  )
}
