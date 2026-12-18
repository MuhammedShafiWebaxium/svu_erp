import type { VercelRequest, VercelResponse } from '@vercel/node'
import { z } from 'zod'
import { rows, transaction } from '../../lib/db.js'
import { admitApplicationSchema, preAdmissionSchema, type PreAdmission, type PreAdmissionDetails, type PreAdmissionListItem } from '../../lib/preAdmission.js'
import { getActor } from '../auth.js'

const listQuery = z.object({
  q: z.string().trim().max(160).default(''),
  page: z.coerce.number().int().min(1).max(100000).default(1),
})

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === 'PATCH') {
    const actor = await getActor(req)
    if (actor?.role !== 'admin') return res.status(403).json({ success: false, error: 'Forbidden' })
    const input = admitApplicationSchema.safeParse(req.body)
    if (!input.success) return res.status(400).json({ success: false, error: 'Select an admission batch.' })
    const { id, admissionBatch } = input.data
    const admitted = await transaction(async client => {
      const [application] = await rows<{
        full_name: string; email: string; programme: string; admitted_at: Date | null
        application_details: Omit<PreAdmission, 'fullName' | 'email' | 'programme'>
      }>('SELECT full_name,email,programme,admitted_at,application_details FROM pre_admissions WHERE id=$1 FOR UPDATE', [id], client)
      if (!application) return 'missing'
      if (application.admitted_at) return 'already'
      const details = application.application_details
      const [course] = await rows<{ id: string }>(`INSERT INTO courses(name) VALUES ($1)
        ON CONFLICT(name) DO UPDATE SET name=excluded.name RETURNING id`, [application.programme], client)
      const [branch] = await rows<{ id: string }>(`INSERT INTO branches(course_id,name) VALUES ($1,$2)
        ON CONFLICT(course_id,name) DO UPDATE SET name=excluded.name RETURNING id`, [course.id, application.programme], client)
      await rows('INSERT INTO students(id,course_id,branch_id,application_id,profile) VALUES ($1,$2,$3,$4,$5)',
        ['pre-' + id, course.id, branch.id, id, {
          applicationID: id, admissionBatch, status: 'Admitted', verificationPending: true,
          personalDetails: {
            name: application.full_name, email: application.email, mobileNumber: details.mobile, dateOfBirth: details.dateOfBirth,
            fatherName: details.fatherName, motherName: details.motherName, gender: details.gender, nationality: details.nationality,
            permanentAddress: details.permanentAddress, correspondenceAddress: details.residentialAddress,
          },
          academicDetails: { nameOfPrograme: application.programme, branch: application.programme, parentUniversity: details.institutionName },
        }], client)
      await rows('UPDATE pre_admissions SET admission_batch=$2, admitted_at=now() WHERE id=$1', [id, admissionBatch], client)
      return 'saved'
    })
    if (admitted === 'missing') return res.status(404).json({ success: false, error: 'Application not found.' })
    if (admitted === 'already') return res.status(409).json({ success: false, error: 'This application has already been admitted.' })
    return res.json({ success: true })
  }
  if (req.method === 'POST') {
    const actor = await getActor(req)
    if (actor?.role !== 'admin') return res.status(403).json({ success: false, error: 'Forbidden' })
    const input = preAdmissionSchema.safeParse(req.body)
    if (!input.success) {
      return res.status(400).json({
        success: false, error: input.error.issues[0]?.message,
        issues: input.error.issues.map(issue => ({ field: issue.path[0], message: issue.message })),
      })
    }
    const { fullName, email, programme, ...details } = input.data
    const [saved] = await rows<{ id: string }>(`INSERT INTO pre_admissions
      (full_name, email, programme, application_details, created_by)
      VALUES ($1,$2,$3,$4,$5) RETURNING id`, [fullName, email, programme, details, actor.id])
    return res.status(201).json({ success: true, id: saved.id })
  }

  if (req.method !== 'GET') return res.status(405).json({ success: false, error: 'Method Not Allowed' })
  if (req.query.id !== undefined) {
    const id = z.uuid().safeParse(req.query.id)
    if (!id.success) return res.status(400).json({ success: false, error: 'Invalid application ID.' })
    const [found] = await rows<{ application: PreAdmissionDetails }>(`SELECT application_details || jsonb_build_object(
      'id', id, 'fullName', full_name, 'email', email, 'programme', programme,
      'admissionBatch', admission_batch, 'createdAt', created_at) AS application
      FROM pre_admissions WHERE id=$1`, [id.data])
    if (!found) return res.status(404).json({ success: false, error: 'Application not found.' })
    return res.json({ success: true, application: found.application })
  }
  const input = listQuery.safeParse(req.query)
  if (!input.success) return res.status(400).json({ success: false, error: 'Invalid list filters.' })
  const { q, page } = input.data
  const limit = 20
  const data = await rows<PreAdmissionListItem>(`SELECT id, full_name AS "fullName", email, programme,
    admission_batch AS "admissionBatch", admitted_at AS "admittedAt", created_at AS "createdAt"
    FROM pre_admissions
    WHERE $1='' OR strpos(lower(concat_ws(' ', full_name, email, programme, admission_batch)), lower($1))>0
    ORDER BY created_at DESC,id DESC LIMIT $2 OFFSET $3`, [q, limit + 1, (page - 1) * limit])
  return res.json({ success: true, applications: data.slice(0, limit), hasNext: data.length > limit })
}
