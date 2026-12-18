import { createFileRoute, Link, redirect } from '@tanstack/react-router'
import { ClipboardList } from 'lucide-react'
import AdminPageShell from '../components/AdminPageShell'
import { PreAdmissionForm } from '../components/PreAdmissionForm'

export const Route = createFileRoute('/_workspace/pre-admissions/new')({
  beforeLoad: () => {
    if (typeof window !== 'undefined' && !localStorage.getItem('staff-session')) throw redirect({ to: '/admin/login' })
  },
  component: AddPreAdmission,
})

function AddPreAdmission() {
  return <AdminPageShell>
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Add pre admission</h1>
        <Link to="/pre-admissions" search={{}} className="ui-button"><ClipboardList size={17} /> Pre admission list</Link>
      </header>
      <PreAdmissionForm />
    </div>
  </AdminPageShell>
}
