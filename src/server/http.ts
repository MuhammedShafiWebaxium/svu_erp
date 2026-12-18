import type { IncomingMessage, ServerResponse } from 'node:http'
import type { VercelRequest, VercelResponse } from '@vercel/node'
import { endSession, getActor } from './auth.js'

type Handler = (req: VercelRequest, res: VercelResponse) => unknown
const endpoints: Record<string, () => Promise<{default: Handler}>> = {
  '/api/auth/admin-login': () => import('./handlers/admin-login.js'),
  '/api/auth/student-login': () => import('./handlers/login.js'),
  '/api/announcements': () => import('./handlers/announcements.js'),
  '/api/pre-admissions': () => import('./handlers/pre-admissions.js'),
  '/api/program': () => import('./handlers/program.js'),
  '/api/pre-evaluation': () => import('./handlers/pre-evaluation.js'),
  '/api/assignments': () => import('./handlers/assignments.js'),
  '/api/classes': () => import('./handlers/classes.js'),
  '/api/dashboard-stats': () => import('./handlers/dashboard-stats.js'),
  '/api/internships': () => import('./handlers/internships.js'),
  '/api/projects': () => import('./handlers/projects.js'),
  '/api/notifications': () => import('./handlers/notifications.js'),
  '/api/students': () => import('./handlers/students.js'),
  '/api/support': () => import('./handlers/support.js'),
}
const publicRoutes = new Set(['/api/auth/admin-login','/api/auth/student-login','/api/auth/logout','/api/kampus-launch'])
const adminRoutes = new Set(['/api/dashboard-stats','/api/students','/api/evaluation/update-subjects','/api/pre-admissions','/api/program','/api/pre-evaluation'])
const adminWrites = new Set(['/api/assignments','/api/classes','/api/internships','/api/projects'])

export async function handleApi(path: string, req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method === 'OPTIONS') return res.status(204).end()
  if (req.method !== 'GET' && req.headers['sec-fetch-site'] === 'cross-site') {
    return res.status(403).json({ success: false, error: 'Forbidden' })
  }
  try {
    if (!publicRoutes.has(path)) {
      const actor = await getActor(req)
      if (!actor) return res.status(401).json({ success: false, error: 'Sign in required' })
      if (actor.role !== 'admin' && (adminRoutes.has(path) || (adminWrites.has(path) && req.method !== 'GET'))) {
        return res.status(403).json({ success: false, error: 'Forbidden' })
      }
    }
    if (path === '/api/auth/logout' && req.method === 'POST') {
      await endSession(req,res)
      return res.json({ success: true })
    }
    if (path === '/api/kampus-launch' && req.method === 'GET') return res.redirect(302, 'https://test.kampus.org.in/login')
    if (path === '/api/evaluation/update-subjects' && req.method === 'POST' && Array.isArray(req.body?.rows)) {
      const { updateEvaluationSubjects } = await import('./studentService.js')
      return res.json(await updateEvaluationSubjects(req.body.rows))
    }
    if (path === '/api/files') {
      const { handleFiles } = await import('./storage.js')
      return await handleFiles(req, res)
    }
    if (Object.hasOwn(endpoints,path)) return await (await endpoints[path]()).default(req,res)
    return res.status(404).json({ success: false, error: 'Unknown API endpoint' })
  } catch (error) {
    console.error('API request failed', path, error)
    if (!res.headersSent) return res.status(500).json({ success: false, error: 'Server error' })
    res.end()
  }
}

export async function serveApi(req: IncomingMessage, res: ServerResponse, url: URL) {
  const response = Object.assign(res, {
    status(code: number) { res.statusCode = code; return response },
    json(body: unknown) { res.setHeader('Content-Type','application/json; charset=utf-8'); res.end(JSON.stringify(body)); return response },
    redirect(code: number, location: string) { res.writeHead(code, { Location: location }); res.end(); return response },
  }) as unknown as VercelResponse
  let body: unknown
  if (req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS') {
    const chunks: Buffer[] = []
    let size = 0
    try {
      for await (const chunk of req.iterator({ destroyOnReturn: false })) {
        const data = Buffer.from(chunk)
        size += data.length
        if (size > 5 * 1024 * 1024) {
          req.resume()
          return response.status(413).json({ success: false, error: 'Request exceeds 5 MB' })
        }
        chunks.push(data)
      }
      const raw = Buffer.concat(chunks).toString('utf8')
      body = raw && req.headers['content-type']?.includes('application/json') ? JSON.parse(raw) : raw
    } catch {
      return response.status(400).json({ success: false, error: 'Invalid request body' })
    }
  }
  const request = Object.assign(req, { body, query: Object.fromEntries(url.searchParams) }) as VercelRequest
  return handleApi(url.pathname,request,response)
}
