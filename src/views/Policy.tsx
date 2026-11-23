import { controlName } from '../domain/catalog.ts'
import { canAct } from '../domain/rules.ts'
import { STATUSES } from '../domain/types.ts'
import { savePolicy, useUi, useWorkspace } from '../state/store.ts'
import { Badge, Card, ExternalLink, Field, Form, Grid, Note, PageTitle, SelectInput, Table, TextArea } from '../components/ui.tsx'

export function PolicyView() {
  const workspace = useWorkspace()
  const { role, saveCount } = useUi()
  const editable = canAct(role, 'policy')
  return (
    <>
      <PageTitle title="Policy crosswalk" subtitle="Confirm each requirement individually and preserve the source and rationale." />
      <Card title="Requirements">
        <Table
          headers={['Source / provision', 'Authority', 'Control', 'Applicability', 'Rationale']}
          rows={workspace.requirements.map((item) => [
            <>
              {item.url ? <ExternalLink href={item.url}>{item.name}</ExternalLink> : item.name}
              <br />
              <small>
                {item.id} · {item.provision}
                {item.effective ? ` · Effective ${item.effective}` : ''}
              </small>
            </>,
            item.type,
            controlName(item.control),
            <Badge key={item.id} tone={item.material && item.status === 'Pending review' ? 'warn' : undefined}>{item.status}</Badge>,
            <>
              {item.reason}
              {item.reviewer ? (
                <>
                  <br />
                  <small>
                    {item.reviewer} · {item.reviewed}
                  </small>
                </>
              ) : null}
            </>,
          ])}
        />
      </Card>
      {editable ? (
        <Card title="Record applicability">
          <Form formKey={`policy-${saveCount}`} submit="Save determination" onSubmit={savePolicy}>
            <Grid>
              <Field label="Requirement">
                <SelectInput
                  name="id"
                  options={workspace.requirements.map((item) => ({ value: item.id, label: item.name }))}
                />
              </Field>
              <Field label="Determination">
                <SelectInput name="status" options={STATUSES.map((status) => ({ value: status, label: status }))} />
              </Field>
            </Grid>
            <Field label="Rationale or superseding reference">
              <TextArea name="reason" />
            </Field>
          </Form>
        </Card>
      ) : (
        <Note>A policy reviewer records applicability.</Note>
      )}
    </>
  )
}
