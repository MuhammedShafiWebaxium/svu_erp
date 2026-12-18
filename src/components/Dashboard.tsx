import { useToast } from './ui/AppToasts'
import { Link } from '@tanstack/react-router'
import { PageHeading } from './ui/Workspace'
import { Choice, FormError, Modal } from './ui/Controls'
import { DatePicker } from './ui/DatePicker'
import { assignmentSchema, formError } from '../lib/formSchemas'
import { useCampusTheme } from './ui/Theme'
import React, { useEffect, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { motion } from 'motion/react';
import {
  Users,
  BookOpen,
  Briefcase,
  Folder,
  Video,
  LifeBuoy,
  Plus,
  ChevronRight,
  TrendingUp,
  CheckCircle2,
  Clock,
  GraduationCap,
  X,
  BarChart3,
  Layers,
  ArrowUpRight,
  Activity,
  UserPlus,
  LogOut,
} from 'lucide-react';
import { 
  Tooltip, 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell 
} from 'recharts';
import StudentDashboard, { LoggedInStudent } from './StudentDashboard';
import AdminNavbar from './AdminNavbar';
import { useStaffWorkspace } from './StaffWorkspaceContext';
import type { AdminSection } from './AdminSidebar';
import AdminTicketDesk from './AdminTicketDesk';
import AdminAnnouncementDesk from './AdminAnnouncementDesk';
import NotificationCenter from './NotificationCenter';

export interface Student {
  id: string;
  name: string;
  email: string;
  department: string;
  gpa: number | string;
  status: string;
  batch: string;
  attendance: string;
}

export interface Assignment {
  id: string;
  title: string;
  course: string;
  deadline: string;
  submitted: number;
  total: number;
  status: string;
  priority: string;
}

export interface Internship {
  id: string;
  company: string;
  role: string;
  location: string;
  stipend: string;
  applicants: number;
  status: string;
  logo: string;
}

export interface Project {
  id: string;
  title: string;
  lead: string;
  tech: string[];
  progress: number;
  status: string;
  category: string;
}

export interface ClassItem {
  id: string;
  title: string;
  code: string;
  instructor: string;
  time: string;
  room: string;
  status: string;
  students: number;
}

export interface Ticket {
  id: string;
  subject: string;
  user: string;
  category: string;
  priority: string;
  status: string;
  time: string;
}

interface ChartRow {
  month: string
  year: number
  enrollments: number
  assignments: number
  tickets: number
}

interface PieEntry {
  name: string
  value: number
  color: string
}

const PRIORITY_LABEL: Record<string, string> = {
  low: 'Low', normal: 'Medium', high: 'High', urgent: 'Urgent',
}
const STATUS_LABEL: Record<string, string> = {
  open: 'Open', in_progress: 'In Progress', resolution_pending: 'Pending',
  resolved: 'Resolved', closed: 'Closed',
}

function mapStudentFromDB(s: Record<string, unknown>): Student {
  const personal = (s.personalDetails || {}) as Record<string, unknown>
  const academic = (s.academicDetails || {}) as Record<string, unknown>
  const branch = (typeof s.branch === 'object' && s.branch ? s.branch : {}) as Record<string, unknown>
  return {
    id: String(s.enrollmentID || s.applicationID || s._id || ''),
    name: String(personal.name || 'Unknown'),
    email: String(personal.email || ''),
    department: String(academic.nameOfPrograme || branch.name || 'General'),
    gpa: 'N/A',
    status: s.status === 'student' ? 'Active' : String(s.status || 'Active'),
    batch: String(s.admissionBatch || 'N/A'),
    attendance: 'N/A',
  }
}

function mapAssignmentFromDB(a: Record<string, unknown>): Assignment {
  return {
    id: String(a._id || ''),
    title: String(a.title || ''),
    course: String(a.course || ''),
    deadline: String(a.deadline || ''),
    submitted: Number(a.submitted ?? 0),
    total: Number(a.total ?? 50),
    status: String(a.status || 'Active'),
    priority: String(a.priority || 'Medium'),
  }
}

function mapClassFromDB(c: Record<string, unknown>): ClassItem {
  return {
    id: String(c._id || ''),
    title: String(c.title || ''),
    code: String(c.code || ''),
    instructor: String(c.instructor || ''),
    time: String(c.time || 'TBD'),
    room: String(c.room || 'TBD'),
    status: String(c.status || 'Upcoming'),
    students: Number(c.students ?? 0),
  }
}

function mapInternshipFromDB(i: Record<string, unknown>): Internship {
  return {
    id: String(i._id || ''),
    company: String(i.company || ''),
    role: String(i.role || ''),
    location: String(i.location || 'Remote'),
    stipend: String(i.stipend || 'N/A'),
    applicants: Number(i.applicants ?? 0),
    status: String(i.status || 'Open'),
    logo: String(i.logo || '🏢'),
  }
}

function mapProjectFromDB(p: Record<string, unknown>): Project {
  return {
    id: String(p._id || ''),
    title: String(p.title || ''),
    lead: String(p.lead || ''),
    tech: Array.isArray(p.tech) ? p.tech.map(String) : [],
    progress: Number(p.progress ?? 0),
    status: String(p.status || 'Development'),
    category: String(p.category || 'General'),
  }
}

function mapTicketFromDB(t: Record<string, unknown>): Ticket {
  const ref = t.lastMessageAt || t.createdAt
  let timeAgo = 'Unknown'
  if (ref) {
    const diff = Date.now() - new Date(String(ref)).getTime()
    const mins = Math.floor(diff / 60000)
    if (mins < 60) timeAgo = `${mins} min${mins === 1 ? '' : 's'} ago`
    else {
      const hrs = Math.floor(mins / 60)
      if (hrs < 24) timeAgo = `${hrs} hour${hrs === 1 ? '' : 's'} ago`
      else {
        const days = Math.floor(hrs / 24)
        timeAgo = `${days} day${days === 1 ? '' : 's'} ago`
      }
    }
  }
  const cat = String(t.category || 'general')
  return {
    id: String(t._id || ''),
    subject: String(t.subject || ''),
    user: String(t.studentName || 'Unknown'),
    category: cat.charAt(0).toUpperCase() + cat.slice(1),
    priority: PRIORITY_LABEL[String(t.priority || 'normal')] || 'Medium',
    status: STATUS_LABEL[String(t.status || 'open')] || 'Open',
    time: timeAgo,
  }
}

interface ModernCardProps {
  title: string;
  value: string | number;
  change?: string;
  icon: React.ElementType;
  subtitle: string;
  highlightColor?: string;
  onClick?: () => void;
}

const ModernCard: React.FC<ModernCardProps> = ({ title, value, change, icon: Icon, subtitle, highlightColor = '#ed143d', onClick }) => {
  return (
    <button type="button"
      onClick={onClick}
      className="kpi-card group relative overflow-hidden rounded-xl border border-line bg-panel p-5 text-left"
    >
      <div className="flex items-center justify-between mb-4">
        <span className="text-muted text-sm font-medium tracking-wide">{title}</span>
        <div className="kpi-icon rounded-xl bg-subtle/80 p-3 text-[#ed143d]">
          <Icon className="w-5 h-5" />
        </div>
      </div>

      <div className="flex items-baseline space-x-3 mb-2">
        <span className="text-3xl font-extrabold text-ink tracking-tight">{value}</span>
        {change && (
          <span className="inline-flex items-center text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <TrendingUp className="w-3 h-3 mr-1" />
            {change}
          </span>
        )}
      </div>

      <p className="text-xs text-muted flex items-center justify-between">
        <span>{subtitle}</span>
        <ArrowUpRight className="kpi-arrow h-4 w-4 text-muted" />
      </p>
    </button>
  );
};

export default function Dashboard() {
  const navigate = useNavigate();
  const theme = useCampusTheme()
  const { activeTab, setActiveTab, toggleNavigation, setTicketCount } = useStaffWorkspace()
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [students, setStudents] = useState<Student[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [internships, setInternships] = useState<Internship[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  useEffect(() => { setTicketCount(tickets.filter(ticket => ticket.status === 'Open').length) }, [tickets, setTicketCount]);
  const [chartData, setChartData] = useState<ChartRow[]>([]);
  const [categoryPieData, setCategoryPieData] = useState<PieEntry[]>([]);
  const [pendingVerifications, setPendingVerifications] = useState(0);
  const [feeIncomplete, setFeeIncomplete] = useState(0);
  const [ticketStats, setTicketStats] = useState({ open: 0, inProgress: 0, urgent: 0 });
  const [openCounts, setOpenCounts] = useState({ support: 0, academic: 0 });
  const [currentStudent, setCurrentStudent] = useState<LoggedInStudent | null>(null);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [assignmentError, setAssignmentError] = useState('');
  const [savingAssignment, setSavingAssignment] = useState(false);
  const showToast = useToast()

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const savedStudent = localStorage.getItem('current-student');
      if (savedStudent) {
        try {
          setCurrentStudent(JSON.parse(savedStudent));
        } catch {
          // invalid
        }
      }
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const adminHeaders = { 'Content-Type': 'application/json' };

    async function fetchDashboardData() {
      try {
        const results = await Promise.allSettled([
          fetch('/api/students').then(r => r.json()),
          fetch('/api/assignments').then(r => r.json()),
          fetch('/api/classes').then(r => r.json()),
          fetch('/api/internships').then(r => r.json()),
          fetch('/api/projects').then(r => r.json()),
          fetch('/api/support?action=allThreads&status=open', { headers: adminHeaders }).then(r => r.json()),
          fetch('/api/dashboard-stats', { headers: adminHeaders }).then(r => r.json()),
        ]);

        const [studentsRes, assignmentsRes, classesRes, internshipsRes, projectsRes, ticketsRes, statsRes] = results;

        if (studentsRes.status === 'fulfilled' && studentsRes.value?.success) {
          setStudents((studentsRes.value.students as Record<string, unknown>[]).map(mapStudentFromDB));
        }
        if (assignmentsRes.status === 'fulfilled' && assignmentsRes.value?.success) {
          setAssignments((assignmentsRes.value.assignments as Record<string, unknown>[]).map(mapAssignmentFromDB));
        }
        if (classesRes.status === 'fulfilled' && classesRes.value?.success) {
          setClasses((classesRes.value.classes as Record<string, unknown>[]).map(mapClassFromDB));
        }
        if (internshipsRes.status === 'fulfilled' && internshipsRes.value?.success) {
          setInternships((internshipsRes.value.internships as Record<string, unknown>[]).map(mapInternshipFromDB));
        }
        if (projectsRes.status === 'fulfilled' && projectsRes.value?.success) {
          setProjects((projectsRes.value.projects as Record<string, unknown>[]).map(mapProjectFromDB));
        }
        if (ticketsRes.status === 'fulfilled' && ticketsRes.value?.success) {
          const openThreads = ticketsRes.value.threads as Record<string, unknown>[]
          setTickets(openThreads.map(mapTicketFromDB));
          setOpenCounts({
            support: openThreads.filter(t => t.category !== 'assignment' && t.category !== 'project' && t.category !== 'internship').length,
            academic: openThreads.filter(t => t.category === 'assignment' || t.category === 'project' || t.category === 'internship').length,
          })
        }
        if (statsRes.status === 'fulfilled' && statsRes.value?.success) {
          setChartData(statsRes.value.monthlyData as ChartRow[]);
          setCategoryPieData(statsRes.value.departmentDistribution as PieEntry[]);
          setPendingVerifications(statsRes.value.pendingVerifications as number ?? 0);
          setFeeIncomplete(statsRes.value.feeIncomplete as number ?? 0);
          const ts = statsRes.value.ticketSummary as { open: number; inProgress: number; urgent: number };
          setTicketStats({ open: ts?.open ?? 0, inProgress: ts?.inProgress ?? 0, urgent: ts?.urgent ?? 0 });
        }
      } finally {
        setLoading(false);
      }
    }

    fetchDashboardData();
  }, []);

  const handleSignOutStudent = async () => {
    await fetch('/api/auth/logout', { method: 'POST' }).catch(console.error);
    if (typeof window !== 'undefined') {
      localStorage.removeItem('current-student');
    }
    setCurrentStudent(null);
    navigate({ to: '/login' });
  };

  if (currentStudent) {
    return <StudentDashboard student={currentStudent} onSignOut={handleSignOutStudent} />;
  }

  const chartTheme = theme === 'light'
    ? { grid: '#e2e8f0', axis: '#64748b', surface: '#ffffff', border: '#e2e8f0', text: '#0f172a' }
    : { grid: '#1e293b', axis: '#64748b', surface: '#0f172a', border: '#334155', text: '#ffffff' };


  const q = searchQuery.toLowerCase();
  const filteredInternships = q
    ? internships.filter(i => i.company.toLowerCase().includes(q) || i.role.toLowerCase().includes(q))
    : internships;
  const filteredClasses = q
    ? classes.filter(c => c.title.toLowerCase().includes(q) || c.instructor.toLowerCase().includes(q) || c.code.toLowerCase().includes(q))
    : classes;

  const navGroups = [
    {
      label: 'Overview',
      items: [{ id: 'dashboard', label: 'Dashboard', icon: BarChart3, badge: null }],
    },
    {
      label: 'Academics',
      items: [
        { id: 'students', label: 'Students', icon: Users, badge: null },
        { id: 'assignments', label: 'Assignments', icon: BookOpen, badge: assignments.length },
        { id: 'classes', label: 'Classes', icon: Video, badge: null },
      ],
    },
    {
      label: 'Career & Research',
      items: [
        { id: 'internships', label: 'Internships', icon: Briefcase, badge: internships.length },
        { id: 'projects', label: 'Projects', icon: Folder, badge: projects.length },
      ],
    },
    {
      label: 'Support',
      items: [
        { id: 'tickets',       label: 'Support Tickets', icon: LifeBuoy, badge: tickets.filter(t => t.status === 'Open').length },
        // { id: 'announcements', label: 'Announcements',   icon: Bell,     badge: null },
      ],
    },
  ];

  const handleResolveTicket = async (id: string) => {
    if (typeof window !== 'undefined') {

      try {
        await fetch('/api/support', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'updateStatus', threadId: id, status: 'resolved', actorName: 'Admin' }),
        });
      } catch { /* optimistic update continues regardless */ }
    }
    setTickets(prev => prev.map(t => t.id === id ? { ...t, status: 'Resolved' } : t));
    showToast('Ticket marked as resolved!');
  };

  const handleToggleClass = async (id: string) => {
    const cls = classes.find(c => c.id === id);
    if (!cls) return;
    const newStatus = cls.status === 'Live Now' ? 'Completed' : 'Live Now';
    if (typeof window !== 'undefined') {

      try {
        await fetch('/api/classes', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id, status: newStatus }),
        });
      } catch { /* optimistic update continues regardless */ }
    }
    setClasses(prev => prev.map(c => c.id === id ? { ...c, status: newStatus } : c));
    showToast('Class status updated!');
  };

  const handleAddSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (savingAssignment) return
    const result = assignmentSchema.safeParse(Object.fromEntries(new FormData(event.currentTarget)))
    if (!result.success) { setAssignmentError(formError(result.error)); return }
    setSavingAssignment(true)
    setAssignmentError('')
    try {
      const response = await fetch('/api/assignments', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(result.data),
      })
      const data = await response.json()
      if (!response.ok || !data.assignment) {
        setAssignmentError(data.error || 'Could not save the assignment.')
        return
      }
      setAssignments(previous => [mapAssignmentFromDB(data.assignment), ...previous])
      setIsModalOpen(false)
      showToast('Assignment created')
    } catch {
      setAssignmentError('Could not save the assignment. Try again.')
    } finally {
      setSavingAssignment(false)
    }
  }

  return (
    <div className="h-screen overflow-hidden bg-canvas text-ink font-sans selection:bg-[#ed143d] selection:text-white antialiased">
      


      <div className="min-h-full">

        <main className="h-screen overflow-y-auto bg-canvas lg:ml-[260px]">
          
          <AdminNavbar
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onToggleNavigation={toggleNavigation}
            notificationControl={<NotificationCenter recipientType="ADMIN" />}
          />

          <div className="workspace-content space-y-6">

            {activeTab === 'dashboard' && (
              <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
                className="space-y-8"
              >
                <PageHeading title="Dashboard" description="Review enrolment, coursework and student support activity."
                  actions={<Link to="/pre-admissions/new" className="ui-button ui-primary"><Plus size={17} /> Add pre admission</Link>} />

                {(() => {
                  const verifiedCount = students.length - pendingVerifications;
                  const verifiedRate = students.length > 0 ? Math.round((verifiedCount / students.length) * 100) : 0;
                  return (
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6">
                      <ModernCard
                        title="Total students"
                        value={loading ? '—' : students.length.toLocaleString()}
                        change={undefined}
                        icon={Users}
                        subtitle={loading ? 'Loading…' : `${verifiedCount} profiles verified`}
                        highlightColor="#ed143d"
                        onClick={() => navigate({ to: '/students' })}
                      />
                      <ModernCard
                        title="Pending verification"
                        value={loading ? '—' : pendingVerifications}
                        change={undefined}
                        icon={UserPlus}
                        subtitle={loading ? 'Loading…' : pendingVerifications > 0 ? `${pendingVerifications} profiles awaiting review` : 'All profiles verified'}
                        highlightColor="#f59e0b"
                        onClick={() => navigate({ to: '/students' })}
                      />
                      <ModernCard
                        title="Academic chats"
                        value={loading ? '—' : openCounts.academic}
                        change={undefined}
                        icon={BookOpen}
                        subtitle={loading ? 'Loading…' : openCounts.academic > 0 ? `${openCounts.academic} assignment & project queries` : 'No pending academic chats'}
                        highlightColor="#8b5cf6"
                        onClick={() => setActiveTab('assignments')}
                      />
                      <ModernCard
                        title="Open support tickets"
                        value={loading ? '—' : openCounts.support}
                        change={ticketStats.urgent > 0 ? `${ticketStats.urgent} Urgent` : ticketStats.inProgress > 0 ? `${ticketStats.inProgress} In Progress` : undefined}
                        icon={LifeBuoy}
                        subtitle={loading ? 'Loading…' : openCounts.support > 0 ? `${openCounts.support} awaiting response` : 'No open tickets'}
                        highlightColor="#ef4444"
                        onClick={() => setActiveTab('tickets')}
                      />
                    </div>
                  );
                })()}

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <div className="lg:col-span-2 overflow-hidden rounded-2xl border border-line bg-panel/80 shadow-sm backdrop-blur-xl">
                    <div className="flex flex-col gap-3 border-b border-line p-6 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <h3 className="text-lg font-bold text-ink flex items-center space-x-2">
                          <Activity className="w-5 h-5 text-[#ed143d]" />
                          <span>Campus Performance & Engagement</span>
                        </h3>
                        <p className="mt-1 text-xs text-muted">Six-month academic health and engagement summary</p>
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[520px] border-collapse text-left">
                        <thead>
                          <tr className="border-b border-line text-xs font-semibold text-muted">
                            <th className="px-6 py-4">Period</th>
                            <th className="px-4 py-4">New Students</th>
                            <th className="px-4 py-4">Assignments</th>
                            <th className="px-4 py-4">Support load</th>
                            <th className="px-6 py-4 text-right">Health</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-line/60">
                          {loading ? (
                            <tr>
                              <td colSpan={5} className="px-6 py-10 text-center text-sm text-muted">
                                Loading campus data…
                              </td>
                            </tr>
                          ) : chartData.length === 0 ? (
                            <tr>
                              <td colSpan={5} className="px-6 py-10 text-center text-sm text-muted">
                                No monthly data yet — data appears as students and activity are recorded.
                              </td>
                            </tr>
                          ) : chartData.map((row) => {
                            const health = row.tickets === 0 ? 'Excellent' : row.tickets <= 5 ? 'Strong' : 'Watch';
                            const healthClasses = health === 'Excellent'
                              ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-400'
                              : health === 'Strong'
                                ? 'border-[#ed143d]/30 bg-[#ed143d]/10 text-[#ed143d]'
                                : 'border-amber-500/20 bg-amber-500/10 text-amber-400';
                            const maxEnrollments = Math.max(...chartData.map(r => r.enrollments), 1);
                            const barWidth = Math.round((row.enrollments / maxEnrollments) * 100);

                            return (
                              <tr key={`${row.month}-${row.year}`} className="group transition-colors hover:bg-subtle/40">
                                <td className="px-6 py-4">
                                  <div className="flex items-center gap-3">
                                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-subtle text-xs font-extrabold text-white transition-colors group-hover:bg-[#ed143d]">
                                      {row.month}
                                    </span>
                                    <div>
                                      <p className="text-sm font-semibold text-ink">{row.month} {row.year}</p>
                                      <p className="text-[11px] text-muted">Monthly cycle</p>
                                    </div>
                                  </div>
                                </td>
                                <td className="px-4 py-4">
                                  <div className="flex items-center gap-3">
                                    <div className="h-1.5 w-16 overflow-hidden rounded-full bg-subtle">
                                      <div className="h-full rounded-full bg-[#ed143d]" style={{ width: `${barWidth}%` }} />
                                    </div>
                                    <span className="text-sm font-bold text-ink">{row.enrollments}</span>
                                  </div>
                                </td>
                                <td className="px-4 py-4">
                                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-subtle px-2.5 py-1 text-xs font-semibold text-ink">
                                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                                    {row.assignments} created
                                  </span>
                                </td>
                                <td className="px-4 py-4">
                                  <span className={`inline-flex rounded-lg px-2.5 py-1 text-xs font-semibold ${row.tickets === 0 ? 'bg-emerald-500/10 text-emerald-400' : row.tickets <= 5 ? 'bg-amber-500/10 text-amber-400' : 'bg-rose-500/20 text-rose-400'}`}>
                                    {row.tickets} ticket{row.tickets === 1 ? '' : 's'}
                                  </span>
                                </td>
                                <td className="px-6 py-4 text-right">
                                  <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${healthClasses}`}>
                                    <span className="h-1.5 w-1.5 rounded-full bg-current" />
                                    {health}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="bg-panel/80 border border-line rounded-2xl p-6 shadow-sm backdrop-blur-xl flex flex-col justify-between">
                    <div>
                      <h3 className="text-lg font-bold text-ink mb-1 flex items-center space-x-2">
                        <Layers className="w-5 h-5 text-[#ed143d]" />
                        <span>Department Distribution</span>
                      </h3>
                      <p className="text-xs text-muted mb-4">Enrollment by major specialization</p>
                      
                      <div className="h-48 w-full flex items-center justify-center">
                        {loading ? (
                          <p className="text-xs text-muted">Loading…</p>
                        ) : categoryPieData.length === 0 ? (
                          <p className="text-xs text-muted">No enrollment data yet</p>
                        ) : (
                          <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                              <Pie
                                data={categoryPieData}
                                cx="50%"
                                cy="50%"
                                innerRadius={55}
                                outerRadius={80}
                                paddingAngle={5}
                                dataKey="value"
                              >
                                {categoryPieData.map((entry, index) => (
                                  <Cell key={`cell-${index}`} fill={entry.color} stroke={chartTheme.surface} strokeWidth={2} />
                                ))}
                              </Pie>
                              <Tooltip
                                contentStyle={{ backgroundColor: chartTheme.surface, borderColor: chartTheme.border, borderRadius: '12px', color: chartTheme.text }}
                                labelStyle={{ color: chartTheme.text }}
                              />
                            </PieChart>
                          </ResponsiveContainer>
                        )}
                      </div>
                    </div>

                    <div className="space-y-2 mt-4">
                      {categoryPieData.map((cat, i) => (
                        <div key={i} className="flex items-center justify-between text-xs">
                          <div className="flex items-center space-x-2">
                            <span className="w-3 h-3 rounded-full" style={{ backgroundColor: cat.color }}></span>
                            <span className="text-ink font-medium">{cat.name}</span>
                          </div>
                          <span className="text-muted font-mono">{cat.value}%</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="bg-panel/80 border border-line rounded-2xl p-6 shadow-sm">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-base font-bold text-ink flex items-center space-x-2">
                        <Video className="w-5 h-5 text-[#ed143d]" />
                        <span>Today's Live Classes</span>
                      </h3>
                      <button onClick={() => setActiveTab('classes')} className="text-xs text-[#ed143d] hover:underline flex items-center">
                        View All <ChevronRight className="w-3 h-3 ml-1" />
                      </button>
                    </div>

                    <div className="space-y-3">
                      {loading ? (
                        <p className="text-xs text-muted py-4 text-center">Loading classes…</p>
                      ) : classes.length === 0 ? (
                        <p className="text-xs text-muted py-4 text-center">No classes scheduled. Add one in the Classes tab.</p>
                      ) : classes.slice(0, 3).map((cls) => (
                        <div key={cls.id} className="p-3.5 bg-canvas/60 border border-line/80 rounded-xl flex flex-col xs:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-center space-x-3 min-w-0">
                            <div className={`p-2.5 rounded-lg shrink-0 ${cls.status === 'Live Now' ? 'bg-[#ed143d]/20 text-[#ed143d] animate-pulse' : 'bg-subtle text-muted'}`}>
                              <Video className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-ink truncate">{cls.title}</p>
                              <p className="text-xs text-muted truncate">{cls.instructor} • {cls.time}</p>
                            </div>
                          </div>
                          <button
                            onClick={() => handleToggleClass(cls.id)}
                            className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all self-end xs:self-auto ${
                              cls.status === 'Live Now'
                                ? 'bg-[#ed143d] text-white shadow-md shadow-[#ed143d]/30'
                                : 'bg-subtle text-ink hover:bg-subtle'
                            }`}
                          >
                            {cls.status === 'Live Now' ? 'Join Stream' : cls.status}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-panel/80 border border-line rounded-2xl p-6 shadow-sm">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-base font-bold text-ink flex items-center space-x-2">
                        <LifeBuoy className="w-5 h-5 text-[#ed143d]" />
                        <span>Recent Support Tickets</span>
                      </h3>
                      <button onClick={() => setActiveTab('tickets')} className="text-xs text-[#ed143d] hover:underline flex items-center">
                        Desk <ChevronRight className="w-3 h-3 ml-1" />
                      </button>
                    </div>

                    <div className="space-y-3">
                      {loading ? (
                        <p className="text-xs text-muted py-4 text-center">Loading tickets…</p>
                      ) : tickets.length === 0 ? (
                        <p className="text-xs text-muted py-4 text-center">No support tickets yet.</p>
                      ) : tickets.slice(0, 3).map((tck) => (
                        <div key={tck.id} className="p-3.5 bg-canvas/60 border border-line/80 rounded-xl flex flex-col xs:flex-row xs:items-center justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className={`shrink-0 px-2 py-0.5 rounded text-[10px] font-bold ${
                                tck.priority === 'Urgent' ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30' : 'bg-subtle text-muted'
                              }`}>
                                {tck.priority}
                              </span>
                              <p className="text-sm font-semibold text-ink truncate">{tck.subject}</p>
                            </div>
                            <p className="text-xs text-muted mt-1 truncate">By {tck.user} • {tck.time}</p>
                          </div>
                          {tck.status !== 'Resolved' ? (
                            <button
                              onClick={() => handleResolveTicket(tck.id)}
                              className="shrink-0 px-3 py-1 bg-subtle hover:bg-emerald-600 hover:text-white text-ink rounded-lg text-xs font-medium transition-all self-end xs:self-auto"
                            >
                              Resolve
                            </button>
                          ) : (
                            <span className="shrink-0 text-xs font-bold text-emerald-400 flex items-center self-end xs:self-auto">
                              <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Resolved
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

              </motion.div>
            )}


            {activeTab === 'internships' && (
              <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
                <div>
                  <h2 className="text-2xl font-bold text-ink">Internship & Recruitment Portal</h2>
                  <p className="text-muted text-sm">Corporate partner opportunities and student placement status.</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-6">
                  {loading ? (
                    <div className="col-span-2 py-16 text-center text-sm text-muted">Loading internships…</div>
                  ) : filteredInternships.length === 0 ? (
                    <div className="col-span-2 py-16 text-center">
                      <Briefcase className="mx-auto mb-3 h-9 w-9 text-muted" />
                      <p className="font-semibold text-muted">No internship listings yet</p>
                      <p className="mt-1 text-xs text-muted">Listings added via the API will appear here.</p>
                    </div>
                  ) : filteredInternships.map((intern) => (
                    <div key={intern.id} className="bg-panel/90 border border-line rounded-2xl p-6 shadow-sm flex flex-col justify-between hover:border-[#ed143d]/40 transition-all">
                      <div>
                        <div className="flex items-center space-x-3 mb-4">
                          <div className="w-12 h-12 rounded-xl bg-subtle flex items-center justify-center text-2xl border border-line">
                            {intern.logo}
                          </div>
                          <div>
                            <h3 className="font-bold text-ink text-base">{intern.company}</h3>
                            <p className="text-xs text-muted">{intern.location}</p>
                          </div>
                        </div>

                        <h4 className="text-lg font-bold text-ink mb-2">{intern.role}</h4>
                        <div className="flex items-center space-x-3 text-xs mb-4">
                          <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-400 font-mono font-bold border border-emerald-500/20">
                            {intern.stipend}
                          </span>
                          <span className="text-muted">{intern.applicants} Applicants</span>
                        </div>
                      </div>

                      <div className="pt-4 border-t border-line flex items-center justify-between">
                        <span className="text-xs text-[#ed143d] font-semibold">{intern.status}</span>
                        <button className="px-3.5 py-1.5 bg-subtle hover:bg-[#ed143d] text-white rounded-xl text-xs font-semibold transition-all">
                          Apply / Refer
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}


            {activeTab === 'classes' && (
              <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
                <div>
                  <h2 className="text-xl sm:text-2xl font-bold text-ink">Live Classes & Timetable</h2>
                  <p className="text-muted text-xs sm:text-sm mt-0.5">Interactive schedules and direct virtual classroom launchers.</p>
                </div>

                <div className="grid grid-cols-1 gap-4">
                  {loading ? (
                    <div className="py-16 text-center text-sm text-muted">Loading classes…</div>
                  ) : filteredClasses.length === 0 ? (
                    <div className="py-16 text-center">
                      <Video className="mx-auto mb-3 h-9 w-9 text-muted" />
                      <p className="font-semibold text-muted">No classes scheduled</p>
                      <p className="mt-1 text-xs text-muted">Classes added via the API will appear here.</p>
                    </div>
                  ) : filteredClasses.map((cls) => (
                    <div key={cls.id} className="bg-panel border border-line rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                      <div className="flex items-start sm:items-center space-x-3 sm:space-x-4 min-w-0">
                        <div className={`p-3 rounded-xl shrink-0 ${cls.status === 'Live Now' ? 'bg-[#ed143d] text-white shadow-lg shadow-[#ed143d]/40' : 'bg-subtle text-muted'}`}>
                          <Video className="w-5 h-5 sm:w-6 sm:h-6" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center space-x-2">
                            <span className="text-xs font-mono text-[#ed143d] font-bold">{cls.code}</span>
                            <span className="text-xs text-muted">• {cls.room}</span>
                          </div>
                          <h3 className="text-sm sm:text-base font-bold text-ink mt-0.5 leading-snug">{cls.title}</h3>
                          <p className="text-xs text-muted mt-1 truncate">Instructor: {cls.instructor} • Enrolled: {cls.students} Students</p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end space-x-4 w-full sm:w-auto border-t border-line/80 pt-3 sm:border-0 sm:pt-0">
                        <span className="text-xs font-mono text-ink">{cls.time}</span>
                        <button
                          onClick={() => handleToggleClass(cls.id)}
                          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                            cls.status === 'Live Now'
                              ? 'bg-[#ed143d] text-white shadow-lg shadow-[#ed143d]/30 animate-pulse'
                              : 'bg-subtle text-ink hover:bg-subtle'
                          }`}
                        >
                          {cls.status === 'Live Now' ? 'Enter Classroom' : cls.status}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}

            {activeTab === 'assignments' && (
              <div className="mb-5 flex justify-end">
                <Modal open={isModalOpen} onOpenChange={open => { setIsModalOpen(open); setAssignmentError('') }}
                  title="New assignment" description="Set the course, due date, and priority."
                  trigger={<button type="button" className="ui-button ui-primary"><Plus size={17} /> New assignment</button>}>
                  <form className="ui-form" noValidate onSubmit={handleAddSubmit}>
                    <label htmlFor="assignment-title">Title</label>
                    <input className="ui-field" id="assignment-title" name="title" required />
                    <label htmlFor="assignment-course">Course code</label>
                    <input className="ui-field" id="assignment-course" name="course" required />
                    <label htmlFor="assignment-deadline">Due date</label>
                    <DatePicker id="assignment-deadline" name="deadline" label="Due date" required />
                    <label htmlFor="assignment-priority">Priority</label>
                    <Choice id="assignment-priority" label="Priority" name="priority" defaultValue="Medium"
                      options={['Low', 'Medium', 'High', 'Urgent'].map(value => ({ value, label: value }))} />
                    <FormError>{assignmentError}</FormError>
                    <div className="ui-dialog-actions">
                      <button type="button" className="ui-button" onClick={() => setIsModalOpen(false)}>Cancel</button>
                      <button type="submit" className="ui-button ui-primary" disabled={savingAssignment}>{savingAssignment ? 'Saving…' : 'Save assignment'}</button>
                    </div>
                  </form>
                </Modal>
              </div>
            )}
            {(activeTab === 'tickets' || activeTab === 'assignments' || activeTab === 'projects' || activeTab === 'internship') && (
              <AdminTicketDesk
                key={activeTab}
                initialCategoryFilter={activeTab === 'assignments' ? 'assignment' : activeTab === 'projects' ? 'project' : activeTab === 'internship' ? 'internship' : 'support'}
                initialStatusFilter="open"
              />
            )}
            {activeTab === 'announcements' && <AdminAnnouncementDesk />}

          </div>
        </main>
      </div>


    </div>
  );
}
