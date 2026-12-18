import type { VercelRequest, VercelResponse } from '@vercel/node'
import { fetchStudentsFromDatabase, clearAllStudentsFromDatabase } from '../studentService.js'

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
    const result = await fetchStudentsFromDatabase(q, 100, evaluation)
    return res.status(result.success ? 200 : 500).json(result)
  }

  if (req.method === 'DELETE') {
    const result = await clearAllStudentsFromDatabase()
    return res.status(result.success ? 200 : 500).json(result)
  }

  return res.status(405).json({ success: false, error: 'Method Not Allowed' })
}
