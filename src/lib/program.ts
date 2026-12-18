import { z } from 'zod'

export const programSections = ['courses', 'branches', 'syllabus', 'subjects'] as const
export type ProgramSection = typeof programSections[number]
export const programLabels = { courses: 'Courses', branches: 'Branches', syllabus: 'Syllabus', subjects: 'Subjects' }
export const programSingular = { courses: 'Course', branches: 'Branch', syllabus: 'Syllabus', subjects: 'Subject' }

const text = (label: string, max = 160) => z.string({ error: 'Enter ' + label }).trim().min(1, 'Enter ' + label).max(max)
const id = (label: string) => z.uuid('Select ' + label)
const code = text('a code', 40).transform(value => value.toUpperCase())

export const programSchema = z.discriminatedUnion('section', [
  z.object({ section: z.literal('courses'), name: text('a course name'), code }),
  z.object({ section: z.literal('branches'), name: text('a branch name'), courseId: id('a course'), code }),
  z.object({ section: z.literal('syllabus'), name: text('a syllabus name'), courseId: id('a course'),
    startPeriod: z.iso.date('Enter a valid start period'), endPeriod: z.iso.date('Enter a valid end period'),
    fileId: id('a syllabus file'),
  }).refine(data => data.startPeriod <= data.endPeriod, { path: ['endPeriod'], message: 'End period must be on or after the start period.' }),
  z.object({ section: z.literal('subjects'), scheme: text('a scheme'), courseId: id('a course'), branchId: id('a branch'),
    syllabusId: id('a syllabus'), semester: z.coerce.number().int().min(1, 'Enter a semester of at least 1').max(100),
    title: text('a subject title'), code, category: text('a subject category'),
    credit: z.string().trim().regex(/^\d{1,4}(?:\.\d{1,2})?$/, 'Enter credits with up to two decimal places').transform(Number),
  }),
])

export type CourseRow = { id: string; name: string; code: string | null; dateAdded: string | null }
export type BranchRow = CourseRow & { courseId: string }
export type SyllabusRow = { id: string; name: string; courseId: string; startPeriod: string; endPeriod: string; fileId: string }
export type SubjectRow = { id: string; scheme: string; courseId: string; branchId: string; syllabusId: string;
  semester: number; title: string; code: string; category: string; credit: string; dateAdded: string | null }
export type ProgramCatalog = { courses: CourseRow[]; branches: BranchRow[]; syllabus: SyllabusRow[]; subjects: SubjectRow[] }
