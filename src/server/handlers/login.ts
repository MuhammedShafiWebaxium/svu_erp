import { studentLoginSchema, formError } from '../../lib/formSchemas.js'
import type { VercelRequest, VercelResponse } from '@vercel/node'
import { authenticateStudent } from '../studentService.js'
import { allowLogin, startSession } from '../auth.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === 'OPTIONS') return res.status(200).end()
  if (req.method !== 'POST') return res.status(405).json({ success: false, error: 'Method Not Allowed' })
  const input = studentLoginSchema.safeParse(req.body)
  if (!input.success) return res.status(400).json({ success: false, error: formError(input.error) })
  if (!await allowLogin(req, 'student', input.data.phone)) {
    return res.status(429).json({ success: false, error: 'Try again later or check your phone number.' })
  }
  const result = await authenticateStudent(input.data.phone, input.data.dob)
  if (!result.success) return res.status(401).json(result)
  await startSession(req, res, { id: result.studentId, role: 'student' })
  return res.json({ success: true, student: result.student })
}
