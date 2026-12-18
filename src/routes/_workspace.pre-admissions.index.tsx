import { useEffect, useState, type FormEvent } from 'react'
import { createFileRoute, Link, redirect } from '@tanstack/react-router'
import { ClipboardList, Plus, Search } from 'lucide-react'
import AdminPageShell from '../components/AdminPageShell'
import { PreAdmissionRecord } from '../components/PreAdmissionForm'
import { Choice, FormError, Modal } from '../components/ui/Controls'
import { useToast } from '../components/ui/AppToasts'
import { admissionBatches, admitApplicationSchema, type PreAdmissionDetails, type PreAdmissionListItem } from '../lib/preAdmission'

export const Route = createFileRoute('/_workspace/pre-admissions/')({
  beforeLoad: () => {
    if (typeof window !== 'undefined' && !localStorage.getItem('staff-session')) throw redirect({ to: '/admin/login' })
  },
  validateSearch: (search: Record<string, unknown>): { saved?: boolean } => search.saved === true ? { saved: true } : {},
  component: PreAdmissionList,
})

function AdmitStudent({ item, onAdmitted }: { item: PreAdmissionListItem; onAdmitted: (batch: string) => void }) {
  const [open, setOpen] = useState(false)
  const [batch, setBatch] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const notify = useToast()

  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    const input = admitApplicationSchema.safeParse({ id: item.id, admissionBatch: batch })
    if (!input.success) { setError('Select an admission batch.'); return }
    setSaving(true)
    setError('')
    try {
      const response = await fetch('/api/pre-admissions', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input.data),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not admit the student.')
      setOpen(false)
      onAdmitted(input.data.admissionBatch)
      notify('Student admitted')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not admit the student.')
    } finally {
      setSaving(false)
    }
  }

  return <Modal open={open} onOpenChange={next => {
    if (saving) return
    if (next) { setBatch(''); setError('') }
    setOpen(next)
  }} title="Admit student" description={'Choose an admission batch to create a student record for ' + item.fullName + '.'}
    trigger={<button type="button" className="ui-button ui-primary" aria-label={'Admit student: ' + item.fullName}>Admit student</button>}>
    <form className="ui-form" onSubmit={confirm} noValidate>
      <label htmlFor={'admission-batch-' + item.id}>Admission batch</label>
      <Choice disableMenuAnimation id={'admission-batch-' + item.id} label="Admission batch" value={batch} onValueChange={setBatch}
        disabled={saving} options={admissionBatches.map(value => ({ value, label: value }))} />
      <FormError>{error}</FormError>
      <div className="ui-dialog-actions">
        <button type="button" className="ui-button" disabled={saving} onClick={() => setOpen(false)}>Cancel</button>
        <button type="submit" className="ui-button ui-primary" disabled={saving}>{saving ? 'Admitting...' : 'Confirm admission'}</button>
      </div>
    </form>
  </Modal>
}

function ApplicationDetails({ item }: { item: PreAdmissionListItem }) {
  const [open, setOpen] = useState(false)
  const [application, setApplication] = useState<PreAdmissionDetails>()
  const [error, setError] = useState('')
  useEffect(() => {
    if (!open) return
    const controller = new AbortController()
    fetch('/api/pre-admissions?' + new URLSearchParams({ id: item.id }), { signal: controller.signal })
      .then(async response => {
        const result = await response.json()
        if (!response.ok) throw new Error(result.error || 'Could not load the application.')
        setApplication(result.application)
      })
      .catch(cause => { if (!controller.signal.aborted) setError(cause.message) })
    return () => controller.abort()
  }, [open, item.id])
  return <Modal open={open} onOpenChange={value => { setOpen(value); setError(''); setApplication(undefined) }}
    title={item.fullName} description="Pre admission application" wide
    trigger={<button type="button" className="ui-button" aria-label={'View application for ' + item.fullName}>View</button>}>
    {error ? <FormError>{error}</FormError> : application ? <PreAdmissionRecord application={application} /> : <p className="mt-5" role="status">Loading application...</p>}
  </Modal>
}

function PreAdmissionList() {
  const [draft, setDraft] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [items, setItems] = useState<PreAdmissionListItem[]>([])
  const [hasNext, setHasNext] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError('')
    fetch('/api/pre-admissions?' + new URLSearchParams({ q: query, page: String(page) }), { signal: controller.signal })
      .then(async response => {
        const result = await response.json()
        if (!response.ok) throw new Error(result.error || 'Could not load pre admissions.')
        setItems(result.applications)
        setHasNext(result.hasNext)
      })
      .catch(cause => { if (!controller.signal.aborted) setError(cause.message) })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [page, query])

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setQuery(draft.trim())
    setPage(1)
  }

  return <AdminPageShell>
    <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Pre admission list</h1>
        <Link to="/pre-admissions/new" search={{}} className="ui-button ui-primary"><Plus size={17} /> Add pre admission</Link>
      </header>
      <form onSubmit={search} className="flex max-w-xl gap-2" role="search">
        <input className="ui-field min-w-0" type="search" aria-label="Search pre admissions" placeholder="Name, email, programme or batch"
          maxLength={160} value={draft} onChange={event => {
            setDraft(event.target.value)
            if (!event.target.value) { setQuery(''); setPage(1) }
          }} />
        <button type="submit" className="ui-button"><Search size={17} /> Search</button>
      </form>
      <FormError>{error}</FormError>
      {loading ? <p role="status" className="text-sm text-muted">Loading applications...</p> : !error && (
        items.length ? <div className="overflow-x-auto rounded-2xl border border-line bg-panel">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="border-b border-line text-xs text-muted"><tr>
              {['Applicant', 'Programme', 'Batch', 'Added', 'Actions'].map(column => <th key={column} scope="col" className="px-4 py-3">{column}</th>)}
            </tr></thead>
            <tbody>{items.map(item => <tr key={item.id} className="border-b border-line last:border-b-0">
              <th scope="row" className="px-4 py-3 font-medium">{item.fullName}<span className="block text-xs font-normal text-muted">{item.email}</span></th>
              <td className="px-4 py-3">{item.programme}</td>
              <td className="px-4 py-3">{item.admittedAt ? item.admissionBatch : 'Pending'}</td>
              <td className="whitespace-nowrap px-4 py-3">{new Date(item.createdAt).toLocaleDateString('en-IN')}</td>
              <td className="px-4 py-3"><div className="flex items-center gap-2">
                <ApplicationDetails item={item} />
                {item.admittedAt ? <span className="text-sm font-medium text-emerald-600">Admitted</span> :
                  <AdmitStudent item={item} onAdmitted={admissionBatch => setItems(previous => previous.map(row =>
                    row.id === item.id ? { ...row, admissionBatch, admittedAt: new Date().toISOString() } : row))} />}
              </div></td>
            </tr>)}</tbody>
          </table>
        </div> : <div className="rounded-2xl border border-line bg-panel p-8 text-center">
          <ClipboardList className="mx-auto mb-3 text-muted" aria-hidden />
          <p>{query ? 'No applications match your search.' : 'No pre admission applications yet.'}</p>
        </div>
      )}
      {(page > 1 || hasNext) && <nav aria-label="Pre admission pages" className="flex items-center justify-end gap-3">
        <button type="button" className="ui-button" disabled={loading || page === 1} onClick={() => setPage(page - 1)}>Previous</button>
        <span className="text-sm">Page {page}</span>
        <button type="button" className="ui-button" disabled={loading || !hasNext} onClick={() => setPage(page + 1)}>Next</button>
      </nav>}
    </div>
  </AdminPageShell>
}
