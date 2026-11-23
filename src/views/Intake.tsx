import { saveIntake, useUi, useWorkspace } from '../state/store.ts'
import { Card, Field, Form, Grid, PageTitle, TextArea, TextInput } from '../components/ui.tsx'

const FIELDS = [
  ['name', 'Use case'],
  ['owner', 'Accountable owner'],
  ['service', 'Supplier service'],
  ['version', 'Deployment version'],
  ['environment', 'Environment'],
  ['handling', 'Data handling'],
  ['users', 'Users'],
  ['affected', 'Affected people'],
  ['actions', 'Permitted actions'],
  ['alternative', 'Alternative workflow'],
  ['impact', 'Impact assessment'],
] as const

export function IntakeView() {
  const workspace = useWorkspace()
  const { saveCount } = useUi()
  const use = workspace.use
  return (
    <>
      <PageTitle title="Use-case intake" subtitle="Describe the deployment and the context a reviewer will assess." />
      <Card title={use.id}>
        <Form formKey={`intake-${saveCount}`} submit="Save intake" onSubmit={saveIntake}>
          <Grid>
            {FIELDS.map(([key, label]) => (
              <Field key={key} label={label}>
                <TextInput name={key} defaultValue={use[key]} maxLength={key === 'version' ? 80 : 240} />
              </Field>
            ))}
          </Grid>
          <Field label="Purpose">
            <TextArea name="purpose" defaultValue={use.purpose} />
          </Field>
        </Form>
      </Card>
    </>
  )
}
