import { ThemeMenu } from './ui/Theme'
import { Bell, Menu, Search } from 'lucide-react'
import type { ReactNode } from 'react'

type AdminNavbarProps = {
  searchQuery: string
  onSearchChange: (value: string) => void
  onToggleNavigation: () => void
  notificationControl?: ReactNode
}

export default function AdminNavbar({
  searchQuery,
  onSearchChange,
  onToggleNavigation,
  notificationControl,
}: AdminNavbarProps) {
  return (
    <header className="ui-topbar sticky top-0 z-30 flex items-center justify-between border-b border-line bg-canvas/80 px-3 sm:px-6 py-3 sm:py-4 backdrop-blur-xl gap-2">
      <div className="flex min-w-0 flex-1 items-center space-x-2 sm:space-x-4 max-w-md">
        <button
          type="button"
          onClick={onToggleNavigation}
          aria-label="Toggle navigation"
          className="shrink-0 rounded-xl border border-line bg-panel p-2 sm:p-2.5 text-muted transition-colors hover:text-ink lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="relative min-w-0 flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="text"
            placeholder="Search" aria-label="Search"
            value={searchQuery}
            onChange={event => onSearchChange(event.target.value)}
            className="w-full rounded-xl border border-line bg-panel py-1.5 sm:py-2 pl-9 sm:pl-10 pr-3 sm:pr-4 text-xs sm:text-sm text-ink placeholder-slate-500 transition-all"
          />
        </div>
      </div>

      <div className="flex shrink-0 items-center space-x-1.5 sm:space-x-3">
        <ThemeMenu />

        {notificationControl || <button type="button" aria-label="Notifications" className="relative rounded-xl border border-line bg-panel p-2 sm:p-2.5 text-muted transition-all hover:border-line hover:text-ink">
          <Bell className="h-5 w-5" />
          <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#ed143d] ring-2 ring-line" />
        </button>}
      </div>
    </header>
  )
}
