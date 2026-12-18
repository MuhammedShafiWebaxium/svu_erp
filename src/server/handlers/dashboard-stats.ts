import type { VercelRequest, VercelResponse } from '@vercel/node'
import { rows } from '../../lib/db.js'

const colors = ['#ed143d', '#f43f5e', '#fb7185', '#fda4af', '#fecdd3', '#ffe4e6']

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') return res.status(405).json({ success: false, error: 'Method Not Allowed' })
  const [[students], departments, monthlyData, [ticketSummary]] = await Promise.all([
    rows<{totalStudents: number; pendingVerifications: number; feeIncomplete: number}>(`SELECT count(*)::int AS "totalStudents",
      (count(*) FILTER (WHERE profile->'verificationPending'='true'::jsonb))::int AS "pendingVerifications",
      (count(*) FILTER (WHERE profile->'isFeeCompleted' IS DISTINCT FROM 'true'::jsonb))::int AS "feeIncomplete" FROM students`),
    rows<{name: string; count: number}>(`SELECT c.name,count(*)::int FROM students s JOIN courses c ON s.course_id=c.id
      GROUP BY c.name ORDER BY count(*) DESC,c.name LIMIT 6`),
    rows(`WITH months AS (
      SELECT generate_series(date_trunc('month',now())-interval '5 months',date_trunc('month',now()),interval '1 month') AS month
    ), activity AS (
      SELECT date_trunc('month',created_at) AS month,'enrollments' AS kind FROM students
      UNION ALL SELECT date_trunc('month',created_at),'assignments' FROM campus_items WHERE kind='assignments'
      UNION ALL SELECT date_trunc('month',created_at),'tickets' FROM support_threads
    ) SELECT to_char(m.month,'Mon') AS month,extract(year FROM m.month)::int AS year,
      (count(*) FILTER (WHERE a.kind='enrollments'))::int AS enrollments,
      (count(*) FILTER (WHERE a.kind='assignments'))::int AS assignments,
      (count(*) FILTER (WHERE a.kind='tickets'))::int AS tickets
      FROM months m LEFT JOIN activity a ON a.month=m.month GROUP BY m.month ORDER BY m.month`),
    rows(`SELECT (count(*) FILTER (WHERE status='open'))::int AS open,
      (count(*) FILTER (WHERE status='in_progress'))::int AS "inProgress",
      (count(*) FILTER (WHERE status='resolved'))::int AS resolved,
      (count(*) FILTER (WHERE priority='urgent' AND status NOT IN ('resolved','closed')))::int AS urgent FROM support_threads`),
  ])
  return res.json({ success: true, ...students, monthlyData, ticketSummary,
    departmentDistribution: departments.map((department,index) => ({
      name: department.name, value: Math.round(department.count / students.totalStudents * 100), color: colors[index],
    })),
  })
}
