import { DELETION_STATES, FLOW_NAMES } from '../domain/catalog.ts'
import { saveFlow, useUi, useWorkspace } from '../state/store.ts'
import { Badge, Card, Field, Form, Grid, NumberInput, PageTitle, SelectInput, Table, TextInput } from '../components/ui.tsx'

export function ProtectionView() {
  const workspace = useWorkspace()
  const { saveCount } = useUi()
  return (
    <>
      <PageTitle
        title="Data protection"
        subtitle="Review data handling from input through deletion. Use fictional records and restricted references in this demo."
      />
      <Card title="Data-flow map">
        <Table
          headers={['Flow', 'Purpose / category', 'Recipient / access owner', 'Retention', 'Deletion']}
          rows={workspace.flows.map((flow) => [
            flow.path,
            <>
              {flow.purpose}
              <br />
              <small>{flow.category}</small>
            </>,
            <>
              {flow.recipient}
              <br />
              <small>{flow.owner}</small>
            </>,
            `${flow.days} days`,
            <Badge key={flow.path} tone={flow.deletion === 'Pending verification' ? 'warn' : 'good'}>{flow.deletion}</Badge>,
          ])}
        />
      </Card>
      <Card title="Update flow">
        <Form formKey={`flow-${saveCount}`} submit="Save flow" onSubmit={saveFlow}>
          <Grid>
            <Field label="Flow">
              <SelectInput name="path" options={FLOW_NAMES.map((path) => ({ value: path, label: path }))} />
            </Field>
            <Field label="Purpose">
              <TextInput name="purpose" defaultValue="Support authorized administrative summaries" maxLength={240} />
            </Field>
            <Field label="Data category">
              <TextInput name="category" defaultValue={workspace.use.handling} />
            </Field>
            <Field label="Recipient">
              <TextInput name="recipient" defaultValue="Internal staff" />
            </Field>
            <Field label="Access owner">
              <TextInput name="owner" defaultValue="Privacy operations" />
            </Field>
            <Field label="Retention days">
              <NumberInput name="days" defaultValue={30} min="0" max="3650" />
            </Field>
            <Field label="Deletion verification">
              <SelectInput name="deletion" options={DELETION_STATES.map((state) => ({ value: state, label: state }))} />
            </Field>
          </Grid>
          <Field label="Verification reference or exception rationale">
            <TextInput name="ref" maxLength={160} />
          </Field>
        </Form>
      </Card>
    </>
  )
}
