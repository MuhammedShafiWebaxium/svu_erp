import { Fragment, useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { useBlocker } from '@tanstack/react-router'
import { Choice, FormError } from './ui/Controls'
import {
  academicPeriods, assessmentSchema, assessmentStatuses, deficiencySessions, examSessions, examStatuses,
  subjectCategories, transferStatuses, type Assessment, type EvaluationSubject,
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
  const canLeave = () => !saving && (!dirty || window.confirm('Discard unsaved changes to this subject?'))
  useBlocker({ shouldBlockFn: () => !canLeave(), enableBeforeUnload: dirty || saving })
  return <EvaluationWorkspace studentId={studentId} canLeave={canLeave} saving={saving}
    onDirty={setDirty} onSaving={setSaving} />
}

function EvaluationWorkspace({ studentId, canLeave, saving, onDirty, onSaving }: {
  studentId: string; canLeave: () => boolean; saving: boolean; onDirty: (dirty: boolean) => void
  onSaving: (saving: boolean) => void
}) {
  const [subjects, setSubjects] = useState<EvaluationSubject[]>()
  const [studentName, setStudentName] = useState('')
  const [error, setError] = useState('')
  const [map, setMap] = useState('')
  const [semester, setSemester] = useState('')
  const [subjectId, setSubjectId] = useState('')
  const [draftStatus, setDraftStatus] = useState('')
  const [lastSaved, setLastSaved] = useState('')
  const nextFocus = useRef('')
  useEffect(() => {
    if (saving || !nextFocus.current) return
    document.getElementById('assessment-status-' + nextFocus.current)?.focus()
    nextFocus.current = ''
  }, [saving, subjectId])
  useEffect(() => {
    const controller = new AbortController()
    evaluationRequest('?' + new URLSearchParams({ studentId }), { signal: controller.signal })
      .then(data => {
        if (controller.signal.aborted) return
        setStudentName(data.student.name)
        setSubjects(data.subjects)
      })
      .catch(cause => { if (!controller.signal.aborted) setError(cause.message) })
    return () => controller.abort()
  }, [studentId])
  if (error) return <FormError>{error}</FormError>
  if (!subjects) return <p role="status">Loading mapped subjects…</p>
  if (!subjects.length) return <p className="rounded-xl border border-line bg-subtle p-4">
    No subjects are mapped to this student’s course and branch. Add them under Program → Subjects, then reopen the evaluation.
  </p>
  const maps = [...new Map(subjects.map(subject => [mapKey(subject), {
    value: mapKey(subject), label: subject.syllabus + ' · ' + subject.scheme,
  }])).values()]
  const mapped = subjects.filter(subject => mapKey(subject) === (map || maps[0].value))
  const semesters = [...new Set(mapped.map(subject => subject.semester))].sort((a, b) => a - b)
  const visible = mapped.filter(subject => subject.semester === Number(semester || semesters[0]))
  const active = visible.find(subject => subject.id === subjectId)
  const saved = mapped.filter(subject => subject.assessment).length

  function selectSubject(id: string) {
    setSubjectId(id)
    setDraftStatus('')
    onDirty(false)
  }

  async function save(id: string, assessment: Assessment) {
    const result = await evaluationRequest('', { method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ studentId, subjectId: id, assessment }) })
    setSubjects(previous => previous?.map(subject => subject.id === id ? { ...subject, assessment: result.assessment } : subject))
    setLastSaved(mapped.find(subject => subject.id === id)?.code ?? '')
  }

  return <div className="space-y-4">
    <h2 className="text-lg font-semibold">{studentName}</h2>
    <div className="flex flex-wrap items-end gap-3 rounded-xl border border-line bg-subtle p-4">
      <div className="min-w-44 flex-1">
        <span className="text-sm font-medium">Subject map</span>
        <Choice label="Subject map" options={maps} value={map || maps[0].value} disabled={maps.length === 1 || saving}
          onValueChange={value => { if (canLeave()) { setMap(value); setSemester(''); selectSubject('') } }} />
      </div>
      <div className="min-w-36">
        <span className="text-sm font-medium">Semester</span>
        <Choice label="Semester" options={semesters.map(value => ({ value: String(value), label: 'Semester ' + value }))}
          value={semester || String(semesters[0])} disabled={saving}
          onValueChange={value => { if (canLeave()) { setSemester(value); selectSubject('') } }} />
      </div>
      <div className="min-w-36 text-sm">
        <p role="status" className="mb-2 font-medium">{saved} of {mapped.length} assessed</p>
        <progress aria-label="Subjects assessed" className="block h-2 w-full accent-current" value={saved} max={mapped.length} />
      </div>
    </div>
    <div className="overflow-x-auto rounded-xl border border-line">
      <table className="w-full text-left text-sm">
        <thead className="bg-subtle"><tr>{['Semester', 'Subject code', 'Subject title', 'Credit', 'Assessment status'].map(label =>
          <th className="whitespace-nowrap px-3 py-2" scope="col" key={label}>{label}</th>)}</tr></thead>
        <tbody>{visible.map((subject, index) => {
          const selected = active?.id === subject.id
          const status = (selected && draftStatus) || subject.assessment?.assessmentStatus || ''
          const next = visible[index + 1]
          return <Fragment key={subject.id}><tr className={'border-t border-line ' + (selected ? 'bg-subtle' : '')}>
          <td className="px-3 py-2">{subject.semester}</td>
          <td className="whitespace-nowrap px-3 py-2">{subject.code}</td>
          <td className="px-3 py-2 font-medium">{subject.title}</td>
          <td className="px-3 py-2">{Number(subject.credit)}</td>
          <td className="min-w-60 px-3 py-2">
            <div className="flex items-center gap-2">
              <Choice id={'assessment-status-' + subject.id} label={'Assessment status for ' + subject.code}
                options={options(assessmentStatuses)} value={status} disabled={saving}
                onValueChange={value => {
                  if (!selected && !canLeave()) return
                  setSubjectId(subject.id)
                  setDraftStatus(value)
                  onDirty(true)
                }} />
              {subject.assessment && !selected && <button type="button" className="ui-button" disabled={saving}
                aria-label={'Edit assessment details for ' + subject.code}
                onClick={() => { if (canLeave()) selectSubject(subject.id) }}>Edit</button>}
            </div>
          </td>
        </tr>
        {selected && <tr className="border-t border-line bg-subtle"><td colSpan={5} className="px-3 py-3">
          {status ? <AssessmentForm subject={subject} status={status} saving={saving} onSaving={onSaving}
            onDirty={onDirty}
            onSave={assessment => save(subject.id, assessment)}
            onSaved={advance => {
              const target = advance ? next : undefined
              nextFocus.current = target?.id ?? subject.id
              selectSubject(target?.id ?? '')
            }}
            hasNext={!!next} /> : <p className="px-2 text-sm text-muted">Select an assessment status to continue.</p>}
        </td></tr>}
        </Fragment>})}</tbody>
      </table>
    </div>
    <p role="status" className="sr-only">{lastSaved ? lastSaved + ' assessment saved.' : ''}</p>
  </div>
}

function AssessmentForm({ subject, status, saving, onDirty, onSaving, onSave, onSaved, hasNext }: {
  subject: EvaluationSubject; status: string; saving: boolean; onDirty: (dirty: boolean) => void; onSaving: (saving: boolean) => void
  onSave: (assessment: Assessment) => Promise<void>; onSaved: (advance: boolean) => void; hasNext: boolean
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
      <Choice id={id + name} label={label} options={options(choices)} value={values[name] ?? ''} disabled={saving}
        onValueChange={value => change(name, value)} /></div>
  }
  function input(name: string, label: string, decimal = false) {
    return <label className="block text-sm font-medium">{label}<input className="ui-field mt-1"
      inputMode={decimal ? 'decimal' : 'text'} value={values[name] ?? ''} onChange={event => change(name, event.target.value)} /></label>
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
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

  return <form onSubmit={submit} aria-label={'Assessment details for ' + subject.code} className="space-y-3 rounded-xl border border-line bg-panel p-4">
    <fieldset disabled={saving} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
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
    <div className="flex flex-wrap justify-end gap-2">
      <button type="submit" disabled={saving} className={'ui-button' + (hasNext ? '' : ' ui-primary')}>{saving ? 'Saving…' : 'Save subject'}</button>
      {hasNext && <button type="submit" value="next" disabled={saving} className="ui-button ui-primary">Save & next</button>}
    </div>
  </form>
}
