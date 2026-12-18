import { createContext, useContext } from 'react'

export const workspaceTabs = ['dashboard', 'assignments', 'classes', 'internships', 'projects', 'tickets', 'internship', 'announcements'] as const
export type WorkspaceTab = typeof workspaceTabs[number]

type WorkspaceContextValue = {
  activeTab: WorkspaceTab
  setActiveTab: (tab: WorkspaceTab) => void
  toggleNavigation: () => void
  setTicketCount: (count: number) => void
}

export const WorkspaceContext = createContext<WorkspaceContextValue | null>(null)

export function useStaffWorkspace() {
  const workspace = useContext(WorkspaceContext)
  if (!workspace) throw new Error('Staff workspace context is missing')
  return workspace
}
