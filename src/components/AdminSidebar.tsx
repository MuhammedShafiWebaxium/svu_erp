import { WorkspaceBrand, WorkspaceNavigation } from './ui/Workspace'
import { motion } from 'motion/react'
import { Link } from '@tanstack/react-router'
import { Collapsible } from '@animate-ui/react/primitives/radix-ui/collapsible'
import { Fragment } from 'react'
import { programLabels, programSections, type ProgramSection } from '../lib/program'
import {
  BarChart3, Bell, Briefcase, ClipboardList, Folder, GraduationCap,
  ChevronDown, ClipboardCheck, FilePlus2, LifeBuoy, LogOut, Users,
} from 'lucide-react'

export type AdminSection = 'dashboard' | 'students' | 'tickets' | 'assignments' | 'projects' | 'internship' | 'announcements'
export type AdminActiveItem = AdminSection | 'pre-admission-new' | 'pre-admission-list' | 'evaluation-pre' | 'evaluation-completed' | `program-${ProgramSection}`

type NavItem = { id: AdminSection; label: string; icon: React.FC<{ className?: string }> }

type AdminSidebarProps = {
  activeItem: AdminActiveItem
  mobileOpen: boolean
  onNavigate: (item: AdminSection) => void
  onClose: () => void
  onSignOut: () => void
  badges?: Partial<Record<AdminSection, string | number | null>>
}

const groups: { label: string; items: NavItem[] }[] = [
  { label: 'Overview', items: [
    { id: 'dashboard', label: 'Dashboard', icon: BarChart3 },
  ] },
  { label: 'Academics', items: [
    { id: 'students', label: 'Students',          icon: Users    },
  ] },
  { label: 'Support', items: [
    { id: 'tickets',     label: 'Support Tickets',   icon: LifeBuoy    },
    { id: 'assignments', label: 'Assignment Chats',  icon: ClipboardList },
    { id: 'projects',    label: 'Project Chats',     icon: Folder      },
    { id: 'internship',  label: 'Internship Chats',  icon: Briefcase   },
    { id: 'announcements', label: 'Announcements', icon: Bell },
  ] },
]

export default function AdminSidebar({ activeItem, mobileOpen, onNavigate, onClose, onSignOut, badges = {} }: AdminSidebarProps) {
  return (
    <WorkspaceNavigation open={mobileOpen} onClose={onClose}>
      <div>
        <WorkspaceBrand portal="Staff" />
        <nav className="workspace-nav" aria-label="Staff sections">
            {groups.map(group => (
              <div key={group.label}>
                <p className="mb-2 px-4 text-[9px] font-bold uppercase tracking-[0.18em] text-muted">{group.label}</p>
                <div className="space-y-1">
                  {group.items.map(item => {
                    const active = activeItem === item.id
                    const Icon = item.icon
                    const badge = badges[item.id]
                    return (
                      <Fragment key={item.id}>
                      {item.id === 'students' && <EvaluationNav activeItem={activeItem} onClose={onClose} />}
                      <button type="button" aria-current={active ? 'page' : undefined} onClick={() => onNavigate(item.id)} className={`sidebar-nav-item group relative flex w-full items-center justify-between rounded-xl px-4 py-2.5 font-medium transition-all duration-200 ${active ? 'sidebar-nav-active font-semibold text-ink' : 'text-muted hover:bg-subtle/50 hover:text-ink'}`}>
                        {active && <motion.div layoutId="admin-sidebar-active" className="absolute inset-0 rounded-xl sidebar-active-fill" transition={{ type: 'spring', stiffness: 400, damping: 30 }} />}
                        <div className="relative z-10 flex min-w-0 flex-1 items-center gap-3">
                          <Icon className={`h-4.5 w-4.5 shrink-0 ${active ? 'text-accent' : 'text-muted group-hover:text-ink'}`} />
                          <span className={`sidebar-nav-label truncate ${active ? 'text-ink' : ''}`}>{item.label}</span>
                        </div>
                        {badge != null && <span className={`relative z-10 ml-2 shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${active ? 'bg-white/20 text-ink' : 'bg-subtle text-ink group-hover:bg-subtle'}`}>{badge}</span>}
                      </button>
                      {item.id === 'students' && <ProgramNav activeItem={activeItem} onClose={onClose} />}
                      {item.id === 'dashboard' && <PreAdmissionNav activeItem={activeItem} onClose={onClose} />}
                      </Fragment>
                    )
                  })}
                </div>
              </div>
            ))}
          </nav>
        </div>
        <div className="m-3 flex items-center justify-between rounded-2xl border-t border-line/80 bg-canvas/50 p-4">
          <div className="flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-full bg-linear-to-br from-rose-500 to-[#ed143d] text-white"><GraduationCap className="h-5 w-5" /></div><div><p className="text-xs font-semibold text-ink">SVU Admin</p><p className="text-xs text-muted">Staff Portal</p></div></div>
          <button type="button" onClick={onSignOut} aria-label="Log out" title="Log out" className="rounded-lg p-2 text-muted transition-colors hover:bg-[#ed143d]/10 hover:text-[#ed143d]"><LogOut className="h-4 w-4" /></button>
        </div>
    </WorkspaceNavigation>
  )
}

function ProgramNav({ activeItem, onClose }: Pick<AdminSidebarProps, 'activeItem' | 'onClose'>) {
  return <Collapsible.Root defaultOpen={activeItem.startsWith('program-')}>
    <Collapsible.Trigger className="sidebar-nav-item group flex w-full items-center gap-3 rounded-xl px-4 py-2.5 text-left font-medium text-muted hover:bg-subtle/50 hover:text-ink">
      <GraduationCap size={18} aria-hidden />
      <span className="flex-1">Program</span>
      <ChevronDown size={16} aria-hidden className="transition-transform group-data-[state=open]:rotate-180" />
    </Collapsible.Trigger>
    <Collapsible.Content className="ml-6 space-y-1 border-l border-line pl-3">
      {programSections.map(section => <Link key={section} to="/program/$section" params={{ section }} onClick={onClose}
        className="block rounded-lg px-3 py-2 text-sm text-ink hover:bg-subtle/50"
        activeOptions={{ exact: true }} activeProps={{ className: 'bg-accent/10 font-semibold text-accent' }}>
        {programLabels[section]}
      </Link>)}
    </Collapsible.Content>
  </Collapsible.Root>
}

function PreAdmissionNav({ activeItem, onClose }: Pick<AdminSidebarProps, 'activeItem' | 'onClose'>) {
  const active = activeItem === 'pre-admission-new' || activeItem === 'pre-admission-list'
  const childClass = 'block rounded-lg px-3 py-2 text-sm text-ink hover:bg-subtle/50'
  return <Collapsible.Root defaultOpen={active}>
    <Collapsible.Trigger className="sidebar-nav-item group flex w-full items-center gap-3 rounded-xl px-4 py-2.5 text-left font-medium text-muted hover:bg-subtle/50 hover:text-ink">
      <FilePlus2 size={18} aria-hidden />
      <span className="flex-1">Pre Admission</span>
      <ChevronDown size={16} aria-hidden className="transition-transform group-data-[state=open]:rotate-180" />
    </Collapsible.Trigger>
    <Collapsible.Content className="ml-6 space-y-1 border-l border-line pl-3">
      <Link to="/pre-admissions/new" onClick={onClose} className={childClass}
        activeProps={{ className: 'bg-[#ed143d]/10 font-semibold text-[#ed143d]' }}>Add pre admission</Link>
      <Link to="/pre-admissions" search={{}} onClick={onClose} className={childClass} activeOptions={{ exact: true }}
        activeProps={{ className: 'bg-[#ed143d]/10 font-semibold text-[#ed143d]' }}>Pre admission list</Link>
    </Collapsible.Content>
  </Collapsible.Root>
}

function EvaluationNav({ activeItem, onClose }: Pick<AdminSidebarProps, 'activeItem' | 'onClose'>) {
  const active = activeItem === 'evaluation-pre' || activeItem === 'evaluation-completed'
  return <Collapsible.Root defaultOpen={active}>
    <Collapsible.Trigger className="sidebar-nav-item group flex w-full items-center gap-3 rounded-xl px-4 py-2.5 text-left font-medium text-muted hover:bg-subtle/50 hover:text-ink">
      <ClipboardCheck size={18} aria-hidden />
      <span className="flex-1">Evaluation</span>
      <ChevronDown size={16} aria-hidden className="transition-transform group-data-[state=open]:rotate-180" />
    </Collapsible.Trigger>
    <Collapsible.Content className="ml-6 space-y-1 border-l border-line pl-3">
      <Link to="/students" search={{ evaluation: 'pre' }} onClick={onClose} activeOptions={{ exact: true }}
        className="block rounded-lg px-3 py-2 text-sm text-ink hover:bg-subtle/50"
        activeProps={{ className: 'bg-accent/10 font-semibold text-accent' }}>Pre-Evaluation</Link>
      <Link to="/students" search={{ evaluation: 'completed' }} onClick={onClose} activeOptions={{ exact: true }}
        className="block rounded-lg px-3 py-2 text-sm text-ink hover:bg-subtle/50"
        activeProps={{ className: 'bg-accent/10 font-semibold text-accent' }}>Completed Evaluation</Link>
    </Collapsible.Content>
  </Collapsible.Root>
}
