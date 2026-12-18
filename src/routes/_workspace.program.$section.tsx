import { useEffect, useRef, useState, type FormEvent } from 'react'
import { createFileRoute, notFound, redirect } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import AdminPageShell from '../components/AdminPageShell'
import ProgramTable from '../components/ProgramTable'
import { Choice, ConfirmAction, FormError, Modal } from '../components/ui/Controls'
import { DatePicker } from '../components/ui/DatePicker'
import { useToast } from '../components/ui/AppToasts'
import { programLabels, programSchema, programSections, programSingular, type ProgramCatalog, type ProgramSection } from '../lib/program'

export const Route = createFileRoute('/_workspace/program/$section')({
  beforeLoad: ({ params }) => {
    if (typeof window !== 'undefined' && !localStorage.getItem('staff-session')) throw redirect({ to: '/admin/login' })
    const section = programSections.find(section => section === params.section)
    if (!section) throw notFound()
    return { section }
  },
  component: ProgramRoute,
})

function ProgramRoute() {
  const { section } = Route.useRouteContext()
  return <ProgramPage key={section} section={section} />
}

type ProgramRecord = ProgramCatalog[ProgramSection][number]
type FormDefaults = Partial<Omit<ProgramCatalog['branches'][number] & ProgramCatalog['syllabus'][number]
  & ProgramCatalog['subjects'][number], 'code'>> & { code?: string | null }

function RecordActions({ record, section, catalog, onChanged }: {
  record: ProgramRecord; section: ProgramSection; catalog: ProgramCatalog; onChanged: () => void
}) {
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const notify = useToast()
  const title = programSingular[section]
  const name = 'title' in record ? record.title : record.name

  async function remove() {
    setDeleting(true)
    try {
      await request('/api/program', 'DELETE', { section, id: record.id })
      notify(title + ' deleted')
      onChanged()
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Could not delete the record.', 'error')
    } finally { setDeleting(false) }
  }

  return <div className="flex gap-2">
    <Modal open={editing} onOpenChange={setEditing} title={'Edit ' + title} description={name}
      trigger={<button className="ui-button" type="button" aria-label={'Edit ' + name}>Edit</button>}>
      <ProgramForm section={section} catalog={catalog} record={record} onSaved={() => {
        setEditing(false)
        notify(title + ' updated')
        onChanged()
      }} />
    </Modal>
    <ConfirmAction title={'Delete ' + title + '?'} description={'Permanently delete ' + name + '.'}
      action="Delete" onConfirm={() => void remove()}
      trigger={<button className="ui-button" type="button" disabled={deleting} aria-label={'Delete ' + name}>
        {deleting ? 'Deleting...' : 'Delete'}
      </button>} />
  </div>
}

const allowedFiles: Record<string, string> = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
}

async function request(path: string, method = 'GET', body?: object) {
  const response = await fetch(path, { method, ...(body ? {
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  } : {}) })
  const result = await response.json()
  if (!response.ok) throw new Error(result.error || 'The request could not be completed.')
  return result
}

function ProgramPage({ section }: { section: ProgramSection }) {
  const [catalog, setCatalog] = useState<ProgramCatalog>()
  const [loadError, setLoadError] = useState('')
  const [open, setOpen] = useState(false)
  const [downloadError, setDownloadError] = useState('')
  const notify = useToast()
  const title = programSingular[section]

  async function refresh() {
    setLoadError('')
    try { setCatalog((await request('/api/program')).catalog) }
    catch (error) { setLoadError(error instanceof Error ? error.message : 'Could not load Program records.') }
  }

  useEffect(() => { void refresh() }, [])

  async function download(fileId: string) {
    setDownloadError('')
    try {
      const { url } = await request('/api/files?' + new URLSearchParams({ id: fileId }))
      window.location.assign(url)
    } catch (error) {
      setDownloadError(error instanceof Error ? error.message : 'The syllabus file could not be opened.')
    }
  }

  const courseName = (id: string) => catalog?.courses.find(row => row.id === id)?.name ?? ''
  const branchName = (id: string) => catalog?.branches.find(row => row.id === id)?.name ?? ''
  const syllabusName = (id: string) => catalog?.syllabus.find(row => row.id === id)?.name ?? ''
  const columns = {
    courses: ['Course name', 'Course code', 'Date added'],
    branches: ['Branch name', 'Course', 'Branch code', 'Date added'],
    syllabus: ['Syllabus name', 'Course', 'Start period', 'End period'],
    subjects: ['Subject title', 'Subject code', 'Scheme', 'Course', 'Branch', 'Syllabus', 'Semester', 'Category', 'Credit', 'Date added'],
  }[section]
  const facets = {
    courses: ['Course code'],
    branches: ['Course', 'Branch code'],
    syllabus: ['Course'],
    subjects: ['Scheme', 'Course', 'Branch', 'Syllabus', 'Semester', 'Category', 'Credit'],
  }[section]
  const added = (date: string | null) => ({ start: date ?? '', end: date ?? '' })
  const rows = !catalog ? [] : {
    courses: () => catalog.courses.map(row => ({
      id: row.id, cells: [row.name, row.code, row.dateAdded], dates: added(row.dateAdded),
    })),
    branches: () => catalog.branches.map(row => ({
      id: row.id, cells: [row.name, courseName(row.courseId), row.code, row.dateAdded], dates: added(row.dateAdded),
    })),
    syllabus: () => catalog.syllabus.map(row => ({
      id: row.id, cells: [row.name, courseName(row.courseId), row.startPeriod, row.endPeriod],
      dates: { start: row.startPeriod, end: row.endPeriod },
    })),
    subjects: () => catalog.subjects.map(row => ({
      id: row.id, cells: [row.title, row.code, row.scheme, courseName(row.courseId), branchName(row.branchId),
        syllabusName(row.syllabusId), row.semester, row.category, Number(row.credit), row.dateAdded],
      dates: added(row.dateAdded),
    })),
  }[section]()
  const recordsById = new Map(catalog?.[section].map(record => [record.id, record]))

  return <AdminPageShell>
    <section className="workspace-content space-y-5">
      <header className="workspace-heading">
        <h1>{programLabels[section]}</h1>
        {catalog && <Modal open={open} onOpenChange={setOpen} title={'Add New ' + title}
          description={'Enter the details for this ' + title.toLowerCase() + '.'}
          trigger={<button type="button" className="ui-button ui-primary"><Plus size={17} />Add New {title}</button>}>
          <ProgramForm section={section} catalog={catalog} onSaved={() => {
            setOpen(false)
            notify(title + ' saved')
            void refresh()
          }} />
        </Modal>}
      </header>
      <FormError>{loadError || downloadError}</FormError>
      {loadError && <button type="button" className="ui-button" onClick={() => void refresh()}>Retry</button>}
      {!catalog && !loadError && <p role="status">Loading...</p>}
      {catalog && <ProgramTable columns={columns} rows={rows} facets={facets}
        dateLabel={section === 'syllabus' ? 'Effective date range' : 'Date added range'}
        emptyMessage={`No ${programLabels[section].toLowerCase()} added yet.`}
        renderActions={id => <RecordActions record={recordsById.get(id)!}
          section={section} catalog={catalog} onChanged={() => void refresh()} />}
        renderExtra={section === 'syllabus' ? id => {
          const record = recordsById.get(id)
          return record && 'fileId' in record && <button type="button" className="ui-button whitespace-nowrap"
            onClick={() => void download(record.fileId)}>Download</button>
        } : undefined}
      />}
    </section>
  </AdminPageShell>
}

function ProgramForm({ section, catalog, record, onSaved }: {
  section: ProgramSection; catalog: ProgramCatalog; record?: FormDefaults; onSaved: () => void
}) {
  const [courseId, setCourseId] = useState(record?.courseId ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const pending = useRef(false)
  const uploaded = useRef<{ file: File; id: string } | undefined>(undefined)
  const selectedFile = useRef<File | undefined>(undefined)
  const courseOptions = catalog.courses.map(course => ({ value: course.id, label: course.name }))
  const branchOptions = catalog.branches.filter(branch => branch.courseId === courseId).map(branch => ({ value: branch.id, label: branch.name }))
  const syllabusOptions = catalog.syllabus.filter(item => item.courseId === courseId).map(item => ({ value: item.id, label: item.name }))

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending.current) return
    const values = Object.fromEntries(new FormData(event.currentTarget))
    const file = selectedFile.current
    // Validate the rest of the syllabus before uploading the file.
    const input = { ...values, section, id: record?.id,
      ...(section === 'syllabus' ? { fileId: record?.fileId ?? '00000000-0000-4000-8000-000000000000' } : {}) }
    const parsed = programSchema.safeParse(input)
    if (!parsed.success) { setError(parsed.error.issues[0]?.message || 'Check the form values.'); return }
    pending.current = true
    setSaving(true)
    setError('')
    try {
      if (section === 'syllabus' && (file || !record?.fileId)) {
        const contentType = file && allowedFiles[file.name.split('.').pop()?.toLowerCase() ?? '']
        if (!file || !contentType || !file.size || file.size > 3 * 1024 * 1024) throw new Error('Choose a PDF, DOCX, or XLSX file up to 3 MB.')
        if (uploaded.current?.file !== file) {
          const bytes = new Uint8Array(await file.arrayBuffer())
          let binary = ''
          for (const byte of bytes) binary += String.fromCharCode(byte)
          const result = await request('/api/files', 'POST', { name: file.name, contentType, base64: btoa(binary) })
          uploaded.current = { file, id: result.id }
        }
        input.fileId = uploaded.current!.id
      }
      await request('/api/program', record ? 'PATCH' : 'POST', input)
      onSaved()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save the record.')
    } finally {
      pending.current = false
      setSaving(false)
    }
  }

  function field(name: keyof FormDefaults, label: string, type = 'text', step?: string) {
    return <div className="space-y-1">
      <label className="block" htmlFor={'program-' + name}>{label}</label>
      <input className="ui-field" id={'program-' + name} name={name} type={type} step={step} defaultValue={record?.[name] ?? ''} required />
    </div>
  }

  const course = <div className="space-y-1">
    <label className="block" htmlFor="program-course">Course</label>
    <Choice id="program-course" name="courseId" label="Course" value={courseId} onValueChange={setCourseId} options={courseOptions} />
  </div>

  return <form className="ui-form" noValidate onSubmit={save}>
    <fieldset disabled={saving} className="grid gap-3">
      {section === 'courses' && <>{field('name', 'Course name')}{field('code', 'Course code')}</>}
      {section === 'branches' && <>{field('name', 'Branch name')}{course}{field('code', 'Branch code')}</>}
      {section === 'syllabus' && <>
        {field('name', 'Syllabus name')}{course}
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label htmlFor="program-start">Start period</label><DatePicker id="program-start" name="startPeriod" label="Start period" defaultValue={record?.startPeriod} required /></div>
          <div><label htmlFor="program-end">End period</label><DatePicker id="program-end" name="endPeriod" label="End period" defaultValue={record?.endPeriod} required /></div>
        </div>
        <div><label htmlFor="program-file">{record ? 'Replace syllabus file (optional)' : 'Upload syllabus'}</label>
          <input className="ui-field" id="program-file" type="file" accept=".pdf,.docx,.xlsx"
            onChange={event => { selectedFile.current = event.target.files?.[0] }} required={!record} />
          <p className="mt-1 text-xs text-muted">PDF, DOCX, or XLSX, up to 3 MB.</p>
        </div>
      </>}
      {section === 'subjects' && <>
        <div className="grid gap-3 sm:grid-cols-2">{field('scheme', 'Scheme')}{course}</div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label htmlFor="program-branch">Branch</label>
            <Choice key={'branch-' + courseId} id="program-branch" name="branchId" label="Branch" options={branchOptions}
              defaultValue={courseId === record?.courseId ? record?.branchId : undefined} disabled={!branchOptions.length} /></div>
          <div><label htmlFor="program-syllabus">Syllabus</label>
            <Choice key={'syllabus-' + courseId} id="program-syllabus" name="syllabusId" label="Syllabus" options={syllabusOptions}
              defaultValue={courseId === record?.courseId ? record?.syllabusId : undefined} disabled={!syllabusOptions.length} /></div>
        </div>
        {courseId && (!branchOptions.length || !syllabusOptions.length) && <p className="text-sm text-muted">Add a branch and syllabus for this course before adding a subject.</p>}
        <div className="grid gap-3 sm:grid-cols-2">{field('semester', 'Semester', 'number', '1')}{field('credit', 'Credit', 'number', '0.01')}</div>
        {field('title', 'Subject title')}
        <div className="grid gap-3 sm:grid-cols-2">{field('code', 'Subject code')}{field('category', 'Subject category')}</div>
      </>}
    </fieldset>
    <FormError>{error}</FormError>
    <div className="ui-dialog-actions"><button type="submit" className="ui-button ui-primary" disabled={saving}>
      {saving ? 'Saving...' : 'Save ' + programSingular[section].toLowerCase()}
    </button></div>
  </form>
}
