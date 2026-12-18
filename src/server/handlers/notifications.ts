import type { VercelRequest, VercelResponse } from '@vercel/node'
import { getActor } from '../auth.js'
import { createNotification, getUnreadCount, listNotifications, updateInbox } from '../notificationService.js'
import type { RecipientType } from '../notificationService.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === 'OPTIONS') return res.status(200).end()
  const actor = await getActor(req)
  if (!actor) return res.status(401).json({ success: false, error: 'Sign in required' })
  const scope = { recipientType: (actor.role === 'admin' ? 'ADMIN' : 'STUDENT') as RecipientType,
    studentId: actor.role === 'student' ? actor.id : undefined }
  if (req.method === 'GET') {
    if (req.query.action === 'unreadCount') return res.json({ success: true, count: await getUnreadCount(scope) })
    return res.json({ success: true, ...await listNotifications({
      ...scope, filter: String(req.query.filter ?? 'all'), page: Number(req.query.page), limit: Number(req.query.limit),
    }) })
  }
  if (req.method === 'POST') {
    const { action, id, data } = req.body ?? {}
    if (action === 'create' && actor.role === 'admin') {
      return res.json({ success: true, notification: await createNotification(data) })
    }
    if (await updateInbox(scope, action, id)) return res.json({ success: true })
    return res.status(400).json({ success: false, error: 'Invalid action or notification' })
  }
  return res.status(405).json({ success: false, error: 'Method Not Allowed' })
}
