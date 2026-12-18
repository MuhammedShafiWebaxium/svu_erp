import { Dialog } from '@animate-ui/react/primitives/radix-ui/dialog'
import { DropdownMenu } from 'radix-ui'
import { useState, useEffect } from 'react'
import { createFileRoute, Link, redirect } from '@tanstack/react-router'
import {
  RefreshCw, GraduationCap, AlertCircle,
  ClipboardList, Folder, Briefcase, X, BookOpen, ChevronDown,
} from 'lucide-react'
import AdminPageShell from '../components/AdminPageShell'
import ProgramTable from '../components/ProgramTable'
import StudentLevelControl from '../components/StudentLevelControl'
import { currentStudentLevel, evaluationCompleted, type StudentLevels } from '../lib/studentLevels'
import PreAdmissionDetailsModal from '../components/PreAdmissionDetailsModal'
import { Modal } from '../components/ui/Controls'
import { useToast } from '../components/ui/AppToasts'

export const Route = createFileRoute('/_workspace/students')({
  validateSearch: (search: Record<string, unknown>): { evaluation?: 'pre' | 'completed' } =>
    search.evaluation === 'pre' || search.evaluation === 'completed' ? { evaluation: search.evaluation } : {},
  beforeLoad: () => {
    if (typeof window === 'undefined') return
    const hasAuth = localStorage.getItem('staff-session') || localStorage.getItem('current-student')
    if (!hasAuth) throw redirect({ to: '/admin/login' })
  },
  component: StudentDirectoryRoute,
})

function StudentDirectoryRoute() {
  const { evaluation } = Route.useSearch()
  return <StudentDirectoryPage key={evaluation ?? 'all'} evaluation={evaluation} />
}

function StudentActions({ student, onAcademic, onLegacyReport }: {
  student: DbStudent; onAcademic: (tab: ModalTab) => void; onLegacyReport: () => void
}) {
  const [downloading, setDownloading] = useState(false)
  const notify = useToast()
  async function download(format: 'pdf' | 'word') {
    setDownloading(true)
    try {
      const { downloadEvaluationReport } = await import('../lib/evaluationReport')
      await downloadEvaluationReport(student._id, format)
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Could not download the evaluation report.', 'error')
    } finally { setDownloading(false) }
  }
  const subjects = getStudentSubs(student)
  const completed = evaluationCompleted(student.evaluation?.evaluationStatus)
  return <DropdownMenu.Root modal={false}>
    <DropdownMenu.Trigger className="ui-button whitespace-nowrap" aria-busy={downloading}
      aria-label={'Actions for ' + (student.personalDetails?.name || 'student')}>
      {downloading ? 'Downloading…' : 'Actions'} <ChevronDown size={15} aria-hidden="true" />
    </DropdownMenu.Trigger>
    <DropdownMenu.Portal>
      <DropdownMenu.Content align="end" sideOffset={6} className="ui-menu w-48">
        {student.evaluation?.hasOutcome ? <DropdownMenu.Item asChild className="ui-option">
          <Link to="/pre-evaluation/$studentId" params={{ studentId: student._id }}>View evaluation</Link>
        </DropdownMenu.Item> : <DropdownMenu.Item className="ui-option" onSelect={onLegacyReport}>View evaluation</DropdownMenu.Item>}
        {completed && <>
          <DropdownMenu.Item className="ui-option" disabled={downloading} onSelect={() => void download('pdf')}>Download PDF</DropdownMenu.Item>
          <DropdownMenu.Item className="ui-option" disabled={downloading} onSelect={() => void download('word')}>Download Word</DropdownMenu.Item>
        </>}
        <DropdownMenu.Separator className="my-1 border-t border-line" />
        {(['assignments', 'projects', 'internships'] as const).map(tab => <DropdownMenu.Item key={tab} className="ui-option capitalize"
          onSelect={() => onAcademic(tab)}>{tab}{subjects[tab].length ? ` (${subjects[tab].length})` : ''}</DropdownMenu.Item>)}
      </DropdownMenu.Content>
    </DropdownMenu.Portal>
  </DropdownMenu.Root>
}

function EvaluationLink({ student }: { student: DbStudent }) {
  return <Link className="ui-button" to="/pre-evaluation/$studentId" params={{ studentId: student._id }}>
    <ClipboardList size={16} aria-hidden="true" />
    {student.evaluation?.evaluationStatus === 'In Progress' ? 'Continue evaluation' : 'Start evaluation'}
  </Link>
}

interface EvalSubject {
  btuSubjectCode?: string
  btuSubjectTitle?: string
  subjectCode?: string
  semester?: number
  credits?: number
  examBatch?: string
  examBatchSr?: string
  examStatus?: string
  examSession?: string
  examSessionSr?: string
  mark?: number | string
  grade?: string
  equalized?: string
}

interface DbStudent {
  _id: string
  enrollmentID?: string
  applicationID?: string
  university?: string
  studyMode?: string
  status?: string
  isProfileVerified?: boolean
  isFeeCompleted?: boolean
  studentLevels?: StudentLevels
  enrollmentConfirmed?: boolean
  personalDetails?: {
    name?: string
    email?: string
    mobileNumber?: string | number
    category?: string
    dateOfBirth?: string
  }
  academicDetails?: {
    nameOfPrograme?: string
    branch?: string
    academicSession?: string
  }
  evaluation?: {
    approvalStage?: number
    evaluationStatus?: string
    hasOutcome?: boolean
    subjects?: EvalSubject[]
  }
  branch?: string | { name?: string; shortCode?: string; [key: string]: unknown }
  createdAt?: string
  importedAt?: string
  course?: { name?: string }
}

function StudentProfileLink({ student }: { student: DbStudent }) {
  const [open, setOpen] = useState(false)
  const name = student.personalDetails?.name || 'Unnamed student'
  const trigger = <button type="button" className="text-left font-semibold underline decoration-line underline-offset-4 hover:text-primary">
    {name}
  </button>
  // Students admitted here use the application UUID with a "pre-" prefix.
  if (student._id.startsWith('pre-')) {
    return <PreAdmissionDetailsModal id={student._id.slice(4)} name={name} trigger={trigger} />
  }
  const branch = typeof student.branch === 'object' ? student.branch.name : student.branch
  const fields = {
    Email: student.personalDetails?.email,
    Phone: student.personalDetails?.mobileNumber,
    'Date of birth': student.personalDetails?.dateOfBirth,
    Course: student.course?.name || student.academicDetails?.nameOfPrograme,
    Branch: branch || student.academicDetails?.branch,
    'Academic session': student.academicDetails?.academicSession,
    'Evaluation status': student.evaluation?.evaluationStatus || 'Pending',
  }

  return <Modal open={open} onOpenChange={setOpen} title={name} description="Student profile" wide trigger={trigger}>
    <dl className="grid gap-4 text-sm sm:grid-cols-2">
      {Object.entries(fields).map(([label, value]) => <div key={label} className="min-w-0">
        <dt className="text-muted">{label}</dt>
        <dd className="break-words font-medium">{value ?? '—'}</dd>
      </div>)}
    </dl>
  </Modal>
}

type ModalTab = 'assignments' | 'projects' | 'internships'

const PROJECT_LABELS: Record<string, string> = {
  'M.I.P.R.S': 'Mini Project',
  'M.A.P.R.S.I': 'Major Project I',
  'M.A.P.R.S.II': 'Major Project II',
  'I.R.S': 'Internship',
}

const ASSIGNMENT_DATES: Record<string, string> = {
  'Dec-2024': '30th October 2024', 'June-2025': '30th April 2025',
  'Dec-2025': '30th October 2025', 'June-2026': '30th April 2026',
  'Dec-2026': '30th October 2026', 'June-2027': '30th April 2027',
}

function getStudentSubs(student: DbStudent) {
  const subjects = student.evaluation?.subjects || []
  const reappear = subjects.filter(
    s => s.equalized === 'reappear' || s.equalized === 're-submission' || s.equalized === 'improvement'
  )
  return {
    assignments: reappear.filter(s => s.examStatus === 'A.E.B.T.U.C'),
    projects: reappear.filter(s => ['M.I.P.R.S', 'M.A.P.R.S.I', 'M.A.P.R.S.II'].includes(s.examStatus || '')),
    internships: reappear.filter(s => s.examStatus === 'I.R.S'),
  }
}

/* ── Modal ─────────────────────────────────────────────────────────── */
function StudentAcademicModal({
  student,
  defaultTab,
  onClose,
}: {
  student: DbStudent
  defaultTab: ModalTab
  onClose: () => void
}) {
  const [tab, setTab] = useState<ModalTab>(defaultTab)
  const { assignments, projects, internships } = getStudentSubs(student)
  const name = student.personalDetails?.name || 'Student'

  const tabs: { id: ModalTab; label: string; icon: React.ElementType; subs: EvalSubject[] }[] = [
    { id: 'assignments', label: 'Assignments', icon: ClipboardList, subs: assignments },
    { id: 'projects',    label: 'Projects',    icon: Folder,        subs: projects    },
    { id: 'internships', label: 'Internships', icon: Briefcase,     subs: internships },
  ]
  const activeTab = tabs.find(t => t.id === tab)!
  const subs = activeTab.subs
  const totalCredits = subs.reduce((s, x) => s + (Number(x.credits) || 0), 0)
  const semCount = [...new Set(subs.map(s => s.semester).filter(Boolean))].length

  return (
    <Dialog.Root open onOpenChange={open => { if (!open) onClose() }}>
      <Dialog.Portal>
      <Dialog.Overlay className="ui-overlay" />
      <Dialog.Content className="ui-dialog ui-dialog-wide flex flex-col">
        <Dialog.Description className="sr-only">Academic details for this student.</Dialog.Description>

        {/* Header */}
        <div className="flex items-center gap-4 px-6 pt-5 pb-4 shrink-0">
          <div className="w-11 h-11 rounded-xl bg-[#ed143d]/10 border border-[#ed143d]/20 flex items-center justify-center shrink-0">
            <GraduationCap className="w-5 h-5 text-[#ed143d]" />
          </div>
          <div className="flex-1 min-w-0">
            <Dialog.Title className="text-base font-bold text-ink truncate">{name}</Dialog.Title>
            <p className="text-[11px] text-muted font-mono mt-0.5 truncate">
              {student.enrollmentID || student.applicationID || student._id}
            </p>
          </div>
          <Dialog.Close aria-label="Close academic details"
            className="p-2 rounded-lg text-muted hover:text-ink hover:bg-subtle transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </Dialog.Close>
        </div>

        {/* Segmented tab switcher */}
        <div className="px-6 pb-5 shrink-0">
          <div className="flex gap-1 p-1 bg-subtle rounded-xl">
            {tabs.map(t => {
              const Icon = t.icon
              const isActive = tab === t.id
              return (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg text-xs font-semibold transition-all duration-150 ${
                    isActive
                      ? 'bg-[#ed143d] text-white shadow-lg shadow-[#ed143d]/30'
                      : 'text-muted hover:text-ink hover:bg-subtle/50'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  {t.label}
                  <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold tabular-nums leading-none ${
                    isActive ? 'bg-white/20 text-ink' : 'bg-panel text-muted'
                  }`}>
                    {t.subs.length}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Scrollable body */}
        <div className="overflow-y-auto flex-1 px-6 pb-6 bg-panel custom-scrollbar">
          {subs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16">
              <div className="w-14 h-14 rounded-2xl bg-subtle/60 border border-line/40 flex items-center justify-center mb-4">
                <BookOpen className="w-7 h-7 text-muted" />
              </div>
              <p className="text-sm font-semibold text-muted">No {activeTab.label.toLowerCase()} pending</p>
              <p className="text-xs text-muted mt-1">This student has no {activeTab.label.toLowerCase()} to review.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Stats grid */}
              <div className="grid grid-cols-3 gap-2.5">
                {([
                  { label: 'Subjects',  value: subs.length  },
                  { label: 'Credits',   value: totalCredits },
                  { label: 'Semesters', value: semCount     },
                ] as { label: string; value: number }[]).map(stat => (
                  <div key={stat.label} className="bg-subtle/50 border border-line/40 rounded-xl p-3 text-center">
                    <p className="text-xl font-black text-ink tabular-nums">{stat.value}</p>
                    <p className="text-[11px] text-muted mt-0.5">{stat.label}</p>
                  </div>
                ))}
              </div>

              {/* Subject cards */}
              <div className="grid gap-2">
                {subs.map((sub, i) => {
                  const code      = sub.btuSubjectCode || sub.subjectCode || '—'
                  const title     = sub.btuSubjectTitle || '—'
                  const batch     = sub.examBatch || sub.examBatchSr || ''
                  const deadline  = tab === 'assignments' ? ASSIGNMENT_DATES[batch] : undefined
                  const typeLabel = tab !== 'assignments' ? (PROJECT_LABELS[sub.examStatus || ''] || sub.examStatus) : undefined

                  return (
                    <div key={i} className="relative bg-subtle/50 border border-line/40 rounded-xl overflow-hidden">
                      <div className="absolute left-0 inset-y-0 w-0.75 bg-[#ed143d]" />
                      <div className="pl-5 pr-4 pt-4 pb-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <p className="font-bold text-ink text-sm leading-snug">{title}</p>
                            <p className="text-[11px] font-mono text-muted mt-0.5">{code}</p>
                          </div>
                          {typeLabel && (
                            <span className="shrink-0 text-[10px] font-bold px-2 py-1 rounded-lg border bg-[#ed143d]/10 border-[#ed143d]/30 text-[#ed143d]">
                              {typeLabel}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-1.5 mt-3">
                          {sub.semester != null && (
                            <span className="text-[11px] bg-panel/60 text-ink px-2 py-0.5 rounded-md font-medium">Sem {sub.semester}</span>
                          )}
                          {sub.credits != null && (
                            <span className="text-[11px] bg-panel/60 text-ink px-2 py-0.5 rounded-md font-medium">{sub.credits} credits</span>
                          )}
                          {batch && (
                            <span className="text-[11px] bg-panel/60 text-ink px-2 py-0.5 rounded-md font-medium">{batch}</span>
                          )}
                          {(sub.examSession || sub.examSessionSr) && (
                            <span className="text-[11px] bg-panel/60 text-ink px-2 py-0.5 rounded-md font-medium">{sub.examSession || sub.examSessionSr}</span>
                          )}
                        </div>
                        {deadline && (
                          <div className="mt-3 pt-3 border-t border-line/40 flex items-center gap-2 text-xs text-[#ed143d]">
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            <span>Deadline: <strong>{deadline}</strong></span>
                          </div>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/* ── Page ───────────────────────────────────────────────────────────── */
function StudentDirectoryPage({ evaluation }: { evaluation?: 'pre' | 'completed' }) {
  const heading = evaluation === 'pre' ? 'Pre-Evaluation' : evaluation === 'completed' ? 'Completed Evaluation' : 'SVU Student Directory'
  const [students, setStudents] = useState<DbStudent[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [modalStudent, setModalStudent] = useState<DbStudent | null>(null)
  const [modalTab, setModalTab] = useState<ModalTab>('assignments')

  const loadStudents = async () => {
    setIsLoading(true)
    setErrorMsg(null)
    try {
      const params = new URLSearchParams({ directory: '1' })
      if (evaluation) params.set('evaluation', evaluation)
      const res = await fetch('/api/students?' + params)
      const data = await res.json()
      if (data.success) {
        setStudents(data.students)
      } else {
        setErrorMsg(data.error || 'Failed to fetch student records from PostgreSQL.')
      }
    } catch (err) {
      setErrorMsg((err as Error).message)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => { void loadStudents() }, [evaluation])

  const openEvaluationReport = (student: DbStudent) => {
    localStorage.setItem('admin-preview-student', JSON.stringify(student))
    window.open('/report?admin=1', '_blank', 'noopener')
  }

  const openModal = (student: DbStudent, tab: ModalTab) => {
    setModalStudent(student)
    setModalTab(tab)
  }

  const byId = new Map(students.map(student => [student._id, student]))
  const levelColumn = evaluation ? [] : ['Level']
  const rows = students.map(student => {
    const date = (student.createdAt || student.importedAt || '').slice(0, 10)
    const branch = typeof student.branch === 'object' ? student.branch.name : student.branch
    return { id: student._id, dates: { start: date, end: date }, cells: [
      student.personalDetails?.name || 'Unnamed student', student.personalDetails?.email ?? null,
      student.personalDetails?.mobileNumber?.toString() ?? null,
      student.course?.name || student.academicDetails?.nameOfPrograme || null,
      branch || student.academicDetails?.branch || null,
      student.evaluation?.evaluationStatus || 'Pending',
      ...(evaluation ? [] : [currentStudentLevel(student.studentLevels ?? {}, student.enrollmentConfirmed)]),
      date || null,
    ] }
  })
  return <AdminPageShell>
    <section className="workspace-content space-y-5">
      <header className="workspace-heading">
        <h1>{heading}</h1>
        <button type="button" className="ui-button" disabled={isLoading} onClick={() => void loadStudents()}>
          <RefreshCw size={16} aria-hidden="true" /> Refresh
        </button>
      </header>
      {errorMsg && <p role="alert" className="rounded-xl border border-line bg-panel p-4">{errorMsg}</p>}
      {isLoading && !students.length ? <p role="status">Loading students…</p> :
        (!errorMsg || students.length > 0) && <ProgramTable
          columns={['Student', 'Email', 'Phone', 'Course', 'Branch', 'Evaluation status', ...levelColumn, 'Date added']}
          facets={['Course', 'Branch', 'Evaluation status', ...levelColumn]} rows={rows} dateLabel="Date added range"
          emptyMessage={evaluation === 'pre' ? 'No students awaiting evaluation.' : evaluation === 'completed' ? 'No completed evaluations yet.' : 'No student records yet.'} renderCell={(id, column) => {
            const student = byId.get(id)
            if (!student) return undefined
            if (column === 'Student') return <StudentProfileLink student={student} />
            if (column === 'Level') return <StudentLevelControl studentId={id}
              name={student.personalDetails?.name || 'Unnamed student'}
              levels={student.studentLevels ?? {}} enrollment={student.enrollmentID} enrollmentConfirmed={student.enrollmentConfirmed}
              evaluated={evaluationCompleted(student.evaluation?.evaluationStatus)}
              onSaved={update => setStudents(previous => previous.map(item => {
                if (item._id !== id) return item
                if (update.kind === 'enrollment') return { ...item, enrollmentID: update.enrollment, enrollmentConfirmed: true }
                return { ...item, studentLevels: { ...item.studentLevels, [update.key]: update.completed } }
              }))} />
            return undefined
          }} renderActions={id => {
            const student = byId.get(id)
            if (!student) return null
            return evaluation === 'pre' ? <EvaluationLink student={student} /> :
              <StudentActions student={student} onAcademic={tab => openModal(student, tab)}
                onLegacyReport={() => openEvaluationReport(student)} />
          }} />}
      {modalStudent && <StudentAcademicModal student={modalStudent} defaultTab={modalTab} onClose={() => setModalStudent(null)} />}
    </section>
  </AdminPageShell>
}
