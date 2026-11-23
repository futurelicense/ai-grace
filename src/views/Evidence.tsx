import { CONTROLS, EVIDENCE_KINDS, VERIFICATION_STATES, controlName } from '../domain/catalog.ts'
import { canAct, coverageLabel, evidenceState, gate } from '../domain/rules.ts'
import { saveEvidence, useUi, useWorkspace, verifyEvidence } from '../state/store.ts'
import { Badge, Card, Field, Form, Grid, Note, PageTitle, SelectInput, Table, TextArea, TextInput, DateInput, Track } from '../components/ui.tsx'

export function EvidenceView() {
  const workspace = useWorkspace()
  const { role, saveCount } = useUi()
  const report = gate(workspace)
  const unverified = workspace.evidence.filter((item) => !item.verified)
  const canVerify = canAct(role, 'verify')
  const verification = canVerify ? VERIFICATION_STATES : (['Unverified'] as const)
  const width = report.required.length === 0 ? 0 : (100 * report.covered.length) / report.required.length

  return (
    <>
      <PageTitle title="Evidence register" subtitle="Check the service, deployment version, data handling, review window, and verification status." />
      <Card title="Control coverage">
        <p>
          <strong>{coverageLabel(report)}</strong> · {report.covered.length} of {report.required.length} applicable controls on {workspace.asOf}
        </p>
        <Track value={width} />
        <Table
          headers={['Control', 'Required evidence', 'Result']}
          rows={report.required.map((control) => {
            const covered = report.covered.includes(control)
            return [control.name, control.criteria, <Badge key={control.id} tone={covered ? 'good' : 'warn'}>{covered ? 'Covered' : 'Open'}</Badge>]
          })}
        />
      </Card>
      <Card title="Registered artifacts">
        <Table
          headers={['Artifact', 'Control / type', 'Scope', 'Review window', 'State', 'Verification']}
          rows={workspace.evidence.map((item) => {
            const state = evidenceState(workspace, item)
            return [
              <>
                {item.id}
                <br />
                <small>{item.ref}</small>
              </>,
              <>
                {controlName(item.control)}
                <br />
                <small>{item.kind}</small>
              </>,
              `${item.service} · ${item.version} · ${item.handling}`,
              `${item.checked} to ${item.expires}`,
              <Badge key={item.id} tone={state === 'Valid' ? 'good' : 'warn'}>{state}</Badge>,
              <>
                {item.reviewer || item.owner}
                <br />
                <small>{item.reason}</small>
              </>,
            ]
          })}
        />
      </Card>
      {canAct(role, 'evidence') ? (
        <Card title="Register evidence">
          <Form formKey={`evidence-${saveCount}`} submit="Register evidence" onSubmit={saveEvidence}>
            <Grid>
              <Field label="Control">
                <SelectInput name="control" options={CONTROLS.map((control) => ({ value: control.id, label: control.name }))} />
              </Field>
              <Field label="Artifact type">
                <SelectInput name="kind" options={EVIDENCE_KINDS.map((kind) => ({ value: kind, label: kind }))} />
              </Field>
              <Field label="Service">
                <TextInput name="service" defaultValue={workspace.use.service} />
              </Field>
              <Field label="Version">
                <TextInput name="version" defaultValue={workspace.use.version} maxLength={80} />
              </Field>
              <Field label="Data handling">
                <TextInput name="handling" defaultValue={workspace.use.handling} />
              </Field>
              <Field label="Verified or recorded on">
                <DateInput name="checked" defaultValue={workspace.asOf} />
              </Field>
              <Field label="Expiry">
                <DateInput name="expires" defaultValue="2026-12-21" />
              </Field>
              <Field label="Restricted reference">
                <TextInput name="ref" maxLength={160} />
              </Field>
              <Field label="Verification">
                <SelectInput name="verified" options={verification.map((state) => ({ value: state, label: state }))} />
              </Field>
            </Grid>
            <Field label="Scope or reuse rationale">
              <TextArea name="reason" />
            </Field>
          </Form>
        </Card>
      ) : (
        <Note>Evidence is registered by the system owner, a policy reviewer, or an evaluator.</Note>
      )}
      {canVerify && unverified.length > 0 ? (
        <Card title="Verify registered evidence">
          <Form formKey={`verify-${saveCount}`} submit="Verify evidence" onSubmit={verifyEvidence}>
            <Field label="Artifact">
              <SelectInput name="id" options={unverified.map((item) => ({ value: item.id, label: item.id }))} />
            </Field>
            <Field label="Verification or reuse rationale">
              <TextArea name="reason" />
            </Field>
          </Form>
        </Card>
      ) : null}
    </>
  )
}
