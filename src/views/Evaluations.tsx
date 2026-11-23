import { TESTS } from '../domain/catalog.ts'
import { canAct, testPass } from '../domain/rules.ts'
import { saveTest, useUi, useWorkspace } from '../state/store.ts'
import { Badge, Card, DateInput, Field, Form, Grid, Note, NumberInput, PageTitle, SelectInput, Table, TextArea, TextInput } from '../components/ui.tsx'

export function EvaluationsView() {
  const workspace = useWorkspace()
  const { role, saveCount } = useUi()
  return (
    <>
      <PageTitle title="Evaluations" subtitle="Record synthetic results against fixed acceptance criteria. Thresholds are demo assumptions." />
      <Card title="Required tests">
        <Table
          headers={['Test', 'Measure', 'Threshold', 'Result', 'Gate']}
          rows={TESTS.map((test) => {
            const result = workspace.results[test.id]
            const passed = testPass(workspace, test)
            const label = passed ? 'Pass' : result && result.scope !== workspace.scopeRevision ? 'Retest required' : 'Open'
            return [
              test.name,
              test.metric,
              `${test.threshold}%`,
              result ? `${result.passed}/${result.total} · ${result.date} · ${result.corpus}` : 'Awaiting result',
              <Badge key={test.id} tone={passed ? 'good' : 'warn'}>{label}</Badge>,
            ]
          })}
        />
      </Card>
      {canAct(role, 'test') ? (
        <Card title="Record test result">
          <Form formKey={`test-${saveCount}`} submit="Record result" onSubmit={saveTest}>
            <Grid>
              <Field label="Test">
                <SelectInput name="id" options={TESTS.map((test) => ({ value: test.id, label: test.name }))} />
              </Field>
              <Field label="Sample size">
                <NumberInput name="total" defaultValue={20} min="1" max="10000" />
              </Field>
              <Field label="Passing cases">
                <NumberInput name="passed" defaultValue={20} min="0" max="10000" />
              </Field>
              <Field label="Result date">
                <DateInput name="date" defaultValue={workspace.asOf} max={workspace.asOf} />
              </Field>
              <Field label="Corpus or run reference">
                <TextInput name="corpus" defaultValue="Synthetic holdout A" />
              </Field>
              <Field label="Baseline or comparison">
                <TextInput name="baseline" defaultValue="Manual review" />
              </Field>
            </Grid>
            <Field label="Evaluator note">
              <TextArea name="note" />
            </Field>
          </Form>
        </Card>
      ) : (
        <Note>An evaluator records test results. Thresholds stay fixed for this demo.</Note>
      )}
    </>
  )
}
