import { z } from 'zod'
import { internationalPhoneNumber } from './formSchemas.js'

export const faculties = ['Engineering & Industrial Technology', 'Commerce and Management', 'Pure & Applied Sciences', 'Computer Science & IT'] as const
export const programmes = ['B.Tech Mechanical', 'B.Tech Civil', 'B.Tech Electrical and Electronics', 'B.Tech Computer Science and Engineering'] as const
export const programmeLevels = ['Diploma', 'Undergraduate', 'Postgraduate', 'Other'] as const
export const admissionBatches = ['January 2027', 'June 2027', 'January 2028', 'June 2028'] as const
export const educationModes = ['Regular', 'Distance', 'Online'] as const
export const academicSystems = ['Semester', 'Annual', 'Trimester', 'Other'] as const
export const programmeDurations = ['1 Year', '2 Years', '3 Years', '4 Years'] as const
export const academicStandings = ['Programme Completed – With Backlogs', 'Programme Discontinued – With Backlogs', 'In Progress'] as const
export const genders = ['Male', 'Female'] as const
export const yesNo = ['Yes', 'No'] as const

const text = (label: string, max = 160) => z.string({ error: `Enter ${label}.` }).trim()
  .min(1, `Enter ${label}.`).max(max, `Use at most ${max} characters for ${label}.`)
const year = z.string().regex(/^[12]\d{3}$/, 'Enter a four-digit year.')

export const preAdmissionSchema = z.object({
  fullName: text('the full name'),
  fatherName: text("the father's name"),
  motherName: text("the mother's name"),
  dateOfBirth: z.iso.date('Enter a valid date of birth.').refine(
    date => date <= new Date().toISOString().slice(0, 10), 'Date of birth cannot be in the future.'),
  gender: z.union([z.enum(genders), z.literal('')]).optional(),
  nationality: text('the nationality'),
  governmentId: text('the identification number', 100),
  email: text('the email address', 254).pipe(z.email('Enter a valid email address.')),
  mobile: internationalPhoneNumber,
  permanentAddress: text('the permanent address', 1000),
  residentialAddress: text('the current residential address', 1000),
  emergencyContact: internationalPhoneNumber,
  faculty: z.enum(faculties, 'Select a faculty or school.'),
  programme: z.enum(programmes, 'Select a programme.'),
  programmeLevel: z.enum(programmeLevels, 'Select a programme level.'),
  institutionName: text('the previous institution or university', 250),
  institutionCountry: text('the country'),
  institutionState: text('the state or province'),
  educationMode: z.enum(educationModes, 'Select a mode of education.'),
  academicSystem: z.enum(academicSystems, 'Select an academic system.'),
  creditSystem: z.enum(yesNo, 'Select whether a credit system was followed.'),
  gradingSystem: z.enum(yesNo, 'Select whether a grading system was followed.'),
  previousProgramme: z.enum(programmes, 'Select the previous programme.'),
  programmeDuration: z.enum(programmeDurations, 'Select the programme duration.'),
  academicStartYear: year,
  academicEndYear: year,
  lastExamination: z.string().regex(/^[12]\d{3}-(0[1-9]|1[0-2])$/, 'Enter the month and year of the last examination.'),
  academicStanding: z.enum(academicStandings, 'Select the academic standing.'),
}).refine(data => data.academicStartYear <= data.academicEndYear, {
  path: ['academicEndYear'], message: 'The end year cannot be before the start year.',
})

export type PreAdmission = z.output<typeof preAdmissionSchema>
export type PreAdmissionField = keyof z.input<typeof preAdmissionSchema>
export const admitApplicationSchema = z.object({
  id: z.uuid(),
  admissionBatch: z.enum(admissionBatches, 'Select an admission batch.'),
})

export type PreAdmissionListItem = Pick<PreAdmission, 'fullName' | 'email' | 'programme'> & {
  admissionBatch: string | null
  admittedAt: string | null
  id: string
  createdAt: string
}
export type PreAdmissionDetails = PreAdmission & Pick<PreAdmissionListItem, 'id' | 'createdAt' | 'admissionBatch'>
