import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { Link, useBlocker } from '@tanstack/react-router'
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, CircleCheck, ClipboardList, User } from 'lucide-react'
import { Choice, ConfirmAction, FormError, Modal } from './ui/Controls'
import {
  academicPeriods, assessmentSchema, assessmentStatuses, deficiencySessions, examSessions, examStatuses,
  subjectCategories, transferStatuses, completionPeriods, prerequisiteOptions, eligibilityOptions,
  evaluationOutcomeSchema, type EvaluationOutcome, type Assessment, type EvaluationSubject,
} from '../lib/preEvaluation'

const options = (values: readonly string[]) => values.map(value => ({ value, label: value }))
const mapKey = (subject: EvaluationSubject) => subject.syllabusId + ':' + subject.scheme

async function evaluationRequest(path: string, init?: RequestInit) {
  const response = await fetch('/api/pre-evaluation' + path, init)
  const data = await response.json()
  if (!response.ok) throw new Error(data.error ?? 'Could not load the evaluation.')
  return data
}

export default function PreEvaluationEditor({ studentId }: { studentId: string }) {
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const pending = useRef<((confirmed: boolean) => void) | null>(null)

  async function canLeave() {
    if (saving || pending.current) return false
    if (!dirty) return true
    return new Promise<boolean>(resolve => {
      pending.current = resolve
      setConfirmOpen(true)
    })
  }

  function settleDiscard(confirmed: boolean) {
    const resolve = pending.current
    pending.current = null
    setConfirmOpen(false)
    resolve?.(confirmed)
  }

  useBlocker({ shouldBlockFn: async () => !(await canLeave()), enableBeforeUnload: dirty || saving })
  return <>
    <EvaluationWorkspace studentId={studentId} canLeave={canLeave} saving={saving}
      onDirty={setDirty} onSaving={setSaving} />
    <ConfirmAction open={confirmOpen} onOpenChange={open => { if (!open) settleDiscard(false) }}
      title="Discard unsaved changes?" description="Changes to this subject will be lost. Any previously saved assessment will stay unchanged."
      action="Discard changes" onConfirm={() => settleDiscard(true)} />
  </>
}

function EvaluationWorkspace({ studentId, canLeave, saving, onDirty, onSaving }: {
  studentId: string; canLeave: () => Promise<boolean>; saving: boolean; onDirty: (dirty: boolean) => void
  onSaving: (saving: boolean) => void
}) {
  const [subjects, setSubjects] = useState<EvaluationSubject[]>()
  const [student, setStudent] = useState<{ name: string; enrollmentId: string | null; applicationId: string | null;
    course: string; branch: string; completed: boolean;
    outcome: (EvaluationOutcome & { syllabusId?: string; scheme?: string }) | null }>()
  const [profileOpen, setProfileOpen] = useState(false)
  const [finishOpen, setFinishOpen] = useState(false)
  const finishHintId = useId()
  const [error, setError] = useState('')
  const [map, setMap] = useState('')
  const [semesterIndex, setSemesterIndex] = useState(0)
  const [subjectId, setSubjectId] = useState('')
  const [draftStatus, setDraftStatus] = useState('')
  const [lastSaved, setLastSaved] = useState('')
  const nextFocus = useRef('')
  useEffect(() => {
    if (saving || !nextFocus.current) return
    const id = nextFocus.current
    const trigger = document.getElementById('assessment-status-' + id) ?? document.getElementById('assessment-row-' + id)
    trigger?.focus()
    nextFocus.current = ''
  }, [saving, subjectId])
  useEffect(() => {
    const controller = new AbortController()
    evaluationRequest('?' + new URLSearchParams({ studentId }), { signal: controller.signal })
      .then(data => {
        if (controller.signal.aborted) return
        setStudent(data.student)
        if (data.student.outcome?.syllabusId && data.student.outcome.scheme) {
          setMap(data.student.outcome.syllabusId + ':' + data.student.outcome.scheme)
        }
        setSubjects(data.subjects)
      })
      .catch(cause => { if (!controller.signal.aborted) setError(cause.message) })
    return () => controller.abort()
  }, [studentId])
  const header = <header className="flex flex-wrap items-center justify-between gap-3">
    <div className="flex items-center gap-3">
      <Link className="ui-button" aria-label={student?.completed ? 'Back to Completed Evaluation list' : 'Back to Pre-Evaluation list'}
        to="/students" search={{ evaluation: student?.completed ? 'completed' : 'pre' }}>
        <ArrowLeft size={17} aria-hidden="true" />
      </Link>
      <div><h1 className="text-2xl font-bold tracking-tight">{student?.completed ? 'Completed Evaluation' : 'Pre-Evaluation'}</h1>{student && <p className="text-muted">{student.name}</p>}</div>
    </div>
    {student && <Modal open={profileOpen} onOpenChange={setProfileOpen} title="Student profile" description={student.name}
      trigger={<button type="button" className="ui-button"><User size={17} aria-hidden="true" />View student profile<ChevronRight size={16} aria-hidden="true" /></button>}>
      <dl className="grid grid-cols-2 gap-4 text-sm">
        {Object.entries({ Course: student.course, Branch: student.branch, 'Enrollment ID': student.enrollmentId, 'Application ID': student.applicationId }).map(([label, value]) =>
          <div key={label}><dt className="text-muted">{label}</dt><dd className="break-words font-medium">{value || '—'}</dd></div>)}
      </dl>
    </Modal>}
  </header>
  if (error) return <>{header}<FormError>{error}</FormError></>
  if (!subjects) return <>{header}<p role="status">Loading mapped subjects…</p></>
  if (!subjects.length) return <>{header}<p className="rounded-xl border border-line bg-subtle p-4">
    No subjects are mapped to this student’s course and branch. Add them under Program → Subjects, then reopen the evaluation.
  </p></>
  const maps = [...new Map(subjects.map(subject => [mapKey(subject), {
    value: mapKey(subject), label: subject.syllabus + ' · ' + subject.scheme,
  }])).values()]
  const currentMap = maps.find(item => item.value === map) ?? maps[0]
  const mapped = subjects.filter(subject => mapKey(subject) === currentMap.value)
  const semesters = [...new Set(mapped.map(subject => subject.semester))].sort((a, b) => a - b)
  const visible = mapped.filter(subject => subject.semester === semesters[semesterIndex])
  const active = visible.find(subject => subject.id === subjectId)
  const saved = mapped.filter(subject => subject.assessment).length
  const completed = student?.completed ?? false
  const canFinish = saved === mapped.length && mapped.length > 0
  const equivalent = mapped.reduce((sum, subject) => sum +
    (subject.assessment?.assessmentStatus === 'Equivalent' ? Number(subject.credit) : 0), 0)
  const mapCredits = mapped.reduce((sum, subject) => sum + Number(subject.credit), 0)
  const formatCredits = (value: number) => value.toLocaleString(undefined, { maximumFractionDigits: 2 })

  function selectSubject(id: string) {
    setSubjectId(id)
    setDraftStatus('')
    onDirty(false)
  }

  async function goToSemester(index: number) {
    if (index < 0 || index >= semesters.length || index === semesterIndex || !(await canLeave())) return
    setSemesterIndex(index)
    selectSubject('')
  }

  async function discardRow(id: string) {
    if (!(await canLeave())) return
    nextFocus.current = id
    selectSubject('')
  }

  async function save(id: string, assessment: Assessment) {
    const result = await evaluationRequest('', { method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ studentId, subjectId: id, assessment }) })
    setSubjects(previous => previous?.map(subject => subject.id === id ? { ...subject, assessment: result.assessment } : subject))
    setLastSaved(mapped.find(subject => subject.id === id)?.code ?? '')
  }

  return <div className="space-y-4">
    {header}
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl border border-line bg-subtle p-4">
      <div className="min-w-0 max-w-64">
        <p className="text-xs text-muted">Subject map</p>
        {maps.length === 1 ? <p className="break-words text-sm font-medium">{currentMap.label}</p> :
          <div className="mt-1 flex flex-wrap gap-1">
            {maps.map(item => <button key={item.value} type="button" className="ui-button"
              aria-pressed={item.value === currentMap.value} disabled={saving}
              onClick={async () => {
                if (item.value === currentMap.value || !(await canLeave())) return
                setMap(item.value)
                setSemesterIndex(0)
                selectSubject('')
              }}>{item.label}</button>)}
          </div>}
      </div>
      <nav aria-label="Semester pagination" className="ml-auto flex items-center gap-2">
        <button type="button" className="ui-button" aria-label="Previous semester" disabled={saving || semesterIndex === 0}
          onClick={() => void goToSemester(semesterIndex - 1)}><ChevronLeft size={16} aria-hidden="true" /></button>
        <div className="w-36 shrink-0 whitespace-nowrap [&>.ui-choice]:mt-0!" aria-live="polite">
          <Choice label="Select semester" value={String(semesterIndex)} disabled={saving} disableMenuAnimation
            options={semesters.map((number, index) => ({ value: String(index), label: 'Semester ' + number }))}
            onValueChange={value => void goToSemester(Number(value))} />
        </div>
        <button type="button" className="ui-button" aria-label="Next semester" disabled={saving || semesterIndex === semesters.length - 1}
          onClick={() => void goToSemester(semesterIndex + 1)}><ChevronRight size={16} aria-hidden="true" /></button>
      </nav>
      <div className="min-w-36 text-sm">
        <p role="status" className="mb-2 font-medium">{saved} of {mapped.length} assessed</p>
        <progress aria-label="Subjects assessed" className="block h-2 w-full accent-current" value={saved} max={mapped.length} />
      </div>
    </div>
    <div className="grid overflow-hidden rounded-xl border border-line bg-panel lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      <section aria-labelledby="evaluation-subjects" className="min-w-0">
        <h2 id="evaluation-subjects" className="px-4 pt-4 text-lg font-bold">Subjects</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead><tr>
              <th scope="col" className="px-4 py-3">Subject</th>
              <th scope="col" className="px-3 py-3">Credits</th>
              <th scope="col" className="px-3 py-3">Assessment status</th>
            </tr></thead>
            <tbody>{visible.map(subject => {
              const selected = active?.id === subject.id
              const status = subject.assessment?.assessmentStatus
              const tone = selected ? 'bg-primary/15 text-ink' : status === 'Equivalent' ? 'bg-emerald-500/15 text-ink'
                : status === 'Partially Equivalent' ? 'bg-amber-500/15 text-ink' : 'bg-subtle text-muted'
              return <tr key={subject.id}
                className={'border-t border-line ' + (saving ? '' : 'cursor-pointer ') + (selected ? 'bg-primary/10' : 'hover:bg-subtle')}
                onClick={async () => {
                  if (saving || selected || !(await canLeave())) return
                  nextFocus.current = subject.id
                  selectSubject(subject.id)
                }}>
                <td className={'border-l-4 ' + (selected ? 'border-primary' : 'border-transparent')}>
                  <button type="button" id={'assessment-row-' + subject.id} aria-pressed={selected} disabled={saving}
                    className="block w-full px-3 py-3 text-left">
                    <span className="block font-semibold">{subject.title}</span>
                    <span className="block text-xs text-muted">{subject.code}</span>
                  </button>
                </td>
                <td className="px-3 py-3 tabular-nums">{Number(subject.credit)}</td>
                <td className="px-3 py-3"><span className={'inline-block rounded-md px-2 py-1 text-xs font-medium ' + tone}>
                  {selected && !completed ? 'Editing' : status ?? 'Not assessed'}
                </span></td>
              </tr>
            })}</tbody>
          </table>
        </div>
      </section>
      <section aria-labelledby="subject-assessment" className="flex min-w-0 flex-col border-t border-line lg:border-l lg:border-t-0">
        <h2 id="subject-assessment" className="px-4 pt-4 text-lg font-bold">Subject assessment</h2>
        {active ? <AssessmentForm key={active.id} subject={active} readOnly={completed}
          status={draftStatus || active.assessment?.assessmentStatus || ''}
          onStatusChange={value => { setDraftStatus(value); onDirty(true) }}
          saving={saving} onSaving={onSaving} onDirty={onDirty}
          onDiscard={() => void discardRow(active.id)} onSave={assessment => save(active.id, assessment)}
          onSaved={advance => {
            const target = advance ? visible[visible.indexOf(active) + 1] : undefined
            nextFocus.current = target?.id ?? active.id
            selectSubject(target?.id ?? '')
          }}
          hasNext={visible.indexOf(active) < visible.length - 1} />
        : <p className="p-4 text-sm text-muted">{completed ? 'Select a subject to view its saved assessment.' : 'Select a subject to review or edit its assessment.'}</p>}
      </section>
    </div>
    <section aria-label="Credit summary" className="overflow-hidden rounded-2xl border border-line bg-panel shadow-sm">
        <dl className="grid grid-cols-2 divide-x divide-line">
          <div className="min-w-0 px-4 py-4 sm:px-6">
            <dt className="text-sm font-medium text-muted">Total equivalent credits</dt>
            <dd className="mt-1 text-2xl font-semibold tabular-nums">{formatCredits(equivalent)}</dd>
          </div>
          <div className="min-w-0 px-4 py-4 sm:px-6">
            <dt className="text-sm font-medium text-muted">Remaining credits needed</dt>
            <dd className="mt-1 text-2xl font-semibold tabular-nums">{formatCredits(mapCredits - equivalent)}</dd>
          </div>
        </dl>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-subtle px-4 py-3 sm:px-6">
        <div className="min-w-0 text-sm">
          <p id={finishHintId} className="font-medium">
            {completed ? 'Evaluation completed' : canFinish ? 'All subject assessments saved' :
              `${mapped.length - saved} ${mapped.length - saved === 1 ? 'subject' : 'subjects'} left to assess before finishing`}
          </p>
          <p className="mt-0.5 text-xs text-muted">Credit totals are based on saved Equivalent assessments in this subject map.</p>
        </div>
      <Modal wide open={finishOpen} onOpenChange={open => {
        if (saving) return
        if (!open) { setFinishOpen(false); return }
        if (completed) { setFinishOpen(true); return }
        void canLeave().then(allowed => { if (allowed) { selectSubject(''); setFinishOpen(true) } })
      }} title={completed ? 'Credit transfer outcome' : 'Finalize credit transfer'}
        headerIcon={<ClipboardList size={28} />}
        description={`${student?.name ?? 'Evaluation outcome'} · ${saved} of ${mapped.length} subjects assessed`}
        trigger={<button type="button" className="ui-button ui-primary w-full justify-center sm:w-auto"
          aria-describedby={finishHintId} disabled={saving || (completed ? !student?.outcome : !canFinish)}>
          <CircleCheck size={16} aria-hidden="true" />
          {completed ? 'View outcome' : 'Finish evaluation'}
        </button>}>
        {finishOpen && <EvaluationOutcomeForm initial={student?.outcome} completed={completed} saving={saving}
          onClose={() => setFinishOpen(false)}
          onSubmit={async outcome => {
            onSaving(true)
            try {
              await evaluationRequest('', { method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ studentId, syllabusId: mapped[0].syllabusId, scheme: mapped[0].scheme, outcome }) })
              setStudent(previous => previous && { ...previous, completed: true, outcome })
              setFinishOpen(false)
            } finally { onSaving(false) }
          }} />}
      </Modal>
      </div>
    </section>
    <p role="status" className="sr-only">{lastSaved ? lastSaved + ' assessment saved.' : ''}</p>
  </div>
}

function EvaluationOutcomeForm({ initial, completed, saving, onClose, onSubmit }: {
  initial?: EvaluationOutcome | null; completed: boolean; saving: boolean
  onClose: () => void
  onSubmit: (outcome: EvaluationOutcome) => Promise<void>
}) {
  const id = useId()
  const [values, setValues] = useState<Partial<Record<keyof EvaluationOutcome, string>>>(initial ?? {})
  const [error, setError] = useState('')
  const autoFields = [
    'Credits required for programme completion',
    'Recommended transfer credits',
    'Mandatory deficiency course credits',
    'Credits to complete at SVU',
  ]
  const fields = [
    ['completionPeriod', 'Programme completion period', completionPeriods],
    ['prerequisiteCompliance', 'Prerequisite compliance', prerequisiteOptions],
    ['semesterEntryEligibility', 'Semester entry eligibility', eligibilityOptions],
  ] as const

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving || completed) return
    const parsed = evaluationOutcomeSchema.safeParse(values)
    if (!parsed.success) { setError(parsed.error.issues[0].message); return }
    setError('')
    try { await onSubmit(parsed.data) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not finish this evaluation.') }
  }

  return <form onSubmit={submit} className="space-y-5">
    <section aria-labelledby={id + '-credits'} className="space-y-3">
      <h3 id={id + '-credits'} className="text-lg font-semibold">Credit assessment</h3>
      <div className="grid gap-x-5 gap-y-3 sm:grid-cols-2">
        {autoFields.map((label, index) => <label key={label} className="grid gap-1 text-sm font-medium">
          {label}
          <span className="relative block">
            <input className="ui-field" style={{ paddingInlineEnd: '5rem' }} type="text"
              value={index === 0 ? '162' : ''} disabled={index === 0} readOnly />
            <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted">
              <span className="border-l border-line pl-3">credits</span>
            </span>
          </span>
        </label>)}
      </div>
      <dl className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-subtle px-3 py-2 text-sm">
        <dt className="font-medium">Maximum registration per semester</dt>
        <dd className="rounded-md border border-line bg-panel px-3 py-1.5 font-medium">30 credits</dd>
      </dl>
    </section>
    <fieldset disabled={saving || completed} className="min-w-0 border-t border-line pt-3"
      aria-labelledby={id + '-academic'}>
      <h3 id={id + '-academic'} className="mb-3 text-lg font-semibold">Academic outcome</h3>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {fields.map(([key, label, choices]) => <div key={key}
          className="min-w-0 [&_.ui-choice>span]:min-w-0 [&_.ui-choice>span]:text-left [&_.ui-choice>span]:whitespace-normal [&_.ui-choice>svg]:shrink-0">
          <label htmlFor={id + key} className="block text-sm font-medium">{label}</label>
          <Choice id={id + key} label={label} options={options(choices)} value={values[key] ?? ''}
            disabled={saving || completed} onValueChange={value => setValues(previous => ({ ...previous, [key]: value }))} />
        </div>)}
      </div>
    </fieldset>
    <FormError>{error}</FormError>
    <div className="ui-dialog-actions border-t border-line pt-4">
      <button type="button" className="ui-button" disabled={saving} onClick={onClose}>{completed ? 'Close' : 'Cancel'}</button>
      {!completed && <button type="submit" className="ui-button ui-primary" disabled={saving}>{saving ? 'Finishing…' : 'Finish evaluation'}</button>}
    </div>
  </form>
}

function AssessmentForm({ subject, status, onStatusChange, saving, readOnly, onDirty, onSaving, onSave, onSaved, onDiscard, hasNext }: {
  subject: EvaluationSubject; status: string; saving: boolean; onDirty: (dirty: boolean) => void; onSaving: (saving: boolean) => void
  readOnly: boolean
  onStatusChange: (status: string) => void
  onSave: (assessment: Assessment) => Promise<void>; onSaved: (advance: boolean) => void; onDiscard: () => void; hasNext: boolean
}) {
  const id = useId()
  const [values, setValues] = useState<Record<string, string>>(subject.assessment ?? {})
  const [error, setError] = useState('')
  function change(name: string, value: string) {
    setValues(previous => ({ ...previous, [name]: value }))
    onDirty(true)
  }
  function select(name: string, label: string, choices: readonly string[]) {
    return <div className="min-w-0"><label htmlFor={id + name} className="block text-sm font-medium">{label}</label>
      <Choice id={id + name} label={label} options={options(choices)} value={values[name] ?? ''} disabled={saving || readOnly}
        onValueChange={value => change(name, value)} /></div>
  }
  function input(name: string, label: string, decimal = false) {
    return <label className="block text-sm font-medium">{label}<input className="ui-field mt-1"
      inputMode={decimal ? 'decimal' : 'text'} value={values[name] ?? ''} onChange={event => change(name, event.target.value)} /></label>
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving || readOnly) return
    const advance = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'next'
    const parsed = assessmentSchema.safeParse({ ...values, assessmentStatus: status })
    if (!parsed.success) { setError(parsed.error.issues[0].message); return }
    onSaving(true)
    setError('')
    try {
      await onSave(parsed.data)
      onSaved(advance)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save this assessment.')
    } finally { onSaving(false) }
  }

  return <form onSubmit={submit} aria-label={'Assessment details for ' + subject.code} className="flex flex-1 flex-col">
    <div className="flex-1 space-y-3 p-4">
    <div>
      <h3 className="font-semibold">{subject.title}</h3>
      <p className="text-sm text-muted">{subject.code} · {Number(subject.credit)} credits · Semester {subject.semester}</p>
    </div>
    <fieldset disabled={saving || readOnly} className="grid gap-3">
      <div>
        <label className="block text-sm font-medium" htmlFor={'assessment-status-' + subject.id}>Assessment status</label>
        <Choice id={'assessment-status-' + subject.id} label="Assessment status"
          options={options(assessmentStatuses)} value={status} disabled={saving || readOnly} onValueChange={value => {
            setError('')
            onStatusChange(value)
          }} />
      </div>
      {(status === 'Equivalent' || status === 'Partially Equivalent') && <>
        {input('previousUniversityCredit', 'Previous university credit', true)}
        {input('grade', 'Grade')}
        {select('transferCreditStatus', 'Transfer credit status', transferStatuses)}
      </>}
      {status === 'Prerequisite Deficiency' && <>
        {select('examStatus', 'Exam status', examStatuses)}
        {select('examSession', 'Exam session', deficiencySessions)}
        {select('subjectCategory', 'Subject category', subjectCategories)}
      </>}
      {(status === 'Appear Exam' || status === 'Improvement') && <>
        {select('examStatus', 'Exam status', examStatuses)}
        {select('academicPeriodSr', 'Academic period (SR)', academicPeriods)}
        {select('examSessionSr', 'Exam session (SR)', examSessions)}
        {select('academicPeriodUr', 'Academic period (UR)', academicPeriods)}
        {select('examSessionUr', 'Exam session (UR)', examSessions)}
      </>}
    </fieldset>
    <FormError>{error}</FormError>
    </div>
    {!readOnly && <div className="flex flex-wrap justify-end gap-2 border-t border-line p-4">
      <button type="button" disabled={saving} className="ui-button mr-auto" onClick={onDiscard}>Discard row</button>
      <button type="submit" disabled={saving || !status} className={'ui-button' + (hasNext ? '' : ' ui-primary')}>{saving ? 'Saving…' : 'Save subject'}</button>
      {hasNext && <button type="submit" value="next" disabled={saving || !status} className="ui-button ui-primary">Save & next <ArrowRight size={16} aria-hidden="true" /></button>}
    </div>}
  </form>
}
