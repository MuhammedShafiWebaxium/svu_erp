import type { PoolClient } from 'pg'
import { rows, transaction } from '../lib/db.js'
import { createNotification } from './notificationService.js'

const threadFields = `id AS "_id", student_id AS "studentId", student_name AS "studentName", subject,
  category, priority, status, resolution_requested_at AS "resolutionRequestedAt",
  last_message_at AS "lastMessageAt", created_at AS "createdAt"`
const messageFields = `id AS "_id", thread_id AS "threadId", sender_type AS "senderType",
  sender_id AS "senderId", sender_name AS "senderName", body, created_at AS "createdAt"`
type Thread = { _id: string; studentId: string; subject: string; status: string }

export function getStudentThreads(studentId: string) {
  return rows(`SELECT ${threadFields} FROM support_threads WHERE student_id=$1 ORDER BY last_message_at DESC`, [studentId])
}

export async function getThread(threadId: string, studentId?: string) {
  const [thread] = await rows(`SELECT ${threadFields} FROM support_threads WHERE id::text=$1 AND ($2::text IS NULL OR student_id=$2)`, [threadId, studentId])
  if (!thread) return null
  const [messages, events] = await Promise.all([
    rows(`SELECT ${messageFields} FROM support_messages WHERE thread_id=$1 ORDER BY created_at,id`, [threadId]),
    rows(`SELECT id AS "_id", thread_id AS "threadId", actor_type AS "actorType", actor_name AS "actorName",
      event_type AS "eventType", old_value AS "oldValue", new_value AS "newValue", created_at AS "createdAt"
      FROM support_events WHERE thread_id=$1 ORDER BY created_at,id`, [threadId]),
  ])
  return { thread, messages, events }
}

async function addMessage(client: PoolClient, threadId: string, type: string, sender: string, name: string, body: string) {
  const [message] = await rows(`INSERT INTO support_messages(thread_id,sender_type,sender_id,sender_name,body)
    VALUES ($1,$2,$3,$4,$5) RETURNING ${messageFields}`, [threadId,type,sender,name,body], client)
  return message
}

async function addEvent(client: PoolClient, threadId: string, type: string, name: string, event: string, previous?: string, next?: string) {
  await rows(`INSERT INTO support_events(thread_id,actor_type,actor_name,event_type,old_value,new_value)
    VALUES ($1,$2,$3,$4,$5,$6)`, [threadId,type,name,event,previous,next], client)
}

export async function createThread(data: {studentId: string; studentName: string; subject: string; body: string; category?: string; priority?: string}) {
  return transaction(async client => {
    const [thread] = await rows<Thread>(`INSERT INTO support_threads(student_id,student_name,subject,category,priority)
      VALUES ($1,$2,$3,$4,$5) RETURNING ${threadFields}`,
      [data.studentId,data.studentName,data.subject,data.category || 'general',data.priority || 'normal'], client)
    await addMessage(client, thread._id, 'student', data.studentId, data.studentName, data.body)
    await addEvent(client, thread._id, 'student', data.studentName, 'created', undefined, data.subject)
    await createNotification({ recipientType: 'ADMIN', kind: 'ticket_opened', title: `New Ticket: ${data.subject}`,
      body: `${data.studentName} opened a support ticket.`, link: `/tickets/${thread._id}` }, client)
    return thread
  })
}

async function lockThread(client: PoolClient, id: string, studentId?: string) {
  const [thread] = await rows<Thread>(`SELECT ${threadFields} FROM support_threads WHERE id::text=$1
    AND ($2::text IS NULL OR student_id=$2) FOR UPDATE`, [id, studentId], client)
  return thread
}

export async function sendMessage(data: {threadId: string; senderType: 'student' | 'admin'; senderId: string; senderName: string; body: string}) {
  return transaction(async client => {
    const admin = data.senderType === 'admin'
    const thread = await lockThread(client, data.threadId, admin ? undefined : data.senderId)
    if (!thread) return null
    const message = await addMessage(client, thread._id, data.senderType, data.senderId, data.senderName, data.body)
    const status = admin ? 'in_progress' : thread.status === 'resolved' ? 'open' : thread.status
    await rows('UPDATE support_threads SET status=$2,last_message_at=now() WHERE id=$1', [thread._id,status], client)
    await addEvent(client, thread._id, data.senderType, data.senderName, 'message_sent')
    await createNotification({
      recipientType: admin ? 'STUDENT' : 'ADMIN', studentId: admin ? thread.studentId : undefined,
      kind: 'ticket_replied', title: `${admin ? 'Reply on' : 'Student replied'}: ${thread.subject}`,
      body: `${data.senderName} sent a new message.`, link: `/${admin ? 'my-tickets' : 'tickets'}/${thread._id}`,
    }, client)
    return message
  })
}

export async function updateThreadStatus(data: {threadId: string; status: string; actorName: string; actorType: 'student' | 'admin'; studentId?: string}) {
  if (!['open','in_progress','resolution_pending','resolved','closed'].includes(data.status)) return false
  return transaction(async client => {
    const thread = await lockThread(client, data.threadId, data.studentId)
    if (!thread) return false
    await rows(`UPDATE support_threads SET status=$2,
      resolution_requested_at=CASE WHEN $2='resolution_pending' THEN now() ELSE resolution_requested_at END,
      last_message_at=CASE WHEN $2='open' THEN now() ELSE last_message_at END WHERE id=$1`, [thread._id,data.status], client)
    await addEvent(client, thread._id, data.actorType, data.actorName, 'status_changed', thread.status, data.status)
    if (data.actorType === 'admin') {
      const resolved = data.status === 'resolved'
      await createNotification({ studentId: thread.studentId, recipientType: 'STUDENT',
        kind: resolved ? 'ticket_resolved' : 'ticket_status_changed',
        title: `Ticket ${resolved ? 'Resolved' : 'Updated'}: ${thread.subject}`,
        body: `Status changed from ${thread.status} to ${data.status}.`, link: `/my-tickets/${thread._id}` }, client)
    }
    return true
  })
}

export function reopenThread(data: {threadId: string; studentId: string; studentName: string}) {
  return updateThreadStatus({ ...data, status: 'open', actorType: 'student', actorName: data.studentName })
}

export async function getAllThreads(opts: {status?: string; category?: string; page?: number; limit?: number}) {
  const page = Math.max(1, Math.min(opts.page || 1, 100000))
  const limit = Math.max(1, Math.min(opts.limit || 30, 100))
  const where = `($1='all' OR status=$1) AND CASE $2 WHEN 'all' THEN true
    WHEN 'support' THEN category NOT IN ('assignment','project') ELSE category=$2 END`
  const params = [opts.status || 'all', opts.category || 'all']
  const [count] = await rows<{total: number}>(`SELECT count(*)::int AS total FROM support_threads WHERE ${where}`, params)
  const threads = await rows(`SELECT ${threadFields} FROM support_threads WHERE ${where}
    ORDER BY last_message_at DESC,id LIMIT $3 OFFSET $4`, [...params, limit, (page - 1) * limit])
  return { threads, total: count.total, page, totalPages: Math.ceil(count.total / limit) }
}
