import { canAct } from '../domain/rules.ts'
import { resetDemo, useUi, useWorkspace } from '../state/store.ts'
import { Card, PageTitle, Table } from '../components/ui.tsx'

export function AuditView() {
  const workspace = useWorkspace()
  const { role } = useUi()
  return (
    <>
      <PageTitle title="Audit trail" subtitle="Review activity and prior decision snapshots." />
      <Card title="Decisions">
        <Table
          headers={['Date', 'Deployment', 'Disposition', 'Approver', 'Rationale']}
          rows={workspace.decisions.map((decision) => [
            decision.date,
            decision.snapshot.use.version,
            decision.disposition,
            decision.approver,
            decision.reason,
          ])}
        />
      </Card>
      <Card title="Activity">
        <Table
          headers={['Timestamp', 'Role', 'Action']}
          rows={workspace.audit.map((event) => [event.at, event.role, event.action])}
        />
      </Card>
      {canAct(role, 'reset') ? (
        <button
          className="btn alt"
          type="button"
          onClick={() => {
            if (window.confirm('Reset synthetic workspace changes?')) resetDemo()
          }}
        >
          Reset demo data
        </button>
      ) : null}
    </>
  )
}
