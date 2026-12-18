import type { VercelRequest, VercelResponse } from '@vercel/node'
import { handleApi } from '../src/server/http.js'

export default function handler(req: VercelRequest, res: VercelResponse) {
  const route = req.query.__handler
  if (typeof route !== 'string') return res.status(404).json({ success: false, error: 'Unknown API endpoint' })
  delete req.query.__handler
  return handleApi('/api/' + route, req, res)
}
