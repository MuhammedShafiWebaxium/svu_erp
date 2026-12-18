import { FormError, SegmentedFilter } from './ui/Controls'
import { ticketMessageSchema, ticketStatusSchema, formError as validationMessage } from '../lib/formSchemas'
import { useState, useEffect, useRef, useCallback } from 'react'
import { motion } from 'motion/react'
import {
  LifeBuoy, RefreshCw, ChevronLeft, Send, Loader2,
  CheckCircle2, MessageSquare, Filter, Clock,
} from 'lucide-react'
import { STATUS_LABELS, PRIORITY_COLORS, CATEGORY_SOURCE, timeAgo } from '../lib/ticketUtils'

interface Thread {
  _id: string
  studentId: string
  studentName?: string
  subject: string
  status: string
  priority: string
  category: string
  lastMessageAt: string
  createdAt: string
}

interface Message {
  _id: string
  senderType: 'student' | 'admin'
  senderName: string
  body: string
  createdAt: string
}

interface Event {
  _id: string
  eventType: string
  actorName: string
  actorType: string
  oldValue?: string
  newValue?: string
  createdAt: string
}

type TimelineItem = { kind: 'message'; data: Message } | { kind: 'event'; data: Event }

const STATUS_OPTIONS = ['all', 'open', 'in_progress', 'resolution_pending', 'resolved']

function SourceBadge({ category }: { category: string }) {
  const s = CATEGORY_SOURCE[category]
  if (!s) return null
  return (
    <span className={`inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded-full border ${s.color}`}>
      {s.label}
    </span>
  )
}

function StatusBadge({ status }: { status: string }) {
  const s = STATUS_LABELS[status] || { label: status, color: 'bg-subtle text-muted border-line' }
  return (
    <span className={`inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded-full border ${s.color}`}>
      {s.label}
    </span>
  )
}

export default function AdminTicketDesk({ initialCategoryFilter, initialStatusFilter = 'all' }: { initialCategoryFilter?: string; initialStatusFilter?: string }) {
  const [threads, setThreads] = useState<Thread[]>([])
  const [activeThread, setActiveThread] = useState<Thread | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [events, setEvents] = useState<Event[]>([])
  const [loadingThreads, setLoadingThreads] = useState(false)
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [statusFilter, setStatusFilter] = useState(initialStatusFilter)
  const [reply, setReply] = useState('')
  const [sending, setSending] = useState(false)
  const [replyError, setReplyError] = useState('')
  const [updatingStatus, setUpdatingStatus] = useState(false)
  const [total, setTotal] = useState(0)
  const msgEndRef = useRef<HTMLDivElement>(null)
  const prevMsgCount = useRef(0)
  const activeThreadRef = useRef<Thread | null>(null)
  activeThreadRef.current = activeThread

  const visibleThreads = !initialCategoryFilter || initialCategoryFilter === 'all'
    ? threads
    : initialCategoryFilter === 'support'
      ? threads.filter(t => t.category !== 'assignment' && t.category !== 'project')
      : threads.filter(t => t.category === initialCategoryFilter)

  const fetchThreads = useCallback(async (silent = false) => {
    if (!silent) setLoadingThreads(true)
    try {
      const params = new URLSearchParams({ action: 'allThreads', status: statusFilter })
      if (initialCategoryFilter && initialCategoryFilter !== 'all') {
        params.append('category', initialCategoryFilter)
      }
      const r = await fetch(`/api/support?${params}`)
      const d = await r.json()
      if (d.success) { setThreads(d.threads || []); setTotal(d.total || 0) }
    } catch { /* silent */ } finally {
      if (!silent) setLoadingThreads(false)
    }
  }, [statusFilter])

  const fetchMessages = useCallback(async (threadId: string, silent = false) => {
    if (!silent) setLoadingMessages(true)
    try {
      const r = await fetch(`/api/support?action=thread&threadId=${threadId}`)
      const d = await r.json()
      if (d.success) {
        setMessages(d.messages || [])
        if (Array.isArray(d.events)) setEvents(d.events.filter((e: Event) => e.eventType === 'status_changed'))
        if (d.thread) setActiveThread(prev => prev && prev.status !== d.thread.status ? { ...prev, status: d.thread.status } : prev)
      }
    } catch { /* silent */ } finally {
      if (!silent) setLoadingMessages(false)
    }
  }, [])

  // Initial loads
  useEffect(() => { fetchThreads() }, [fetchThreads])
  useEffect(() => { if (activeThread) { prevMsgCount.current = 0; fetchMessages(activeThread._id) } }, [activeThread, fetchMessages])

  // Real-time polling
  useEffect(() => {
    const t = setInterval(() => fetchThreads(true), 8000)
    return () => clearInterval(t)
  }, [fetchThreads])

  useEffect(() => {
    if (!activeThread) return
    const t = setInterval(() => fetchMessages(activeThread._id, true), 4000)
    return () => clearInterval(t)
  }, [activeThread, fetchMessages])

  // Scroll to bottom only when new messages arrive
  useEffect(() => {
    if (messages.length > prevMsgCount.current) {
      msgEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
    prevMsgCount.current = messages.length
  }, [messages])

  async function sendReply() {
    if (!activeThread || sending) return
    const result = ticketMessageSchema.safeParse(reply)
    if (!result.success) { setReplyError(validationMessage(result.error)); return }
    setReplyError('')
    setSending(true)
    try {
      const r = await fetch('/api/support', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'sendMessage',
          threadId: activeThread._id,
          senderType: 'admin',
          senderId: 'admin',
          senderName: 'SVU Admin',
          body: result.data,
        }),
      })
      const d = await r.json()
      if (d.success) {
        setReply('')
        await fetchMessages(activeThread._id, true)
        await fetchThreads(true)
      } else setReplyError(d.error || 'Could not send the reply.')
    } catch {
      setReplyError('Could not send the reply. Try again.')
    } finally {
      setSending(false)
    }
  }

  async function changeStatus(status: string) {
    if (!activeThread || !ticketStatusSchema.safeParse(status).success) return
    setUpdatingStatus(true)
    try {
      const r = await fetch('/api/support', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'updateStatus',
          threadId: activeThread._id,
          status,
          actorName: 'SVU Admin',
        }),
      })
      const d = await r.json()
      if (d.success) {
        setActiveThread(prev => prev ? { ...prev, status } : null)
        await fetchMessages(activeThread._id, true)
        await fetchThreads(true)
      }
    } finally {
      setUpdatingStatus(false)
    }
  }

  const pageTitle = initialCategoryFilter === 'assignment'
    ? 'Assignment Chats'
    : initialCategoryFilter === 'project'
      ? 'Project Chats'
      : initialCategoryFilter === 'internship'
        ? 'Internship Chats'
        : 'Support Tickets'

  const pageDesc = initialCategoryFilter === 'assignment'
    ? 'Student queries raised from assignment cards'
    : initialCategoryFilter === 'project'
      ? 'Student queries raised from project cards'
      : initialCategoryFilter === 'internship'
        ? 'Student queries raised from internship cards'
        : 'All student support requests'

  return (
    <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="admin-ticket-desk space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-ink flex items-center gap-3">
            {pageTitle}
            <span className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Live
            </span>
          </h2>
          <p className="text-muted text-sm">{pageDesc} · {total} ticket{total !== 1 ? 's' : ''}</p>
        </div>
        <button
          onClick={() => fetchThreads()}
          className="self-start flex items-center gap-2 px-4 py-2 bg-subtle hover:bg-subtle text-ink rounded-xl text-sm font-medium transition-all border border-line"
        >
          <RefreshCw className={`w-4 h-4 ${loadingThreads ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      <SegmentedFilter label="Ticket status" value={statusFilter}
        options={STATUS_OPTIONS.map(value => ({ value, label: value === 'all' ? 'All' : STATUS_LABELS[value]?.label || value }))}
        onChange={value => { setStatusFilter(value); setActiveThread(null) }} />


      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Thread list */}
        <div className={`lg:col-span-1 space-y-2 ${activeThread ? 'hidden lg:block' : 'block'}`}>
          {loadingThreads && threads.length === 0 ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-5 h-5 text-muted animate-spin" />
            </div>
          ) : visibleThreads.length === 0 ? (
            <div className="rounded-2xl border border-line bg-panel/50 p-8 text-center">
              <LifeBuoy className="w-8 h-8 mx-auto mb-3 text-muted" />
              <p className="text-sm text-muted">No tickets found</p>
            </div>
          ) : (
            visibleThreads.map(t => {
              const stripe = t.category === 'assignment'
                ? 'bg-violet-500'
                : t.category === 'project'
                  ? 'bg-cyan-500'
                  : null
              return (
                <button
                  key={t._id}
                  onClick={() => setActiveThread(t)}
                  className={`relative w-full text-left p-4 rounded-xl border transition-all overflow-hidden ${
                    activeThread?._id === t._id
                      ? 'border-[#ed143d]/50 bg-[#ed143d]/5'
                      : 'border-line bg-panel/60 hover:border-line hover:bg-subtle/40'
                  }`}
                >
                  {stripe && <span className={`absolute left-0 top-0 bottom-0 w-1 ${stripe}`} />}
                  <div className={`${stripe ? 'pl-2' : ''}`}>
                    <div className="flex items-start justify-between gap-2 mb-1.5">
                      <p className="text-sm font-semibold text-ink leading-snug line-clamp-2">{t.subject}</p>
                      <StatusBadge status={t.status} />
                    </div>
                    <p className="text-[11px] text-muted mb-1.5">{t.studentName || t.studentId}</p>
                    <div className="flex items-center gap-2 text-[10px] text-muted">
                      <span className={`px-1.5 py-0.5 rounded border font-bold capitalize ${PRIORITY_COLORS[t.priority] || ''}`}>
                        {t.priority}
                      </span>
                      <SourceBadge category={t.category} />
                      {!CATEGORY_SOURCE[t.category] && <span className="capitalize">{t.category}</span>}
                      <span className="ml-auto">{timeAgo(t.lastMessageAt)}</span>
                    </div>
                  </div>
                </button>
              )
            })
          )}
        </div>

        {/* Thread view */}
        <div className="lg:col-span-2">
          {!activeThread ? (
            <div className="h-full min-h-87.5 rounded-2xl border border-line bg-panel/40 flex items-center justify-center text-center p-8">
              <div>
                <MessageSquare className="w-10 h-10 mx-auto mb-3 text-muted" />
                <p className="text-sm text-muted">Select a ticket to view messages</p>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-line bg-panel shadow-sm flex flex-col" style={{ minHeight: 480 }}>
              {/* Header */}
              <div className="p-4 border-b border-line space-y-2">
                <div className="flex items-start gap-3">
                  <button
                    onClick={() => setActiveThread(null)}
                    className="lg:hidden shrink-0 p-1.5 text-muted hover:text-ink rounded-lg hover:bg-subtle transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-bold text-ink">{activeThread.subject}</p>
                      <SourceBadge category={activeThread.category} />
                    </div>
                    <p className="text-xs text-muted mt-0.5">
                      From: <span className="text-ink">{activeThread.studentName || activeThread.studentId}</span>
                      {!CATEGORY_SOURCE[activeThread.category] && <>{' · '}<span className="capitalize">{activeThread.category}</span></>}
                    </p>
                  </div>
                </div>

                {/* Status controls */}
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] text-muted font-semibold uppercase tracking-wider">Set status:</span>
                  {['open', 'in_progress', 'resolved'].map(s => (
                    <button
                      key={s}
                      onClick={() => changeStatus(s)}
                      disabled={updatingStatus || activeThread.status === s}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold capitalize transition-all border disabled:opacity-50 ${
                        activeThread.status === s
                          ? STATUS_LABELS[s]?.color || ''
                          : 'bg-subtle/60 text-muted border-line hover:border-line hover:text-ink'
                      }`}
                    >
                      {updatingStatus && activeThread.status !== s ? (
                        <Loader2 className="w-3 h-3 animate-spin inline" />
                      ) : (
                        STATUS_LABELS[s]?.label || s
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* Messages + Events timeline */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {loadingMessages ? (
                  <div className="flex items-center justify-center py-10">
                    <Loader2 className="w-5 h-5 text-muted animate-spin" />
                  </div>
                ) : (() => {
                  const timeline: TimelineItem[] = [
                    ...messages.map(m => ({ kind: 'message' as const, data: m })),
                    ...events.map(e => ({ kind: 'event' as const, data: e })),
                  ].sort((a, b) => new Date(a.data.createdAt).getTime() - new Date(b.data.createdAt).getTime())

                  return timeline.map(item => {
                    if (item.kind === 'event') {
                      const ev = item.data
                      const statusLabel = (s: string) => STATUS_LABELS[s]?.label ?? s
                      return (
                        <div key={ev._id} className="flex items-center gap-3 py-1">
                          <div className="flex-1 h-px bg-subtle" />
                          <span className="text-[11px] text-muted shrink-0 flex items-center gap-1.5">
                            <Clock className="w-3 h-3" />
                            Status changed to{' '}
                            <span className="font-semibold text-ink">{statusLabel(ev.newValue || '')}</span>
                            {' '}· {ev.actorName} · {timeAgo(ev.createdAt)}
                          </span>
                          <div className="flex-1 h-px bg-subtle" />
                        </div>
                      )
                    }
                    const msg = item.data as Message
                    const isAdmin = msg.senderType === 'admin'
                    return (
                      <div key={msg._id} className={`flex ${isAdmin ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[78%] flex flex-col gap-1 ${isAdmin ? 'items-end' : 'items-start'}`}>
                          <div className={`px-4 py-3 rounded-2xl text-sm leading-relaxed ${
                            isAdmin ? 'bg-[#ed143d] text-white rounded-br-sm' : 'bg-subtle text-ink rounded-bl-sm'
                          }`}>
                            {msg.body}
                          </div>
                          <div className={`flex items-center gap-1.5 text-[10px] text-muted ${isAdmin ? 'flex-row-reverse' : ''}`}>
                            <span className="font-medium">{isAdmin ? 'You (Admin)' : msg.senderName}</span>
                            <span>·</span>
                            <span>{timeAgo(msg.createdAt)}</span>
                          </div>
                        </div>
                      </div>
                    )
                  })
                })()}
                <div ref={msgEndRef} />
              </div>

              {/* Reply */}
              {activeThread.status !== 'resolved' && activeThread.status !== 'closed' ? (
                <div className="p-4 border-t border-line">
                  <FormError>{replyError}</FormError>
                  <div className="flex items-end gap-3 mt-2">
                    <textarea
                      aria-label="Reply" value={reply}
                      onChange={e => setReply(e.target.value)}
                      onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); sendReply() } }}
                      placeholder="Reply to student… (Enter to send)"
                      rows={2}
                      className="flex-1 p-3 bg-canvas border border-line rounded-xl text-sm text-ink placeholder-slate-600 resize-none"
                    />
                    <button
                      aria-label="Send reply" onClick={sendReply}
                      disabled={sending || !reply.trim()}
                      className="shrink-0 p-3 bg-[#ed143d] hover:bg-rose-700 text-white rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-[#ed143d]/30"
                    >
                      {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-4 border-t border-line flex items-center gap-2 text-xs text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Ticket is {activeThread.status}. Reopen by setting status to "Open".</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  )
}
