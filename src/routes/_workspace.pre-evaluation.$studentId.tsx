import { createFileRoute, redirect } from '@tanstack/react-router'
import AdminPageShell from '../components/AdminPageShell'
import PreEvaluationEditor from '../components/PreEvaluationEditor'

export const Route = createFileRoute('/_workspace/pre-evaluation/$studentId')({
  beforeLoad: () => {
    if (typeof window !== 'undefined' && !localStorage.getItem('staff-session')) {
      throw redirect({ to: '/admin/login' })
    }
  },
  component: EvaluationPage,
})

function EvaluationPage() {
  const { studentId } = Route.useParams()
  return <AdminPageShell>
    <section className="workspace-content space-y-5">
      <PreEvaluationEditor key={studentId} studentId={studentId} />
    </section>
  </AdminPageShell>
}
