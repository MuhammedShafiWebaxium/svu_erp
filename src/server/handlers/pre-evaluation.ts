import type { VercelRequest, VercelResponse } from '@vercel/node'
import { z } from 'zod'
import { rows, transaction } from '../../lib/db.js'
import { assessmentSchema, evaluationOutcomeSchema, type EvaluationSubject } from '../../lib/preEvaluation.js'

const studentId = z.string().min(1).max(250)
const submission = z.object({ studentId, subjectId: z.uuid(), assessment: assessmentSchema })
const completion = z.object({ studentId, syllabusId: z.uuid(), scheme: z.string().min(1).max(160), outcome: evaluationOutcomeSchema })

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === 'GET') {
    const id = studentId.safeParse(req.query.studentId)
    if (!id.success) return res.status(400).json({ error: 'Invalid student.' })
    if (req.query.report === '1') {
      const [report] = await rows(`SELECT s.profile, c.name AS course, e.outcome,
        a.application_details || jsonb_build_object('fullName',a.full_name,'email',a.email,
          'programme',a.programme,'admissionBatch',a.admission_batch) AS application,
        coalesce((SELECT jsonb_agg(r.details ORDER BY r.position)
          FROM evaluation_subjects r LEFT JOIN program_subjects p ON p.id::text=r.details->>'programSubjectId'
          WHERE r.student_id=s.id AND (e.outcome IS NULL OR
            (coalesce(r.details->>'syllabusId',p.syllabus_id::text)=e.outcome->>'syllabusId'
             AND coalesce(r.details->>'scheme',p.scheme)=e.outcome->>'scheme'))), '[]'::jsonb) AS subjects
        FROM students s JOIN courses c ON c.id=s.course_id JOIN evaluations e ON e.student_id=s.id
        LEFT JOIN pre_admissions a ON a.id::text=s.application_id AND a.admitted_at IS NOT NULL
        WHERE s.id=$1 AND lower(btrim(e.status)) IN ('complete','completed')`, [id.data])
      return report ? res.json(report) : res.status(404).json({ error: 'Completed evaluation not found.' })
    }
    const [student] = await rows(`SELECT coalesce(nullif(s.profile#>>'{personalDetails,name}',''),
      s.enrollment_id, s.application_id, 'Student') AS name, s.enrollment_id AS "enrollmentId",
      s.application_id AS "applicationId", c.name AS course, b.name AS branch,
      coalesce(lower(btrim(e.status)) IN ('complete','completed'), false) AS completed, e.outcome
      FROM students s JOIN courses c ON c.id=s.course_id JOIN branches b ON b.id=s.branch_id
      LEFT JOIN evaluations e ON e.student_id=s.id
      WHERE s.id=$1`, [id.data])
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
  if (req.method === 'POST') {
    const parsed = completion.safeParse(req.body)
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message })
    const { studentId: id, syllabusId, scheme, outcome } = parsed.data
    const error = await transaction(async client => {
      const [student] = await rows<{ course_id: string; branch_id: string }>(
        'SELECT course_id,branch_id FROM students WHERE id=$1 FOR UPDATE', [id], client)
      if (!student) return 'Student not found.'
      const subjects = await rows<{ assessment: unknown }>(`SELECT saved.details->'assessment' AS assessment
        FROM program_subjects p LEFT JOIN LATERAL (
          SELECT details FROM evaluation_subjects WHERE student_id=$1 AND details->>'programSubjectId'=p.id::text
          ORDER BY position DESC LIMIT 1
        ) saved ON true
        WHERE p.course_id=$2 AND p.branch_id=$3 AND p.syllabus_id=$4 AND p.scheme=$5 FOR SHARE OF p`,
        [id, student.course_id, student.branch_id, syllabusId, scheme], client)
      if (!subjects.length || subjects.some(subject => !assessmentSchema.safeParse(subject.assessment).success)) {
        return 'Save every subject in the selected subject map before finishing.'
      }
      const updated = await rows(`UPDATE evaluations SET status='Completed',outcome=$2
        WHERE student_id=$1 AND lower(btrim(status)) NOT IN ('complete','completed') RETURNING student_id`,
        [id, { ...outcome, syllabusId, scheme }], client)
      if (!updated.length) return 'This evaluation is already completed.'
      await client.query(`UPDATE evaluation_subjects r SET details=r.details || jsonb_build_object('syllabusId',p.syllabus_id,'scheme',p.scheme)
        FROM program_subjects p WHERE r.student_id=$1 AND r.details->>'programSubjectId'=p.id::text
        AND p.course_id=$2 AND p.branch_id=$3 AND p.syllabus_id=$4 AND p.scheme=$5`,
        [id, student.course_id, student.branch_id, syllabusId, scheme])
      return null
    })
    return error ? res.status(409).json({ error }) : res.json({ success: true })
  }
  if (req.method !== 'PUT') return res.status(405).json({ error: 'Method not allowed.' })
  const parsed = submission.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message })
  const { studentId: id, subjectId, assessment } = parsed.data
  const outcome = await transaction(async client => {
    const [student] = await rows<{ course_id: string; branch_id: string }>(
      'SELECT course_id,branch_id FROM students WHERE id=$1 FOR UPDATE', [id], client)
    if (!student) return 'Student not found.'
    const [subject] = await rows<{ code: string; title: string; semester: number; credit: string; syllabus_id: string; scheme: string }>(
      'SELECT code,title,semester,credit,syllabus_id,scheme FROM program_subjects WHERE id=$1 AND course_id=$2 AND branch_id=$3 FOR SHARE',
      [subjectId, student.course_id, student.branch_id], client)
    if (!subject) return 'This subject is not mapped to the student’s current branch.'
    const started = await rows(`INSERT INTO evaluations(student_id,status) VALUES ($1,'In Progress')
      ON CONFLICT (student_id) DO UPDATE SET status='In Progress'
      WHERE lower(btrim(evaluations.status)) NOT IN ('complete','completed') RETURNING student_id`, [id], client)
    if (!started.length) return 'This evaluation is already completed.'
    const details = {
      programSubjectId: subjectId, btuSubjectCode: subject.code, btuSubjectTitle: subject.title,
      semester: subject.semester, credits: Number(subject.credit), syllabusId: subject.syllabus_id, scheme: subject.scheme, assessment,
    }
    const updated = await rows(`UPDATE evaluation_subjects SET details=details || $3::jsonb
      WHERE student_id=$1 AND details->>'programSubjectId'=$2 RETURNING position`, [id, subjectId, details], client)
    if (!updated.length) await rows(`INSERT INTO evaluation_subjects(student_id,position,details)
      SELECT $1,coalesce(max(position),0)+1,$2 FROM evaluation_subjects WHERE student_id=$1`, [id, details], client)
    return null
  })
  return outcome ? res.status(409).json({ error: outcome }) : res.json({ assessment })
}
