import { createFileRoute, Link, redirect } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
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
      <header className="workspace-heading flex-wrap gap-3">
        <h1>Pre-Evaluation</h1>
        <Link className="ui-button" to="/students" search={{ evaluation: 'pre' }}>
          <ArrowLeft size={16} aria-hidden="true" /> Back to Pre-Evaluation list
        </Link>
      </header>
      <PreEvaluationEditor key={studentId} studentId={studentId} />
    </section>
  </AdminPageShell>
}
