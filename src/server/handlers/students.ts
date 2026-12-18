import type { VercelRequest, VercelResponse } from '@vercel/node'
import { fetchStudentsFromDatabase, clearAllStudentsFromDatabase } from '../studentService.js'
import { rows, transaction } from '../../lib/db.js'
import { z } from 'zod'
import { studentLevelUpdate } from '../../lib/studentLevels.js'

const levelRequest = z.object({ studentId: z.string().min(1).max(250), update: studentLevelUpdate })

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === 'OPTIONS') {
    return res.status(200).end()
  }

  if (req.method === 'GET') {
    const q = typeof req.query.q === 'string' ? req.query.q : ''
    const evaluation = req.query.evaluation
    if (evaluation !== undefined && evaluation !== 'pre' && evaluation !== 'completed') {
      return res.status(400).json({ success: false, error: 'Invalid evaluation filter.' })
    }
    const result = await fetchStudentsFromDatabase(q, evaluation || req.query.directory === '1' ? null : 100, evaluation)
    return res.status(result.success ? 200 : 500).json(result)
  }

  if (req.method === 'PATCH') {
    const parsed = levelRequest.safeParse(req.body)
    if (!parsed.success) return res.status(400).json({ error: 'Invalid student level or enrollment number.' })
    const { studentId, update } = parsed.data
    const changed = await transaction(async client => {
      if (update.kind === 'checkpoint') {
        const [student] = await rows(`UPDATE students SET profile=profile || jsonb_build_object('studentLevels',
          coalesce(profile->'studentLevels','{}'::jsonb) || jsonb_build_object($2::text,$3::boolean)),
          updated_at=now() WHERE id=$1 RETURNING id`,
          [studentId, update.key, update.completed], client)
        return student ? 'saved' : 'missing'
      }
      if (update.enrollment) {
        await client.query("SELECT pg_advisory_xact_lock(hashtext('svu-student-enrollment'), hashtext(lower($1)))", [update.enrollment])
        const [duplicate] = await rows(`SELECT id FROM students WHERE id<>$1
          AND lower(btrim(coalesce(enrollment_id,profile->>'enrollmentID'))) = lower($2) LIMIT 1`,
          [studentId, update.enrollment], client)
        if (duplicate) return 'duplicate'
      }
      const [student] = await rows(`UPDATE students SET enrollment_id=nullif($2,''),
        profile=(profile-'enrollmentID') || '{"enrollmentConfirmed":true}'::jsonb,
        updated_at=now() WHERE id=$1 RETURNING id`, [studentId, update.enrollment], client)
      return student ? 'saved' : 'missing'
    })
    if (changed === 'missing') return res.status(404).json({ error: 'Student not found.' })
    if (changed === 'duplicate') return res.status(409).json({ error: 'This enrollment number is already assigned to another student.' })
    return res.json({ success: true, update })
  }

  if (req.method === 'DELETE') {
    const result = await clearAllStudentsFromDatabase()
    return res.status(result.success ? 200 : 500).json(result)
  }

  return res.status(405).json({ success: false, error: 'Method Not Allowed' })
}
