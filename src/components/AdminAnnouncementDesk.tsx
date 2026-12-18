import { Choice, ConfirmAction, FormError } from './ui/Controls'
import { announcementSchema, formError } from '../lib/formSchemas'
import React, { useState, useEffect } from 'react'
import {
  Bell, Plus, Trash2, X, Users, Building2, User,
  Clock, AlertTriangle, CheckCircle2, RefreshCw,
} from 'lucide-react'

interface Announcement {
  _id: string
  title: string
  message: string
  targetType: 'all' | 'branch' | 'student'
  targetBranch?: string
  targetStudentId?: string
  priority: 'normal' | 'high' | 'urgent'
  expiresAt: string
  createdAt: string
}

const DURATION_OPTIONS = [
  { label: '1 Hour',   hours: 1   },
  { label: '6 Hours',  hours: 6   },
  { label: '12 Hours', hours: 12  },
  { label: '1 Day',    hours: 24  },
  { label: '3 Days',   hours: 72  },
  { label: '1 Week',   hours: 168 },
  { label: '2 Weeks',  hours: 336 },
  { label: '30 Days',  hours: 720 },
]

function timeRemaining(expiresAt: string): string {
  const diff = new Date(expiresAt).getTime() - Date.now()
  if (diff <= 0) return 'Expired'
  const hours = Math.floor(diff / 3_600_000)
  const days  = Math.floor(hours / 24)
  if (days > 0)  return `${days}d ${hours % 24}h remaining`
  const mins = Math.floor((diff % 3_600_000) / 60_000)
  if (hours > 0) return `${hours}h ${mins}m remaining`
  return `${mins}m remaining`
}

const priorityBadge = {
  urgent: 'bg-rose-500/10 text-rose-400 border-rose-500/30',
  high:   'bg-amber-500/10 text-amber-400 border-amber-500/30',
  normal: 'bg-blue-500/10  text-blue-400  border-blue-500/30',
}
const priorityDot = {
  urgent: 'bg-rose-400',
  high:   'bg-amber-400',
  normal: 'bg-blue-400',
}
const targetIcon = { all: Users, branch: Building2, student: User }

export default function AdminAnnouncementDesk() {
  const [announcements, setAnnouncements] = useState<Announcement[]>([])
  const [isLoading, setIsLoading]         = useState(true)
  const [showForm, setShowForm]           = useState(false)
  const [submitting, setSubmitting]       = useState(false)
  const [errorMsg, setErrorMsg]           = useState<string | null>(null)
  const [successMsg, setSuccessMsg]       = useState<string | null>(null)

  const [title, setTitle]             = useState('')
  const [message, setMessage]         = useState('')
  const [targetType, setTargetType]   = useState<'all' | 'branch' | 'student'>('all')
  const [targetValue, setTargetValue] = useState('')
  const [priority, setPriority]       = useState<'normal' | 'high' | 'urgent'>('normal')
  const [durationHours, setDurationHours] = useState(24)

  const fetchAnnouncements = async () => {
    try {
      const res  = await fetch('/api/announcements?mode=admin')
      const data = await res.json()
      if (data.success) setAnnouncements(data.announcements)
    } catch { /* silent */ } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => { fetchAnnouncements() }, [])

  const resetForm = () => {
    setTitle(''); setMessage(''); setTargetType('all')
    setTargetValue(''); setPriority('normal'); setDurationHours(24)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const result = announcementSchema.safeParse({ title, message, targetType, priority, durationHours,
      targetBranch: targetType === 'branch' ? targetValue : undefined,
      targetStudentId: targetType === 'student' ? targetValue : undefined,
    })
    if (!result.success) { setErrorMsg(formError(result.error)); return }
    setSubmitting(true); setErrorMsg(null)
    try {
      const body = result.data
      const res  = await fetch('/api/announcements', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(body),
      })
      const data = await res.json()
      if (data.success) {
        setSuccessMsg('Announcement posted successfully.')
        resetForm(); setShowForm(false); fetchAnnouncements()
        setTimeout(() => setSuccessMsg(null), 4000)
      } else {
        setErrorMsg(data.error || 'Failed to create announcement.')
      }
    } catch (err) {
      setErrorMsg((err as Error).message)
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async (id: string) => {
    try {
      const res  = await fetch(`/api/announcements?id=${id}`, { method: 'DELETE' })
      const data = await res.json()
      if (data.success) setAnnouncements(prev => prev.filter(a => a._id !== id))
    } catch { /* silent */ }
  }

  const activeCount = announcements.filter(a => new Date(a.expiresAt) > new Date()).length

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-ink flex items-center gap-2">
            <Bell className="w-5 h-5 sm:w-6 sm:h-6 text-[#ed143d]" />
            Announcement Management
          </h2>
          <p className="text-muted text-xs sm:text-sm mt-1">
            Post notices to all students, a branch, or a specific student — with a custom visibility window.
          </p>
        </div>
        <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
          {activeCount > 0 && (
            <span className="text-xs font-bold px-3 py-1.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shrink-0">
              {activeCount} Active
            </span>
          )}
          <button
            onClick={() => { setShowForm(p => !p); setErrorMsg(null) }}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#ed143d] hover:bg-rose-700 text-white text-xs sm:text-sm font-bold shadow-lg shadow-[#ed143d]/30 transition-all"
          >
            {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {showForm ? 'Cancel' : 'New Announcement'}
          </button>
        </div>
      </div>

      {/* Success toast */}
      {successMsg && (
        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center gap-3 text-xs sm:text-sm font-semibold">
          <CheckCircle2 className="w-5 h-5 shrink-0" />{successMsg}
        </div>
      )}

      {/* Create Form */}
      {showForm && (
        <div className="rounded-3xl border border-line bg-panel/80 p-4 sm:p-6 shadow-sm space-y-5">
          <h3 className="text-sm sm:text-base font-bold text-ink border-b border-line pb-3.5 flex items-center gap-2">
            <Plus className="w-4 h-4 text-[#ed143d]" />
            Create New Announcement
          </h3>

          <FormError>{errorMsg}</FormError>

          <form noValidate onSubmit={handleSubmit} className="space-y-4">
            {/* Title */}
            <div>
              <label htmlFor="announcement-title" className="text-xs font-semibold text-ink block mb-1.5">Title *</label>
              <input id="announcement-title"
                required value={title} onChange={e => setTitle(e.target.value)}
                placeholder="e.g. Exam Hall Change — Semester 4"
                className="ui-field"
              />
            </div>

            {/* Message */}
            <div>
              <label htmlFor="announcement-message" className="text-xs font-semibold text-ink block mb-1.5">Message *</label>
              <textarea id="announcement-message"
                required value={message} onChange={e => setMessage(e.target.value)}
                rows={3} placeholder="Write the full announcement text here..."
                className="ui-field resize-none"
              />
            </div>

            {/* Target + Priority */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-ink block mb-1.5">Send To</label>
                <Choice label="Send to" value={targetType} onValueChange={value => { setTargetType(value as typeof targetType); setTargetValue('') }}
                  options={[{ value: 'all', label: 'All students' }, { value: 'branch', label: 'Specific branch' }, { value: 'student', label: 'Specific student' }]} />
              </div>
              <div>
                <label className="text-xs font-semibold text-ink block mb-1.5">Priority</label>
                <Choice label="Priority" value={priority} onValueChange={value => setPriority(value as typeof priority)}
                  options={[{ value: 'normal', label: 'Normal' }, { value: 'high', label: 'High' }, { value: 'urgent', label: 'Urgent' }]} />
              </div>
            </div>

            {/* Conditional target value */}
            {targetType !== 'all' && (
              <div>
                <label className="text-xs font-semibold text-ink block mb-1.5">
                  {targetType === 'branch' ? 'Branch Name *' : 'Student Enrollment ID *'}
                </label>
                <input
                  required value={targetValue} onChange={e => setTargetValue(e.target.value)}
                  placeholder={targetType === 'branch' ? 'e.g. Computer Science and Engineering' : 'e.g. SVU2024CS001'}
                  className="ui-field"
                />
              </div>
            )}

            {/* Duration chips */}
            <div>
              <label className="text-xs font-semibold text-ink block mb-2">Visible For</label>
              <div className="flex flex-wrap gap-1.5">
                {DURATION_OPTIONS.map(opt => (
                  <button
                    key={opt.hours} type="button"
                    onClick={() => setDurationHours(opt.hours)}
                    className={`px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                      durationHours === opt.hours
                        ? 'bg-[#ed143d] border-[#ed143d] text-white shadow-md shadow-[#ed143d]/20'
                        : 'bg-canvas border-line text-muted hover:border-line hover:text-ink'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2 border-t border-line">
              <button type="button" onClick={() => { setShowForm(false); resetForm() }} className="px-4 py-2 rounded-xl bg-subtle text-ink hover:bg-subtle text-xs sm:text-sm font-semibold transition-colors">
                Cancel
              </button>
              <button type="submit" disabled={submitting} className="inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2 rounded-xl bg-[#ed143d] hover:bg-rose-700 text-white text-xs sm:text-sm font-bold shadow-lg shadow-[#ed143d]/30 transition-all disabled:opacity-50">
                {submitting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                Post Announcement
              </button>
            </div>
          </form>
        </div>
      )}

      {/* List */}
      <div className="rounded-3xl border border-line bg-panel/80 shadow-sm overflow-hidden">
        <div className="flex items-center justify-between p-4 sm:p-6 border-b border-line">
          <h3 className="font-bold text-ink flex items-center gap-2 text-xs sm:text-sm">
            <Bell className="w-4 h-4 text-[#ed143d]" />
            All Announcements
          </h3>
          <span className="text-xs text-muted">{announcements.length} total · {activeCount} active</span>
        </div>

        {isLoading ? (
          <div className="p-12 text-center text-muted">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-3 text-[#ed143d]" />
            <p className="text-sm">Loading...</p>
          </div>
        ) : announcements.length === 0 ? (
          <div className="p-12 text-center">
            <Bell className="w-10 h-10 mx-auto mb-3 text-muted" />
            <p className="font-semibold text-muted text-sm">No announcements yet</p>
            <p className="text-xs text-muted mt-1">Create one using the button above.</p>
          </div>
        ) : (
          <div className="divide-y divide-line/60">
            {announcements.map(ann => {
              const isActive  = new Date(ann.expiresAt) > new Date()
              const TargetIcon = targetIcon[ann.targetType]
              return (
                <div key={ann._id} className="p-4 sm:p-5 hover:bg-subtle/30 transition-colors flex items-start gap-3 sm:gap-4">
                  <div className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${priorityDot[ann.priority]}`} />
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold text-xs sm:text-sm text-ink">{ann.title}</p>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border capitalize ${priorityBadge[ann.priority]}`}>
                        {ann.priority}
                      </span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                        isActive
                          ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                          : 'bg-subtle text-muted border-line'
                      }`}>
                        {isActive ? 'Active' : 'Expired'}
                      </span>
                    </div>
                    <p className="text-xs text-muted leading-5">{ann.message}</p>
                    <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-[10px] sm:text-[11px] text-muted pt-0.5">
                      <span className="flex items-center gap-1">
                        <TargetIcon className="w-3 h-3 shrink-0" />
                        {ann.targetType === 'all'     && 'All Students'}
                        {ann.targetType === 'branch'  && `Branch: ${ann.targetBranch}`}
                        {ann.targetType === 'student' && `Student: ${ann.targetStudentId}`}
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3 shrink-0" />
                        {isActive
                          ? timeRemaining(ann.expiresAt)
                          : `Expired ${new Date(ann.expiresAt).toLocaleDateString()}`
                        }
                      </span>
                      <span>Posted {new Date(ann.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                  <ConfirmAction title="Delete announcement?" description="Students will no longer see this announcement." action="Delete announcement" onConfirm={() => void handleDelete(ann._id)} trigger={<button
                    className="shrink-0 p-2 rounded-lg text-muted hover:bg-rose-500/10 hover:text-rose-400 transition-colors"
                    title="Delete announcement"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>} />
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
