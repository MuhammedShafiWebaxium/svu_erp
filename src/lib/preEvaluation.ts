import { z } from 'zod'

export const assessmentStatuses = ['Equivalent', 'Partially Equivalent', 'Prerequisite Deficiency', 'Appear Exam', 'Improvement'] as const
export const examStatuses = ['AESVUT', 'ALV', 'APDESVU', 'MIPRSV', 'IRSV', 'MAJPRSI', 'MAJPRSVII'] as const
export const transferStatuses = ['Recommended for Credit Transfer', 'Conditional Credit Transfer'] as const
export const subjectCategories = ['Basic science', 'Engineering foundation', 'Basic core', 'Intermediate core'] as const
export const deficiencySessions = ['Nov 2026 – Dec 2026', 'May 2027 – June 2027', 'Nov 2027 – Dec 2027', 'May 2028 – June 2028'] as const
export const academicPeriods = ['July 2026 – Nov 2026', 'Jan 2027 – May 2027', 'July 2027 – Nov 2027', 'Jan 2028 – May 2028'] as const
export const examSessions = ['Dec 2026 – Jan 2027', 'June 2027 – July 2027', 'Dec 2027 – Jan 2028', 'June 2028 – July 2028'] as const

export const completionPeriods = ['Dec 2028', 'June 2028', 'June 2029'] as const
export const prerequisiteOptions = ['Satisfied', 'Deficient'] as const
export const eligibilityOptions = ['Satisfied', 'Conditional Eligibility (Deficiency Course Credits Completion)', 'Rejected'] as const
export const evaluationOutcomeSchema = z.object({
  completionPeriod: z.enum(completionPeriods, { error: 'Select a programme academic completion period.' }),
  prerequisiteCompliance: z.enum(prerequisiteOptions, { error: 'Select prerequisite compliance.' }),
  semesterEntryEligibility: z.enum(eligibilityOptions, { error: 'Select semester entry eligibility.' }),
})
export type EvaluationOutcome = z.infer<typeof evaluationOutcomeSchema>

const transfer = {
  previousUniversityCredit: z.string().regex(/^\d{1,4}(?:\.\d{1,2})?$/, 'Enter previous university credit with up to two decimal places.'),
  grade: z.string().trim().min(1, 'Enter a grade.').max(40),
  transferCreditStatus: z.enum(transferStatuses, { error: 'Select a transfer credit status.' }),
}
const exam = {
  examStatus: z.enum(examStatuses, { error: 'Select an exam status.' }),
  academicPeriodSr: z.enum(academicPeriods, { error: 'Select an academic period (SR).' }),
  examSessionSr: z.enum(examSessions, { error: 'Select an exam session (SR).' }),
  academicPeriodUr: z.enum(academicPeriods, { error: 'Select an academic period (UR).' }),
  examSessionUr: z.enum(examSessions, { error: 'Select an exam session (UR).' }),
}
export const assessmentSchema = z.discriminatedUnion('assessmentStatus', [
  z.object({ assessmentStatus: z.literal('Equivalent'), ...transfer }),
  z.object({ assessmentStatus: z.literal('Partially Equivalent'), ...transfer }),
  z.object({ assessmentStatus: z.literal('Prerequisite Deficiency'),
    examStatus: exam.examStatus,
    examSession: z.enum(deficiencySessions, { error: 'Select an exam session.' }),
    subjectCategory: z.enum(subjectCategories, { error: 'Select a subject category.' }),
  }),
  z.object({ assessmentStatus: z.literal('Appear Exam'), ...exam }),
  z.object({ assessmentStatus: z.literal('Improvement'), ...exam }),
], { error: 'Select an assessment status.' })

export type Assessment = z.infer<typeof assessmentSchema>
export type EvaluationSubject = {
  id: string; semester: number; code: string; title: string; credit: string
  syllabusId: string; syllabus: string; scheme: string; assessment: Assessment | null
}
