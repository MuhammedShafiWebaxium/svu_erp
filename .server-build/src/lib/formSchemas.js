import { parsePhoneNumberFromString } from 'libphonenumber-js';
import { z } from 'zod';
const field = (label, max) => z.string({ error: `Enter ${label}.` }).trim().min(1, `Enter ${label}.`).max(max, `Use at most ${max} characters for ${label}.`);
export const phoneNumber = z.string().trim().max(40).transform((value, ctx) => {
    const phone = parsePhoneNumberFromString(value, { defaultCountry: 'IN', extract: false });
    if (!phone?.isValid() || phone.ext) {
        ctx.addIssue({ code: 'custom', message: 'Enter a valid phone number, including the country code if outside India.' });
        return z.NEVER;
    }
    return phone.number;
});
const birthDate = z.string().trim().transform((value, ctx) => {
    const match = /^(\d{2})([/-]?)(\d{2})\2(\d{4})$/.exec(value);
    const iso = match ? `${match[4]}-${match[3]}-${match[1]}` : '';
    if (!z.iso.date().safeParse(iso).success || iso > new Date().toISOString().slice(0, 10)) {
        ctx.addIssue({ code: 'custom', message: 'Enter a valid date of birth in DD/MM/YYYY format.' });
        return z.NEVER;
    }
    return match[1] + match[3] + match[4];
});
export const internationalPhoneNumber = z.string().trim()
    .refine(value => value.startsWith('+'), 'Choose a country code or enter a phone number starting with +.')
    .pipe(phoneNumber);
export const studentLoginSchema = z.object({ phone: internationalPhoneNumber, dob: birthDate });
export const adminLoginSchema = z.object({
    email: z.string().trim().max(254).pipe(z.email('Enter a valid email address.')),
    password: z.string().min(1, 'Enter your password.').max(1024),
});
export const ticketCategories = ['general', 'academic', 'exams', 'documents', 'fee', 'technical', 'administration', 'facility', 'other', 'assignment', 'project', 'internship'];
export const ticketPriorities = ['low', 'normal', 'high', 'urgent'];
export const ticketMessageSchema = field('a message', 5000);
export const ticketSchema = z.object({
    subject: field('a subject', 200), body: ticketMessageSchema,
    category: z.enum(ticketCategories).default('general'),
    priority: z.enum(ticketPriorities).default('normal'),
});
export const ticketStatusSchema = z.enum(['open', 'in_progress', 'resolution_pending', 'resolved', 'closed']);
export const assignmentSchema = z.object({
    title: field('an assignment title', 200), course: field('a course code', 100),
    deadline: z.iso.date('Choose a valid deadline.'), priority: z.enum(['Urgent', 'High', 'Medium', 'Low']).default('Medium'),
});
export const announcementSchema = z.object({
    title: field('a title', 200), message: ticketMessageSchema,
    targetType: z.enum(['all', 'branch', 'student']),
    targetBranch: z.string().trim().max(200).optional(),
    targetStudentId: z.string().trim().max(200).optional(),
    priority: z.enum(['normal', 'high', 'urgent']).default('normal'),
    durationHours: z.number().int().min(1).max(8760),
}).superRefine((data, ctx) => {
    if (data.targetType === 'branch' && !data.targetBranch)
        ctx.addIssue({ code: 'custom', path: ['targetBranch'], message: 'Enter a branch name.' });
    if (data.targetType === 'student' && !data.targetStudentId)
        ctx.addIssue({ code: 'custom', path: ['targetStudentId'], message: 'Enter a student enrollment ID.' });
});
export const importFileSchema = z.file().max(5 * 1024 * 1024, 'The import file must be no larger than 5 MB.')
    .refine(file => file.size > 0, 'The import file is empty.')
    .refine(file => file.name.toLowerCase().endsWith('.json') || file.type === 'application/json', 'Choose a JSON file exported from SVU ERP.');
export function formError(error) {
    return error.issues[0]?.message ?? 'Check the values and try again.';
}
