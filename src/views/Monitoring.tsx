import { CHANGE_TYPES } from '../domain/catalog.ts'
import { saveChange, saveClock, saveResolution, useUi, useWorkspace } from '../state/store.ts'
import { Badge, Card, DateInput, Field, Form, Grid, PageTitle, SelectInput, Table, TextArea, TextInput } from '../components/ui.tsx'

export function MonitoringView() {
  const workspace = useWorkspace()
  const { saveCount } = useUi()
  const open = workspace.issues.filter((item) => item.status === 'Open')
  return (
    <>
      <PageTitle title="Monitoring and reassessment" subtitle="Log changes, assign ownership, and document the response." />
      <Card title="Review clock">
        <p className="muted">The as-of date is the review clock. Evidence expiry, evaluation dates, and the authorization window are read against it.</p>
        <Form formKey={`clock-${saveCount}`} submit="Set as-of date" onSubmit={saveClock}>
          <Field label="Simulated as-of date">
            <DateInput name="asOf" defaultValue={workspace.asOf} />
          </Field>
        </Form>
      </Card>
      <Card title="Change and exception log">
        <Table
          headers={['Event', 'Owner / due', 'Detail', 'Status']}
          rows={workspace.issues.map((item) => [
            <>
              {item.id}
              <br />
              {item.type}
            </>,
            <>
              {item.owner}
              <br />
              {item.due}
            </>,
            <>
              {item.note}
              {item.resolution ? (
                <>
                  <br />
                  <small>{item.resolution}</small>
                </>
              ) : null}
            </>,
            <Badge key={item.id} tone={item.status === 'Open' ? 'warn' : 'good'}>{item.status}</Badge>,
          ])}
        />
      </Card>
      <Card title="Record change or exception">
        <Form formKey={`change-${saveCount}`} submit="Open reassessment" onSubmit={saveChange}>
          <Grid>
            <Field label="Trigger">
              <SelectInput name="type" options={CHANGE_TYPES.map((type) => ({ value: type, label: type }))} />
            </Field>
            <Field label="New version, if applicable">
              <input name="version" placeholder="v2" maxLength={80} />
            </Field>
            <Field label="Owner">
              <TextInput name="owner" defaultValue="Monitoring owner" />
            </Field>
            <Field label="Review due date">
              <DateInput name="due" defaultValue={workspace.asOf} />
            </Field>
          </Grid>
          <Field label="Impact and scope">
            <TextArea name="note" />
          </Field>
        </Form>
      </Card>
      {open.length > 0 ? (
        <Card title="Resolve monitoring item">
          <Form formKey={`resolve-${saveCount}`} submit="Record resolution" onSubmit={saveResolution}>
            <Field label="Item">
              <SelectInput name="id" options={open.map((item) => ({ value: item.id, label: item.id }))} />
            </Field>
            <Field label="Resolution and affected evidence">
              <TextArea name="reason" />
            </Field>
          </Form>
        </Card>
      ) : null}
    </>
  )
}
