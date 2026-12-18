import { rows } from '../../lib/db.js';
import { programSchema } from '../../lib/program.js';
import { getActor } from '../auth.js';
import { z } from 'zod';
const tables = { courses: 'courses', branches: 'branches', syllabus: 'program_syllabuses', subjects: 'program_subjects' };
const target = z.object({ id: z.uuid(), section: z.enum(['courses', 'branches', 'syllabus', 'subjects']) });
export default async function handler(req, res) {
    if (req.method === 'GET') {
        const [courses, branches, syllabus, subjects] = await Promise.all([
            rows(`SELECT id,name,code,(created_at AT TIME ZONE 'Asia/Kolkata')::date::text AS "dateAdded" FROM courses ORDER BY name,id`),
            rows(`SELECT id,name,code,course_id AS "courseId",
        (created_at AT TIME ZONE 'Asia/Kolkata')::date::text AS "dateAdded" FROM branches ORDER BY name,id`),
            rows(`SELECT id,name,course_id AS "courseId",start_period::text AS "startPeriod",
        end_period::text AS "endPeriod",file_id AS "fileId" FROM program_syllabuses ORDER BY name,id`),
            rows(`SELECT id,scheme,course_id AS "courseId",branch_id AS "branchId",syllabus_id AS "syllabusId",
        semester,title,code,category,credit,(created_at AT TIME ZONE 'Asia/Kolkata')::date::text AS "dateAdded"
        FROM program_subjects ORDER BY semester,title,id`),
        ]);
        return res.json({ success: true, catalog: { courses, branches, syllabus, subjects } });
    }
    if (req.method === 'DELETE') {
        const parsed = target.safeParse(req.body);
        if (!parsed.success)
            return res.status(400).json({ success: false, error: 'Invalid record.' });
        try {
            const deleted = await rows(`DELETE FROM ${tables[parsed.data.section]} WHERE id=$1 RETURNING id`, [parsed.data.id]);
            return deleted.length ? res.json({ success: true }) : res.status(404).json({ success: false, error: 'Record not found.' });
        }
        catch (error) {
            if (error.code === '23503') {
                return res.status(409).json({ success: false, error: 'This record is still in use. Update or remove its linked records first.' });
            }
            throw error;
        }
    }
    const editing = req.method === 'PATCH';
    if (!editing && req.method !== 'POST')
        return res.status(405).json({ success: false, error: 'Method Not Allowed' });
    const id = z.uuid().safeParse(req.body?.id);
    if (editing && !id.success)
        return res.status(400).json({ success: false, error: 'Invalid record.' });
    const parsed = programSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ success: false, error: parsed.error.issues[0]?.message ?? 'Check the form values.' });
    }
    const data = parsed.data;
    try {
        if (editing) {
            let updated;
            switch (data.section) {
                case 'courses':
                    updated = await rows('UPDATE courses SET name=$2,code=$3 WHERE id=$1 RETURNING id', [id.data, data.name, data.code]);
                    break;
                case 'branches':
                    updated = await rows('UPDATE branches SET name=$2,code=$3,course_id=$4 WHERE id=$1 RETURNING id', [id.data, data.name, data.code, data.courseId]);
                    break;
                case 'syllabus': {
                    const actor = await getActor(req);
                    updated = await rows(`UPDATE program_syllabuses AS syllabus
            SET name=$2,course_id=$3,start_period=$4,end_period=$5,file_id=$6 WHERE id=$1
            AND (file_id=$6 OR EXISTS (SELECT 1 FROM stored_files WHERE id=$6 AND owner_role='admin' AND owner_id=$7))
            RETURNING id`, [id.data, data.name, data.courseId, data.startPeriod, data.endPeriod, data.fileId, actor?.id]);
                    break;
                }
                case 'subjects':
                    updated = await rows(`UPDATE program_subjects SET scheme=$2,course_id=$3,branch_id=$4,syllabus_id=$5,
            semester=$6,title=$7,code=$8,category=$9,credit=$10 WHERE id=$1 RETURNING id`, [id.data, data.scheme, data.courseId, data.branchId, data.syllabusId, data.semester, data.title, data.code, data.category, data.credit]);
                    break;
            }
            return updated.length ? res.json({ success: true }) : res.status(404).json({ success: false, error: 'Record or file not found.' });
        }
        switch (data.section) {
            case 'courses':
                await rows(`INSERT INTO courses(name,code) VALUES ($1,$2)
          ON CONFLICT(name) DO UPDATE SET code=excluded.code WHERE courses.code IS NULL
          RETURNING id`, [data.name, data.code]).then(inserted => {
                    if (!inserted.length)
                        throw Object.assign(new Error('Course exists'), { code: '23505' });
                });
                break;
            case 'branches':
                await rows(`INSERT INTO branches(course_id,name,code) VALUES ($1,$2,$3)
          ON CONFLICT(course_id,name) DO UPDATE SET code=excluded.code WHERE branches.code IS NULL
          RETURNING id`, [data.courseId, data.name, data.code]).then(inserted => {
                    if (!inserted.length)
                        throw Object.assign(new Error('Branch exists'), { code: '23505' });
                });
                break;
            case 'syllabus': {
                const actor = await getActor(req);
                const inserted = await rows(`INSERT INTO program_syllabuses(course_id,name,start_period,end_period,file_id)
          SELECT $1,$2,$3,$4,id FROM stored_files WHERE id=$5 AND owner_role='admin' AND owner_id=$6 RETURNING id`, [data.courseId, data.name, data.startPeriod, data.endPeriod, data.fileId, actor?.id]);
                if (!inserted.length)
                    return res.status(400).json({ success: false, error: 'Upload a syllabus file from this account.' });
                break;
            }
            case 'subjects':
                await rows(`INSERT INTO program_subjects(scheme,course_id,branch_id,syllabus_id,semester,title,code,category,credit)
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`, [data.scheme, data.courseId, data.branchId, data.syllabusId, data.semester, data.title, data.code, data.category, data.credit]);
                break;
        }
        return res.status(201).json({ success: true });
    }
    catch (error) {
        const code = error.code;
        if (code === '23505')
            return res.status(409).json({ success: false, error: 'A record with this name or code already exists.' });
        if (code === '23503')
            return res.status(400).json({ success: false, error: 'Select a valid course, branch, and syllabus that belong together.' });
        throw error;
    }
}
