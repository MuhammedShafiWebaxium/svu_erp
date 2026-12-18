import { adminLoginSchema, formError } from '../../lib/formSchemas.js'
import type { VercelRequest, VercelResponse } from '@vercel/node'
import { allowLogin, findAdmin, startSession } from '../auth.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === 'OPTIONS') return res.status(200).end()
  if (req.method !== 'POST') return res.status(405).json({ success: false, error: 'Method Not Allowed' })
  const input = adminLoginSchema.safeParse(req.body)
  if (!input.success) return res.status(400).json({ success: false, error: formError(input.error) })
  if (!await allowLogin(req, 'admin', input.data.email)) {
    return res.status(429).json({ success: false, error: 'Try again later or check your email address.' })
  }
  const id = await findAdmin(input.data.email, input.data.password)
  if (!id) return res.status(401).json({ success: false, error: 'Invalid email or password.' })
  await startSession(req, res, { id, role: 'admin' })
  return res.json({ success: true, role: 'staff' })
}
