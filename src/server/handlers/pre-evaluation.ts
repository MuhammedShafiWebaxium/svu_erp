import type { VercelRequest, VercelResponse } from '@vercel/node'
import { z } from 'zod'
import { rows, transaction } from '../../lib/db.js'
import { assessmentSchema, type EvaluationSubject } from '../../lib/preEvaluation.js'

const studentId = z.string().min(1).max(250)
const submission = z.object({ studentId, subjectId: z.uuid(), assessment: assessmentSchema })

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === 'GET') {
    const id = studentId.safeParse(req.query.studentId)
    if (!id.success) return res.status(400).json({ error: 'Invalid student.' })
    const [student] = await rows<{ name: string }>(`SELECT coalesce(nullif(profile#>>'{personalDetails,name}',''),
      enrollment_id, application_id, 'Student') AS name FROM students WHERE id=$1`, [id.data])
    if (!student) return res.status(404).json({ error: 'Student not found.' })
    const subjects = await rows<EvaluationSubject>(`SELECT p.id, p.semester, p.code, p.title, p.credit::text,
      p.syllabus_id AS "syllabusId", sy.name AS syllabus, p.scheme, saved.details->'assessment' AS assessment
      FROM students s JOIN program_subjects p ON (p.course_id,p.branch_id)=(s.course_id,s.branch_id)
      JOIN program_syllabuses sy ON sy.id=p.syllabus_id
      LEFT JOIN LATERAL (
        SELECT details FROM evaluation_subjects WHERE student_id=s.id AND details->>'programSubjectId'=p.id::text
        ORDER BY position DESC LIMIT 1
      ) saved ON true
      WHERE s.id=$1 ORDER BY sy.start_period DESC,p.scheme,p.semester,p.code,p.id`, [id.data])
    return res.json({ student, subjects })
  }
  if (req.method !== 'PUT') return res.status(405).json({ error: 'Method not allowed.' })
  const parsed = submission.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message })
  const { studentId: id, subjectId, assessment } = parsed.data
  const outcome = await transaction(async client => {
    const [student] = await rows<{ course_id: string; branch_id: string }>(
      'SELECT course_id,branch_id FROM students WHERE id=$1 FOR UPDATE', [id], client)
    if (!student) return 'Student not found.'
    const [subject] = await rows<{ code: string; title: string; semester: number; credit: string }>(
      'SELECT code,title,semester,credit FROM program_subjects WHERE id=$1 AND course_id=$2 AND branch_id=$3 FOR SHARE',
      [subjectId, student.course_id, student.branch_id], client)
    if (!subject) return 'This subject is not mapped to the student’s current branch.'
    const started = await rows(`INSERT INTO evaluations(student_id,status) VALUES ($1,'In Progress')
      ON CONFLICT (student_id) DO UPDATE SET status='In Progress'
      WHERE lower(btrim(evaluations.status)) NOT IN ('complete','completed') RETURNING student_id`, [id], client)
    if (!started.length) return 'This evaluation is already completed.'
    const details = {
      programSubjectId: subjectId, btuSubjectCode: subject.code, btuSubjectTitle: subject.title,
      semester: subject.semester, credits: Number(subject.credit), assessment,
    }
    const updated = await rows(`UPDATE evaluation_subjects SET details=details || $3::jsonb
      WHERE student_id=$1 AND details->>'programSubjectId'=$2 RETURNING position`, [id, subjectId, details], client)
    if (!updated.length) await rows(`INSERT INTO evaluation_subjects(student_id,position,details)
      SELECT $1,coalesce(max(position),0)+1,$2 FROM evaluation_subjects WHERE student_id=$1`, [id, details], client)
    return null
  })
  return outcome ? res.status(409).json({ error: outcome }) : res.json({ assessment })
}
