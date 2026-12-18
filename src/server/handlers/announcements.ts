import { announcementSchema, formError } from '../../lib/formSchemas.js'
import type { VercelRequest, VercelResponse } from '@vercel/node'
import { rows } from '../../lib/db.js'
import { getActor } from '../auth.js'
import { createAnnouncement, getAllAnnouncements, getActiveAnnouncementsForStudent, deleteAnnouncement } from '../announcementService.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const actor = await getActor(req)
  if (!actor) return res.status(401).json({ success: false, error: 'Sign in required' })
  if (req.method === 'GET') {
    if (actor.role === 'admin') return res.json(await getAllAnnouncements())
    const [student] = await rows<{enrollmentID?: string; applicationID?: string; branch?: string}>(`SELECT s.enrollment_id AS "enrollmentID",
      s.application_id AS "applicationID", b.name AS branch FROM students s JOIN branches b ON s.branch_id=b.id WHERE s.id=$1`, [actor.id])
    return res.json(await getActiveAnnouncementsForStudent({ ...student, studentId: actor.id }))
  }
  if (actor.role !== 'admin') return res.status(403).json({ success: false, error: 'Forbidden' })
  if (req.method === 'POST') {
    const result = announcementSchema.safeParse(req.body)
    if (!result.success) return res.status(400).json({ success: false, error: formError(result.error) })
    return res.status(201).json(await createAnnouncement(result.data))
  }
  if (req.method === 'DELETE' && typeof req.query.id === 'string') return res.json(await deleteAnnouncement(req.query.id))
  return res.status(405).json({ success: false, error: 'Method Not Allowed' })
}
