import { economicsCalc } from '../domain/rules.ts'
import { parseEconomics, usd } from '../format.ts'
import { notify, saveEconomics, useUi } from '../state/store.ts'
import { Card, Field, Form, Grid, Metric, PageTitle, Table } from '../components/ui.tsx'

export function EconomicsView() {
  const { economics, saveCount } = useUi()
  const result = economicsCalc(economics)
  return (
    <>
      <PageTitle title="Pilot economics" subtitle="Compare staff effort alongside decision traceability and privacy findings." />
      <Grid>
        <Metric
          label="Hours saved / review"
          value={result.saved.toFixed(1)}
          detail={result.reduction === null ? 'No positive baseline' : `${result.reduction.toFixed(1)}% change from baseline`}
        />
        <Metric label="Gross staff-time value" value={usd(result.gross)} detail="Work capacity estimate" />
        <Metric label="Modeled net value" value={usd(result.net)} detail="After implementation and operating costs" />
        <Metric label="Break-even volume" value={result.breakEven ?? 'N/A'} detail="Completed reviews" />
      </Grid>
      <Card title="Sensitivity assumptions">
        <Form
          formKey={`economics-${saveCount}`}
          submit="Recalculate"
          onSubmit={(fields) => {
            const parsed = parseEconomics(fields)
            if (!parsed) {
              notify('Enter non-negative numbers within the allowed range.')
              return
            }
            saveEconomics(parsed)
          }}
        >
          <Grid>
            <Field label="Baseline hours / review">
              <input name="base" type="number" required min="0" max="10000000" step="0.01" defaultValue={economics.base} />
            </Field>
            <Field label="New hours / review">
              <input name="next" type="number" required min="0" max="10000000" step="0.01" defaultValue={economics.next} />
            </Field>
            <Field label="Review volume">
              <input name="count" type="number" required min="0" max="10000000" step="1" defaultValue={economics.count} />
            </Field>
            <Field label="Staff cost / hour (USD)">
              <input name="rate" type="number" required min="0" max="10000000" step="0.01" defaultValue={economics.rate} />
            </Field>
            <Field label="Program cost (USD)">
              <input name="cost" type="number" required min="0" max="10000000" step="0.01" defaultValue={economics.cost} />
            </Field>
          </Grid>
        </Form>
        <Table
          headers={['Hours saved per review', 'Gross value', 'Net value']}
          rows={[1, 2.5, 4].map((hours) => [
            hours.toFixed(1),
            usd(hours * economics.count * economics.rate),
            usd(hours * economics.count * economics.rate - economics.cost),
          ])}
        />
      </Card>
      <Card title="Comparative evaluation">
        <ol>
          <li>Reconstruct completed reviews to establish baseline effort and evidence gaps.</li>
          <li>Run a shadow comparison and reconcile differences.</li>
          <li>Pilot on bounded internal use cases and compare with a matched or staggered group.</li>
          <li>Track staff-hours, independently reproducible decisions, and material findings before and after release.</li>
        </ol>
      </Card>
    </>
  )
}
