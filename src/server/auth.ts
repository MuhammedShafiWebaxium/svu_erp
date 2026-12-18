import { createHash, randomBytes, scrypt, scryptSync, timingSafeEqual } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { promisify } from 'node:util'
import { rows } from '../lib/db.js'

export type Actor = { id: string; role: 'admin' | 'student' }
const cookie = 'svu_session'
const digest = (token: string) => createHash('sha256').update(token).digest('hex')
const derive = promisify(scrypt)

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString('hex')
  return salt + ':' + scryptSync(password, salt, 64).toString('hex')
}

export async function findAdmin(email: string, password: string) {
  if (typeof email !== 'string' || typeof password !== 'string' || password.length > 1024) return null
  const [admin] = await rows<{id: string; password_hash: string}>('SELECT id,password_hash FROM admins WHERE email=$1', [email.trim().toLowerCase()])
  const [salt, hash] = (admin?.password_hash ?? dummyHash).split(':')
  const candidate = await derive(password, salt, 64) as Buffer
  return timingSafeEqual(candidate, Buffer.from(hash, 'hex')) ? admin?.id ?? null : null
}

const dummyHash = hashPassword(randomBytes(24).toString('hex'))

export async function allowLogin(req: IncomingMessage, role: Actor['role'], identity: unknown) {
  if (typeof identity !== 'string' || !identity.trim() || identity.length > 254) return false
  const normalized = role === 'admin' ? identity.trim().toLowerCase() : identity.replace(/\D/g, '').slice(-10)
  const bucket = Math.floor(Date.now() / 600_000)
  const identityKey = digest(role + ':identity:' + normalized)
  const addressKey = digest(role + ':address:' + (req.socket.remoteAddress ?? 'unknown'))
  const counts = await rows<{key: string; attempts: number}>(`INSERT INTO login_attempts(key,bucket)
    SELECT key,$2 FROM unnest($1::text[]) AS entries(key) ORDER BY key
    ON CONFLICT(key,bucket) DO UPDATE SET attempts=login_attempts.attempts+1 RETURNING key,attempts`, [[identityKey,addressKey], bucket])
  if (Math.random() < 0.02) await rows('DELETE FROM login_attempts WHERE bucket < $1', [bucket - 1])
  return counts.every(row => row.attempts <= (row.key === identityKey ? 10 : 600))
}

function tokenFrom(req: IncomingMessage) {
  return /(?:^|;\s*)svu_session=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie ?? '')?.[1]
}

function setCookie(res: ServerResponse, token: string, age: number) {
  const secure = process.env.NODE_ENV === 'production' && process.env.COOKIE_SECURE !== 'false' ? '; Secure' : ''
  res.setHeader('Set-Cookie', `${cookie}=${token}; Max-Age=${age}; Path=/; HttpOnly; SameSite=Lax${secure}`)
}

export async function startSession(req: IncomingMessage, res: ServerResponse, actor: Actor) {
  const oldToken = tokenFrom(req)
  if (oldToken) await rows('DELETE FROM sessions WHERE token_hash=$1', [digest(oldToken)])
  const token = randomBytes(32).toString('hex')
  const age = 8 * 60 * 60
  await rows("INSERT INTO sessions VALUES ($1,$2,$3,now() + interval '8 hours')", [digest(token), actor.id, actor.role])
  setCookie(res, token, age)
}

export async function getActor(req: IncomingMessage): Promise<Actor | undefined> {
  const token = tokenFrom(req)
  if (!token) return undefined
  const [actor] = await rows<Actor>('SELECT actor_id AS id,role FROM sessions WHERE token_hash=$1 AND expires_at>now()', [digest(token)])
  return actor
}

export async function endSession(req: IncomingMessage, res: ServerResponse) {
  const token = tokenFrom(req)
  if (token) await rows('DELETE FROM sessions WHERE token_hash=$1', [digest(token)])
  setCookie(res, '', 0)
}
