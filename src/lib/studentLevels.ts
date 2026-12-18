import { z } from 'zod'

export const checkpoints = [
  { key: 'evaluationVerified', label: 'Evaluation', question: 'Has this student’s evaluation been completed?' },
  { key: 'cmrVerified', label: 'CMR verification', question: 'Has this student’s CMR been cross-checked?' },
  { key: 'cmrSent', label: 'CMR sent', question: 'Has the CMR been sent to the student?' },
  { key: 'assignmentSent', label: 'Assignment sent', question: 'Has the assignment been sent to the student?' },
  { key: 'studyMaterialSent', label: 'Study material sent', question: 'Has the study material been sent to the student?' },
  { key: 'checklistCompleted', label: 'Checklist', question: 'Has the checklist been completed?' },
  { key: 'accountsVerified', label: 'Accounts', question: 'Has the student completed the entire course fee?' },
] as const

export type Checkpoint = typeof checkpoints[number]['key']
export type StudentLevels = Partial<Record<Checkpoint, boolean>>
export const studentLevelUpdate = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('checkpoint'), key: z.enum(checkpoints.map(item => item.key)), completed: z.boolean() }),
  z.object({ kind: z.literal('enrollment'), enrollment: z.string().trim().min(1, 'Enter the enrollment number.').max(100) }),
])

export function evaluationCompleted(status?: string) {
  return ['complete', 'completed'].includes(status?.trim().toLowerCase() ?? '')
}

export function currentStudentLevel(levels: StudentLevels, enrollmentConfirmed?: boolean) {
  const pending = checkpoints.findIndex(item => !levels[item.key])
  if (pending !== -1) return `${pending + 1}. ${checkpoints[pending].label}`
  return enrollmentConfirmed ? 'All levels complete' : '8. Enrollment'
}
