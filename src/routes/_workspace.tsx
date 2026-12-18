import { createFileRoute, Outlet, useLocation, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { programSections } from '../lib/program'
import AdminSidebar, { type AdminActiveItem, type AdminSection } from '../components/AdminSidebar'
import { WorkspaceContext, workspaceTabs, type WorkspaceTab } from '../components/StaffWorkspaceContext'

export const Route = createFileRoute('/_workspace')({
  component: WorkspaceLayout,
})

function WorkspaceLayout() {
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [ticketCount, setTicketCount] = useState<number>()
  const [activeTab, setTab] = useState<WorkspaceTab>(() => {
    const saved = typeof window === 'undefined' ? null : sessionStorage.getItem('admin-active-tab')
    return workspaceTabs.find(tab => tab === saved) ?? 'dashboard'
  })

  function setActiveTab(tab: WorkspaceTab) {
    setTab(tab)
    sessionStorage.setItem('admin-active-tab', tab)
  }

  function navigateTo(id: AdminSection) {
    setMobileOpen(false)
    if (id === 'students') void navigate({ to: '/students', search: {} })
    else {
      setActiveTab(id)
      void navigate({ to: '/' })
    }
  }

  async function signOut() {
    await fetch('/api/auth/logout', { method: 'POST' }).catch(console.error)
    localStorage.removeItem('staff-session')
    localStorage.removeItem('current-student')
    localStorage.removeItem('admin-key')
    void navigate({ to: '/admin/login' })
  }

  let activeItem: AdminActiveItem = activeTab === 'classes' || activeTab === 'internships' ? 'dashboard' : activeTab
  if (pathname === '/students') {
    const evaluation = (search as { evaluation?: unknown }).evaluation
    activeItem = evaluation === 'pre' ? 'evaluation-pre' : evaluation === 'completed' ? 'evaluation-completed' : 'students'
  } else if (pathname.startsWith('/pre-evaluation/')) activeItem = 'evaluation-pre'
  else if (pathname === '/pre-admissions/new') activeItem = 'pre-admission-new'
  else if (pathname === '/pre-admissions' || pathname === '/pre-admissions/') activeItem = 'pre-admission-list'
  else {
    const section = programSections.find(section => pathname === '/program/' + section)
    if (section) activeItem = `program-${section}`
  }

  const showStaffSidebar = typeof window !== 'undefined' && Boolean(localStorage.getItem('staff-session'))
  return <WorkspaceContext.Provider value={{
    activeTab, setActiveTab, toggleNavigation: () => setMobileOpen(value => !value), setTicketCount,
  }}>
    {showStaffSidebar && <AdminSidebar activeItem={activeItem} mobileOpen={mobileOpen}
      onNavigate={navigateTo} onClose={() => setMobileOpen(false)} onSignOut={signOut} badges={{ tickets: ticketCount }} />}
    <Outlet />
  </WorkspaceContext.Provider>
}
