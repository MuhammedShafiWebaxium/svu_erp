import type { PoolClient } from 'pg'
import { rows } from '../lib/db.js'

export type RecipientType = 'STUDENT' | 'ADMIN'
type Inbox = {studentId?: string; recipientType: RecipientType}
const scope = 'recipient_type=$1 AND student_id IS NOT DISTINCT FROM $2::text'
const fields = `id AS "_id", student_id AS "studentId", recipient_type AS "recipientType", kind, title, body, link,
  read_at AS "readAt", read_at IS NOT NULL AS "isRead", is_deleted AS "isDeleted", created_at AS "createdAt"`
const params = (opts: Inbox) => [opts.recipientType, opts.studentId ?? null]

export async function createNotification(data: Inbox & {kind: string; title: string; body: string; link?: string}, client?: PoolClient) {
  const [item] = await rows(`INSERT INTO notifications(student_id,recipient_type,kind,title,body,link)
    VALUES ($1,$2,$3,$4,$5,$6) RETURNING ${fields}`,
    [data.studentId, data.recipientType, data.kind, data.title, data.body, data.link], client)
  return item
}

export async function listNotifications(opts: Inbox & {filter?: string; page?: number; limit?: number}) {
  const page = Math.max(1, Math.min(opts.page || 1, 100000))
  const limit = Math.max(1, Math.min(opts.limit || 20, 100))
  const where = `${scope} AND NOT is_deleted AND CASE $3 WHEN 'read' THEN read_at IS NOT NULL
    WHEN 'unread' THEN read_at IS NULL ELSE true END`
  const args = [...params(opts), opts.filter ?? 'all']
  const [count] = await rows<{total: number}>(`SELECT count(*)::int AS total FROM notifications WHERE ${where}`, args)
  const items = await rows(`SELECT ${fields} FROM notifications WHERE ${where} ORDER BY created_at DESC,id LIMIT $4 OFFSET $5`,
    [...args, limit, (page - 1) * limit])
  return { items, total: count.total, page, totalPages: Math.ceil(count.total / limit) }
}

export async function getUnreadCount(opts: Inbox) {
  const [row] = await rows<{count: number}>(`SELECT count(*)::int FROM notifications WHERE ${scope} AND NOT is_deleted AND read_at IS NULL`, params(opts))
  return row.count
}

export async function updateInbox(opts: Inbox, action: string, id?: string) {
  if (action === 'markRead' || action === 'delete') {
    if (!id) return false
    const setting = action === 'markRead' ? 'read_at=coalesce(read_at,now())' : 'is_deleted=true'
    return (await rows(`UPDATE notifications SET ${setting} WHERE ${scope} AND id::text=$3 AND NOT is_deleted RETURNING id`, [...params(opts), id])).length > 0
  }
  if (action === 'markAllRead' || action === 'clearAll') {
    const setting = action === 'markAllRead' ? 'read_at=coalesce(read_at,now())' : 'is_deleted=true'
    await rows(`UPDATE notifications SET ${setting} WHERE ${scope} AND NOT is_deleted`, params(opts))
    return true
  }
  return false
}
