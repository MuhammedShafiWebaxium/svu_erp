import { useToast } from './ui/AppToasts'
import { SegmentedFilter } from './ui/Controls'
import { Popover } from '@animate-ui/react/primitives/radix-ui/popover'
import { useState, useEffect, useRef, useCallback } from 'react'
import {
  Bell, X, CheckCheck, Trash2, LifeBuoy, Megaphone, Sparkles,
  CheckCircle2, Clock, AlertCircle, RefreshCw,
} from 'lucide-react'
import { timeAgo } from '../lib/ticketUtils'

interface Notification {
  _id: string
  kind: string
  title: string
  body: string
  link?: string
  isRead: boolean
  createdAt: string
}

interface Props {
  studentId?: string
  recipientType?: 'STUDENT' | 'ADMIN'
}

const kindIcon: Record<string, React.ElementType> = {
  ticket_opened: LifeBuoy,
  ticket_replied: LifeBuoy,
  ticket_status_changed: Clock,
  ticket_resolved: CheckCircle2,
  system: Sparkles,
  announcement: Megaphone,
}

const kindColor: Record<string, string> = {
  ticket_opened: 'text-[#ed143d] bg-[#ed143d]/10',
  ticket_replied: 'text-blue-400 bg-blue-400/10',
  ticket_status_changed: 'text-amber-400 bg-amber-400/10',
  ticket_resolved: 'text-emerald-400 bg-emerald-400/10',
  system: 'text-violet-400 bg-violet-400/10',
  announcement: 'text-sky-400 bg-sky-400/10',
}


export default function NotificationCenter({ studentId, recipientType = 'STUDENT' }: Props) {
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<Notification[]>([])
  const [unread, setUnread] = useState(0)
  const [loading, setLoading] = useState(false)
  const [filter, setFilter] = useState<'all' | 'unread'>('all')
  const notify = useToast()
  const prevUnread = useRef<number | null>(null)

  const buildParams = useCallback((extra: Record<string, string> = {}) => {
    const p = new URLSearchParams({ recipientType, ...extra })
    if (studentId) p.set('studentId', studentId)
    return p.toString()
  }, [studentId, recipientType])

  const fetchUnread = useCallback(async () => {
    try {
      const r = await fetch(`/api/notifications?${buildParams({ action: 'unreadCount' })}`)
      const d = await r.json()
      if (d.success) {
        const newCount: number = d.count
        if (recipientType === 'ADMIN' && prevUnread.current !== null && newCount > prevUnread.current) {
          notify('A new support ticket was created', 'info')
        }
        prevUnread.current = newCount
        setUnread(newCount)
      }
    } catch { /* silent */ }
  }, [buildParams, recipientType, notify])

  const fetchNotifications = useCallback(async () => {
    setLoading(true)
    try {
      const r = await fetch(`/api/notifications?${buildParams({ filter: 'all' })}`)
      const d = await r.json()
      if (d.success) setItems(d.items || [])
    } catch { /* silent */ } finally {
      setLoading(false)
    }
  }, [buildParams])

  useEffect(() => {
    fetchUnread()
    const t = setInterval(fetchUnread, 30000)
    return () => clearInterval(t)
  }, [fetchUnread])

  useEffect(() => {
    if (open) fetchNotifications()
  }, [open, fetchNotifications])

  async function markRead(id: string) {
    await fetch('/api/notifications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'markRead', id }),
    })
    setItems(prev => prev.map(n => n._id === id ? { ...n, isRead: true } : n))
    setUnread(prev => Math.max(0, prev - 1))
  }

  async function markAllRead() {
    await fetch('/api/notifications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'markAllRead', studentId, recipientType }),
    })
    setItems(prev => prev.map(n => ({ ...n, isRead: true })))
    setUnread(0)
  }

  async function deleteOne(id: string, wasRead: boolean) {
    await fetch('/api/notifications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete', id }),
    })
    setItems(prev => prev.filter(n => n._id !== id))
    if (!wasRead) setUnread(prev => Math.max(0, prev - 1))
  }

  const shown = filter === 'unread' ? items.filter(n => !n.isRead) : items

  return (
    <div className="notification-center relative">

      <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
      <button type="button"
        className={`relative rounded-xl border p-2.5 transition-all ${open ? 'border-[#ed143d]/40 bg-[#ed143d]/10 text-[#ed143d]' : 'border-line bg-panel text-muted hover:border-line hover:text-ink'}`}
        aria-label="Notifications"
      >
        <Bell className="w-5 h-5" />
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] rounded-full bg-[#ed143d] text-white text-[10px] font-bold flex items-center justify-center px-1 ring-2 ring-line">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>
      </Popover.Trigger>
      <Popover.Portal>
          <Popover.Content align="end" sideOffset={12} aria-label="Notification inbox" className="ui-popover notification-panel z-50 flex max-h-[min(640px,var(--radix-popover-content-available-height))] w-[min(440px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-line bg-panel shadow-sm shadow-slate-950/60"
          >
            {/* Header */}
            <div className="notification-banner relative flex items-center justify-between overflow-hidden bg-panel border-b border-line px-4 py-4">
              <div className="relative flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-subtle"><Bell className="h-5 w-5 text-ink" /></div>
                <div><div className="flex items-center gap-2"><span className="text-base font-bold text-ink">Notifications</span>
                {unread > 0 && (
                  <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-[#ed143d]">
                    {unread} new
                  </span>
                )}</div><p className="mt-0.5 text-[11px] text-ink/70">Your latest campus updates</p></div>
              </div>
              <div className="relative flex items-center gap-1">
                {unread > 0 && (
                  <button
                    onClick={markAllRead}
                    title="Mark all as read"
                    className="rounded-lg p-1.5 text-ink/75 transition-all hover:bg-subtle hover:text-ink"
                  >
                    <CheckCheck className="w-4 h-4" />
                  </button>
                )}
                <button
                  onClick={fetchNotifications}
                  title="Refresh"
                  className="rounded-lg p-1.5 text-ink/75 transition-all hover:bg-white/15 hover:text-ink"
                >
                  <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                </button>
                <button
                  onClick={() => setOpen(false)}
                  className="rounded-lg p-1.5 text-ink/75 transition-all hover:bg-white/15 hover:text-ink"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="border-b border-line p-3"><SegmentedFilter label="Filter notifications" value={filter}
              options={[{ value: 'all', label: 'All updates' }, { value: 'unread', label: 'Unread' }]}
              onChange={value => setFilter(value as typeof filter)} /></div>

            {/* List */}
            <div className="notification-feed flex-1 space-y-2 overflow-y-auto p-3">
              {loading && items.length === 0 ? (
                <div className="flex items-center justify-center py-12">
                  <RefreshCw className="w-5 h-5 text-muted animate-spin" />
                </div>
              ) : shown.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center px-6">
                  <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-line bg-canvas/50"><CheckCheck className="h-6 w-6 text-muted" /></div>
                  <p className="text-sm font-semibold text-muted">
                    {filter === 'unread' ? 'All caught up!' : 'No notifications yet'}
                  </p>
                  <p className="mt-1 text-[11px] text-muted">{filter === 'unread' ? 'You have read every notification.' : 'New campus updates will appear here.'}</p>
                </div>
              ) : (
                shown.map(n => {
                  const Icon = kindIcon[n.kind] || Bell
                  const colors = kindColor[n.kind] || 'text-muted bg-subtle'
                  return (
                    <div
                      key={n._id}
                      onClick={() => !n.isRead && markRead(n._id)}
                      className={`notification-item group relative flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-all hover:-translate-y-px ${
                        !n.isRead ? 'border-[#ed143d]/20 bg-[#ed143d]/5' : 'border-line bg-panel/40'
                      }`}
                    >
                      <div className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${colors}`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <p className={`text-[13px] font-semibold leading-snug ${n.isRead ? 'text-ink' : 'text-ink'}`}>
                            {n.title}
                          </p>
                          <span className="shrink-0 whitespace-nowrap text-[9px] font-medium text-muted">{timeAgo(n.createdAt)}</span>
                        </div>
                        <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-muted">{n.body}</p>
                        <div className="mt-2 flex items-center gap-2"><span className="rounded-md bg-subtle px-1.5 py-0.5 text-[9px] font-semibold capitalize text-muted">{n.kind.replaceAll('_', ' ')}</span>{!n.isRead && <span className="inline-flex items-center gap-1 text-[9px] font-bold text-[#ed143d]"><span className="h-1.5 w-1.5 rounded-full bg-[#ed143d]" />New</span>}</div>
                      </div>
                      <button
                        onClick={e => { e.stopPropagation(); deleteOne(n._id, n.isRead) }}
                        className="mt-0.5 shrink-0 rounded-lg p-1.5 text-muted opacity-60 transition-all hover:bg-rose-500/10 hover:text-rose-400 group-hover:opacity-100"
                        title="Dismiss"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )
                })
              )}
            </div>

            {/* Footer */}
            {items.length > 0 && (
              <div className="flex items-center justify-between border-t border-line bg-canvas/30 px-5 py-3">
                <span className="text-[11px] text-muted">{items.length} notification{items.length !== 1 ? 's' : ''}</span>
                <button
                  onClick={async () => {
                    await fetch('/api/notifications', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ action: 'clearAll', studentId, recipientType }),
                    })
                    setItems([])
                    setUnread(0)
                  }}
                  className="text-[11px] text-muted hover:text-rose-400 transition-colors flex items-center gap-1"
                >
                  <Trash2 className="w-3 h-3" /> Clear all
                </button>
              </div>
            )}
          </Popover.Content>
      </Popover.Portal>
      </Popover.Root>
    </div>
  )
}
