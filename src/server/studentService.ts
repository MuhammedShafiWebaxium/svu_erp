import { phoneNumber } from '../lib/formSchemas.js'
import { parsePhoneNumberFromString } from 'libphonenumber-js'
import { rows, transaction } from '../lib/db.js'
import { parseAndValidateStudentJson } from '../lib/studentParser.js'

const studentView = `SELECT s.id, s.profile || jsonb_build_object(
  '_id', s.id, 'university', 'SVU',
  'enrollmentID', coalesce(s.enrollment_id,s.profile->>'enrollmentID'),
  'course', jsonb_build_object('_id', c.id, 'name', c.name),
  'branch', jsonb_build_object('_id', b.id, 'name', b.name),
  'evaluation', CASE WHEN e.student_id IS NOT NULL THEN jsonb_build_object(
    'approvalStage', e.stage, 'evaluationStatus', e.status, 'hasOutcome', e.outcome IS NOT NULL, 'subjects', COALESCE(
      (SELECT jsonb_agg(details ORDER BY position) FROM evaluation_subjects WHERE student_id = s.id), '[]'::jsonb)) END,
  'prevUniSubjects', p.details, 'importedAt', s.created_at, 'updatedAt', s.updated_at
) AS student FROM students s JOIN courses c ON c.id = s.course_id JOIN branches b ON b.id = s.branch_id
LEFT JOIN evaluations e ON e.student_id = s.id LEFT JOIN previous_subjects p ON p.student_id = s.id`

function dobDigits(value: unknown) {
  const raw = String(value ?? '').trim()
  const iso = /^(\d{4})-(\d{2})-(\d{2})(?:$|T)/.exec(raw)
  return iso ? iso[3] + iso[2] + iso[1] : raw.replace(/\D/g, '')
}

export async function authenticateStudent(phone: string, dob: string) {
  const normalized = phoneNumber.safeParse(phone)
  const digits = normalized.success ? parsePhoneNumberFromString(normalized.data)?.nationalNumber.slice(-10) : undefined
  const birthday = typeof dob === 'string' ? dobDigits(dob) : ''
  const failure = { success: false as const, error: 'Invalid phone number or date of birth.' }
  if (!digits || birthday.length !== 8) return failure
  const matches = await rows<{id: string; student: Record<string, unknown>}>(`${studentView}
    WHERE EXISTS (SELECT 1 FROM unnest(ARRAY['mobileNumber','whatsAppNumber','alternateContact','fatherContactNumber']) AS field(name)
      WHERE right(regexp_replace(s.profile->'personalDetails'->>field.name, '[^0-9]', '', 'g'), length($1)) = $1)`, [digits])
  const authenticated = matches.filter(({student}) => {
    const personal = student.personalDetails as Record<string, unknown> | undefined
    const contactFields = ['mobileNumber', 'whatsAppNumber', 'alternateContact', 'fatherContactNumber']
    const matchesPhone = contactFields.some(field => {
      const stored = phoneNumber.safeParse(String(personal?.[field] ?? ''))
      return normalized.success && stored.success && stored.data === normalized.data
    })
    return matchesPhone && dobDigits(personal?.dateOfBirth ?? personal?.dob ?? personal?.DOB) === birthday
  })
  if (authenticated.length !== 1) return failure
  return { success: true as const, student: authenticated[0].student, studentId: authenticated[0].id }
}

export async function importStudentsToDatabase(jsonContent: string) {
  const parsed = parseAndValidateStudentJson(jsonContent)
  if (!parsed.isValid || !parsed.records.length) return { success: false, count: 0, error: parsed.error || 'No students found' }
  return transaction(async client => {
    let upsertedCount = 0
    for (const record of parsed.records) {
      const { _id, course, branch, evaluation, prevUniSubjects, ...profile } = record
      const name = (value: unknown) => typeof value === 'object' && value !== null ? (value as {name?: string}).name : undefined
      const [program] = await rows<{id: string}>(`INSERT INTO courses(name) VALUES ($1)
        ON CONFLICT(name) DO UPDATE SET name = excluded.name RETURNING id`,
        [record.academicDetails?.nameOfPrograme || name(course) || 'General Program'], client)
      const [department] = await rows<{id: string}>(`INSERT INTO branches(course_id,name) VALUES ($1,$2)
        ON CONFLICT(course_id,name) DO UPDATE SET name = excluded.name RETURNING id`,
        [program.id, record.academicDetails?.branch || name(branch) || 'General Branch'], client)
      const inserted = await rows(`INSERT INTO students(id,course_id,branch_id,enrollment_id,application_id,profile)
        VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING RETURNING id`,
        [_id, program.id, department.id, record.enrollmentID, record.applicationID, profile], client)
      if (inserted.length) upsertedCount++
      else await rows(`UPDATE students SET course_id=$2, branch_id=$3, enrollment_id=$4, application_id=$5,
        profile=profile || $6::jsonb, updated_at=now() WHERE id=$1`, [_id, program.id, department.id, record.enrollmentID, record.applicationID, profile], client)
      if (prevUniSubjects && typeof prevUniSubjects === 'object') {
        await rows(`INSERT INTO previous_subjects VALUES ($1,$2) ON CONFLICT(student_id) DO UPDATE SET details=excluded.details`, [_id, prevUniSubjects], client)
      }
      if (evaluation && typeof evaluation === 'object') {
        const data = evaluation as {approvalStage?: number; evaluationStatus?: string; subjects?: Record<string, unknown>[]}
        await rows(`INSERT INTO evaluations VALUES ($1,$2,$3) ON CONFLICT(student_id) DO UPDATE SET stage=excluded.stage,status=excluded.status`,
          [_id, data.approvalStage || 0, data.evaluationStatus || 'Pending'], client)
        await rows('DELETE FROM evaluation_subjects WHERE student_id=$1', [_id], client)
        const subjects = (data.subjects ?? []).map(subject => {
          const match = /^([A-Z]{2,6}\d{2,5}[A-Z]?)\s*-\s*(.+)$/.exec(String(subject.equalizedSubject ?? ''))
          return { ...subject, btuSubjectCode: subject.btuSubjectCode || match?.[1] || subject.subjectCode,
            btuSubjectTitle: subject.btuSubjectTitle || match?.[2] || subject.equalizedSubject || subject.subjectTitle }
        })
        await rows(`INSERT INTO evaluation_subjects SELECT $1, position, details
          FROM jsonb_array_elements($2::jsonb) WITH ORDINALITY AS subject(details,position)`, [_id, JSON.stringify(subjects)], client)
      }
    }
    return { success: true, count: parsed.records.length, upsertedCount, modifiedCount: parsed.records.length - upsertedCount, records: parsed.records.slice(0, 10) }
  })
}

export async function fetchStudentsFromDatabase(search = '', limit: number | null = 100, evaluation?: 'pre' | 'completed') {
  const result = await rows<{student: Record<string, unknown>}>(`${studentView}
    WHERE ($1 = '' OR strpos(lower(concat_ws(' ', s.id, s.enrollment_id,s.application_id,
      s.profile#>>'{personalDetails,name}',s.profile#>>'{personalDetails,email}',c.name)),lower($1)) > 0)
    AND ($3::text IS NULL OR (lower(btrim(coalesce(e.status,''))) IN ('completed', 'complete')) = ($3 = 'completed'))
    ORDER BY s.updated_at DESC, s.id LIMIT $2`, [search.trim(), limit, evaluation])
  return { success: true, students: result.map(row => row.student) }
}

export async function updateEvaluationSubjects(entries: Array<{ enrollmentID: string; btuSubjectCode: string; btuSubjectTitle: string; semester: number; credits: number }>) {
  return transaction(async client => {
    let updated = 0
    let notFound = 0
    for (const entry of entries) {
      if (!entry.enrollmentID || !entry.btuSubjectCode || !entry.btuSubjectTitle) continue
      const changed = await rows(`WITH candidate AS (
        SELECT es.student_id, es.position FROM evaluation_subjects es JOIN students s ON s.id=es.student_id
        WHERE $1 IN (s.id,s.enrollment_id,s.application_id) AND coalesce(es.details->>'btuSubjectCode','')=''
          AND ($2='' OR es.details->>'semester'=$2) AND ($3='' OR es.details->>'credits'=$3)
        ORDER BY s.id, es.position LIMIT 1 FOR UPDATE OF es
      ) UPDATE evaluation_subjects es SET details=es.details || $4::jsonb FROM candidate c
      WHERE es.student_id=c.student_id AND es.position=c.position RETURNING es.student_id`,
      [entry.enrollmentID, String(entry.semester || ''), String(entry.credits || ''),
        { btuSubjectCode: entry.btuSubjectCode.trim(), btuSubjectTitle: entry.btuSubjectTitle.trim() }], client)
      if (changed.length) updated++
      else notFound++
    }
    return { success: true, updated, notFound }
  })
}

export async function clearAllStudentsFromDatabase() {
  return transaction(async client => {
    await client.query("DELETE FROM sessions WHERE role='student'")
    const result = await client.query('DELETE FROM students')
    return { success: true, deletedCount: result.rowCount ?? 0 }
  })
}
