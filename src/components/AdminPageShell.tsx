import { useState, type ReactNode } from 'react'
import AdminNavbar from './AdminNavbar'
import NotificationCenter from './NotificationCenter'
import { useStaffWorkspace } from './StaffWorkspaceContext'

export default function AdminPageShell({ children }: { children: ReactNode }) {
  const { toggleNavigation } = useStaffWorkspace()
  const [searchQuery, setSearchQuery] = useState('')
  return <main className="min-h-screen bg-canvas text-ink lg:ml-[260px]">
    <AdminNavbar searchQuery={searchQuery} onSearchChange={setSearchQuery} onToggleNavigation={toggleNavigation}
      notificationControl={<NotificationCenter recipientType="ADMIN" />} />
    {children}
  </main>
}
