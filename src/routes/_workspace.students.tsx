import { Dialog } from '@animate-ui/react/primitives/radix-ui/dialog'
import { useState, useEffect } from 'react'
import { createFileRoute, Link, redirect } from '@tanstack/react-router'
import {
  Search, RefreshCw, GraduationCap, CheckCircle2,
  AlertCircle, Building2, Award, ChevronLeft, ChevronRight,
  ClipboardList, Folder, Briefcase, X, BookOpen,
} from 'lucide-react'
import AdminPageShell from '../components/AdminPageShell'
import { APP_URL } from '../lib/config'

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
    subjects?: EvalSubject[]
  }
  branch?: string | { name?: string; shortCode?: string; [key: string]: unknown }
  createdAt?: string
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

const PAGE_SIZE = 20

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
  const [searchQuery, setSearchQuery] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [modalStudent, setModalStudent] = useState<DbStudent | null>(null)
  const [modalTab, setModalTab] = useState<ModalTab>('assignments')

  const loadStudents = async (query: string = '') => {
    setIsLoading(true)
    setErrorMsg(null)
    try {
      const params = new URLSearchParams({ q: query })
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

  useEffect(() => {
    const timer = setTimeout(() => {
      loadStudents(searchQuery)
      setCurrentPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [searchQuery])

  const totalPages = Math.ceil(students.length / PAGE_SIZE)
  const pagedStudents = students.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  const getPageNumbers = () => {
    const pages: (number | '...')[] = []
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i)
    } else {
      pages.push(1)
      if (currentPage > 3) pages.push('...')
      for (let i = Math.max(2, currentPage - 1); i <= Math.min(totalPages - 1, currentPage + 1); i++) pages.push(i)
      if (currentPage < totalPages - 2) pages.push('...')
      pages.push(totalPages)
    }
    return pages
  }

  const openEvaluationReport = (student: DbStudent) => {
    localStorage.setItem('admin-preview-student', JSON.stringify(student))
    window.open(`${APP_URL}/report?admin=1`, '_blank')
  }

  const openModal = (student: DbStudent, tab: ModalTab) => {
    setModalStudent(student)
    setModalTab(tab)
  }

  return (
    <AdminPageShell>
    <div className="p-4 sm:p-6 md:p-10 max-w-7xl mx-auto space-y-6 sm:space-y-8 min-h-screen bg-canvas text-ink">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-line pb-6">
        <div>
          <h1 className="text-xl sm:text-2xl md:text-3xl font-black tracking-tight text-ink">{heading}</h1>
          <p className="text-sm text-muted mt-1">
            {evaluation === 'pre' ? 'Students awaiting evaluation or whose evaluation is still in progress.'
              : evaluation === 'completed' ? 'Students whose evaluation is complete.' : 'Browse Swami Vivekanand University student records.'}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => loadStudents(searchQuery)}
            className="p-2.5 rounded-xl border border-line bg-panel text-muted hover:text-ink transition-colors"
            title="Refresh database records"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Search Filter Bar */}
      <div className="flex items-center space-x-4 max-w-lg">
        <div className="relative w-full">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <input
            type="text"
            placeholder="Search SVU students by name, ID, email, or program..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-panel border border-line rounded-xl text-sm text-ink placeholder-slate-500 transition-all"
          />
        </div>
      </div>

      {/* Error Message */}
      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-sm font-semibold flex items-center gap-2">
          <AlertCircle className="w-5 h-5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Loading / Empty states */}
      {isLoading && students.length === 0 && (
        <div className="p-8 text-center text-muted bg-panel/90 border border-line rounded-2xl">
          <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-[#ed143d]" />
          <span>Loading SVU database records...</span>
        </div>
      )}
      {!isLoading && students.length === 0 && (
        <div className="p-8 text-center text-muted bg-panel/90 border border-line rounded-2xl">
          {searchQuery ? 'No records match your search.' : evaluation === 'pre' ? 'No students awaiting evaluation.'
            : evaluation === 'completed' ? 'No completed evaluations yet.' : 'No student records yet.'}
        </div>
      )}

      {students.length > 0 && (
        <>
          {/* Mobile top bar: count + page controls */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between md:hidden">
              <p className="text-xs text-muted">
                Showing {(currentPage - 1) * PAGE_SIZE + 1}–{Math.min(currentPage * PAGE_SIZE, students.length)} of {students.length}
              </p>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="p-1.5 rounded-lg border border-line bg-panel text-muted hover:text-ink disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-2 text-xs font-semibold text-ink">{currentPage} / {totalPages}</span>
                <button
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  className="p-1.5 rounded-lg border border-line bg-panel text-muted hover:text-ink disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* Mobile card list */}
          <div className="flex flex-col gap-3 md:hidden">
            {pagedStudents.map((student) => {
              const { assignments, projects, internships } = getStudentSubs(student)
              return (
                <div key={student._id} className="bg-panel/90 border border-line rounded-2xl p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-ink truncate">{student.personalDetails?.name || 'Unnamed Student'}</p>
                      <p className="text-xs font-mono font-bold text-[#ed143d] mt-0.5">
                        {student.enrollmentID || student.applicationID || student._id}
                      </p>
                    </div>
                    <span className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
                      student.isProfileVerified
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                        : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                    }`}>
                      <CheckCircle2 className="w-3 h-3" />
                      {student.isProfileVerified ? 'Verified' : 'Pending'}
                    </span>
                  </div>

                  <div className="space-y-1 text-xs text-muted">
                    {student.personalDetails?.email && (
                      <p className="truncate">{student.personalDetails.email}</p>
                    )}
                    {student.personalDetails?.mobileNumber && (
                      <p className="font-mono text-muted">{student.personalDetails.mobileNumber}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
                    <span className="flex items-center gap-1 text-ink">
                      <GraduationCap className="w-3.5 h-3.5 text-muted shrink-0" />
                      <span className="truncate max-w-45">{student.academicDetails?.nameOfPrograme || 'General Program'}</span>
                    </span>
                    {student.branch && (
                      <span className="text-muted">{typeof student.branch === 'object' ? student.branch?.name : student.branch}</span>
                    )}
                    <span className="flex items-center gap-1 text-ink">
                      <Building2 className="w-3.5 h-3.5 text-muted shrink-0" />
                      {'SVU'}
                    </span>
                    <span className="font-mono text-amber-400">{student.studyMode || 'Credit Transfer'}</span>
                    {student.createdAt && (
                      <span className="text-muted font-mono">
                        Imported: {(() => { const d = new Date(student.createdAt!); return isNaN(d.getTime()) ? '—' : `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}` })()}
                      </span>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="grid grid-cols-2 gap-2">
                    {evaluation === 'pre' && <div className="col-span-2">
                      <EvaluationLink student={student} />
                    </div>}
                    <button
                      onClick={() => openEvaluationReport(student)}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#ed143d]/10 border border-[#ed143d]/30 text-[#ed143d] text-xs font-semibold hover:bg-[#ed143d]/20 transition-colors"
                    >
                      <Award className="w-3.5 h-3.5" />
                      Eval Report
                    </button>
                    <button
                      onClick={() => openModal(student, 'assignments')}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-blue-500/10 border border-blue-500/30 text-blue-400 text-xs font-semibold hover:bg-blue-500/20 transition-colors"
                    >
                      <ClipboardList className="w-3.5 h-3.5" />
                      Assignments {assignments.length > 0 && <span className="ml-0.5 text-[10px] font-bold">({assignments.length})</span>}
                    </button>
                    <button
                      onClick={() => openModal(student, 'projects')}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-violet-500/10 border border-violet-500/30 text-violet-400 text-xs font-semibold hover:bg-violet-500/20 transition-colors"
                    >
                      <Folder className="w-3.5 h-3.5" />
                      Projects {projects.length > 0 && <span className="ml-0.5 text-[10px] font-bold">({projects.length})</span>}
                    </button>
                    <button
                      onClick={() => openModal(student, 'internships')}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold hover:bg-emerald-500/20 transition-colors"
                    >
                      <Briefcase className="w-3.5 h-3.5" />
                      Internships {internships.length > 0 && <span className="ml-0.5 text-[10px] font-bold">({internships.length})</span>}
                    </button>
                  </div>
                </div>
              )
            })}
          </div>

          {/* Desktop table */}
          <div className="hidden md:block bg-panel/90 border border-line rounded-2xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-panel border-b-2 border-line text-ink uppercase text-sm tracking-[0.12em]">
                    <th className="p-4 font-bold">Name & Contact</th>
                    <th className="p-4 font-bold">Program / Branch</th>
                    <th className="p-4 font-bold">Imported On</th>
                    <th className="p-4 font-bold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/60">
                  {pagedStudents.map((student) => {
                    const { assignments, projects, internships } = getStudentSubs(student)
                    return (
                      <tr key={student._id} className="hover:bg-subtle/40 transition-colors">
                        <td className="p-4">
                          <p className="font-semibold text-ink">{student.personalDetails?.name || 'Unnamed Student'}</p>
                          <p className="text-xs text-muted">{student.personalDetails?.email || 'N/A'}</p>
                          {student.personalDetails?.mobileNumber && (
                            <p className="text-xs text-muted font-mono">{student.personalDetails.mobileNumber}</p>
                          )}
                          {student.personalDetails?.dateOfBirth && (
                            <p className="text-xs text-muted mt-0.5">{(() => { const d = new Date(student.personalDetails.dateOfBirth!); return isNaN(d.getTime()) ? student.personalDetails.dateOfBirth : `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}` })()}</p>
                          )}
                        </td>
                        <td className="p-4 text-ink">
                          <div className="flex items-center gap-1.5">
                            <GraduationCap className="w-4 h-4 text-muted shrink-0" />
                            <span className="truncate max-w-50">
                              {student.academicDetails?.nameOfPrograme || 'General Program'}
                            </span>
                          </div>
                          {student.branch && (
                            <p className="text-xs text-muted mt-1 ml-5.5">{typeof student.branch === 'object' ? student.branch?.name : student.branch}</p>
                          )}
                        </td>
                        <td className="p-4 text-muted">
                          {student.createdAt ? (
                            <span className="text-xs font-mono">
                              {(() => { const d = new Date(student.createdAt!); return isNaN(d.getTime()) ? '—' : `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}` })()}
                            </span>
                          ) : <span className="text-xs text-muted">—</span>}
                        </td>
                        <td className="p-4">
                          <div className="flex flex-wrap gap-2">
                            {evaluation === 'pre' && <EvaluationLink student={student} />}
                            <button
                              onClick={() => openEvaluationReport(student)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-line bg-subtle text-xs font-medium text-ink hover:bg-subtle hover:text-ink transition-colors"
                            >
                              <Award className="w-3.5 h-3.5" /> Report
                            </button>
                            <button
                              onClick={() => openModal(student, 'assignments')}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-line bg-subtle text-xs font-medium text-ink hover:bg-subtle hover:text-ink transition-colors"
                            >
                              <ClipboardList className="w-3.5 h-3.5" /> Assignments
                              {assignments.length > 0 && <span className="ml-0.5 text-ink">({assignments.length})</span>}
                            </button>
                            <button
                              onClick={() => openModal(student, 'projects')}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-line bg-subtle text-xs font-medium text-ink hover:bg-subtle hover:text-ink transition-colors"
                            >
                              <Folder className="w-3.5 h-3.5" /> Projects
                              {projects.length > 0 && <span className="ml-0.5 text-ink">({projects.length})</span>}
                            </button>
                            <button
                              onClick={() => openModal(student, 'internships')}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-line bg-subtle text-xs font-medium text-ink hover:bg-subtle hover:text-ink transition-colors"
                            >
                              <Briefcase className="w-3.5 h-3.5" /> Internships
                              {internships.length > 0 && <span className="ml-0.5 text-ink">({internships.length})</span>}
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Bottom pagination */}
          <div className={`flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 ${totalPages <= 1 ? 'md:flex hidden' : ''}`}>
            <p className="text-xs text-muted order-2 sm:order-1">
              {totalPages > 1
                ? `Showing ${(currentPage - 1) * PAGE_SIZE + 1}–${Math.min(currentPage * PAGE_SIZE, students.length)} of ${students.length} students`
                : `${students.length} student${students.length !== 1 ? 's' : ''} total`}
            </p>
            {totalPages > 1 && (
              <div className="flex items-center gap-1 order-1 sm:order-2">
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="p-2 rounded-lg border border-line bg-panel text-muted hover:text-ink disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                {getPageNumbers().map((page, i) =>
                  page === '...' ? (
                    <span key={`ellipsis-${i}`} className="px-2 text-muted text-sm select-none">…</span>
                  ) : (
                    <button
                      key={page}
                      onClick={() => setCurrentPage(page)}
                      className={`min-w-9 h-9 rounded-lg border text-xs font-semibold transition-colors ${
                        currentPage === page
                          ? 'bg-[#ed143d] border-[#ed143d] text-white'
                          : 'border-line bg-panel text-muted hover:text-ink'
                      }`}
                    >
                      {page}
                    </button>
                  )
                )}
                <button
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  className="p-2 rounded-lg border border-line bg-panel text-muted hover:text-ink disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </div>

    {/* Academic detail modal */}
    {modalStudent && (
      <StudentAcademicModal
        student={modalStudent}
        defaultTab={modalTab}
        onClose={() => setModalStudent(null)}
      />
    )}

    </AdminPageShell>
  )
}
