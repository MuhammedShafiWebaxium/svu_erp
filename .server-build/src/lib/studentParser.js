import { z } from 'zod';
const optionalId = z.union([z.string().trim().min(1), z.number().finite()]).transform(String).nullish();
const details = z.looseObject({});
const importRecord = z.looseObject({
    _id: optionalId, enrollmentID: optionalId, applicationID: optionalId,
    personalDetails: details.nullish(),
    academicDetails: z.looseObject({ nameOfPrograme: z.string().nullish(), branch: z.string().nullish() }).nullish(),
    course: z.union([z.string(), details]).nullish(),
    branch: z.union([z.string(), details]).nullish(),
    prevUniSubjects: details.nullish(),
    evaluation: z.looseObject({
        approvalStage: z.coerce.number().int().nonnegative().nullish(),
        evaluationStatus: z.string().nullish(), subjects: z.array(details).nullish(),
    }).nullish(),
}).refine(record => record.personalDetails || record._id || record.enrollmentID || record.applicationID, 'Include student details or an ID.');
/**
 * Validates and parses raw JSON input string or parsed object into typed StudentRecord[]
 */
export function parseAndValidateStudentJson(rawContent) {
    try {
        let data = rawContent;
        if (typeof rawContent === 'string') {
            data = JSON.parse(rawContent);
        }
        if (!data) {
            return { isValid: false, records: [], error: 'Empty JSON content' };
        }
        const rawRecords = Array.isArray(data) ? data : [data];
        const validRecords = [];
        for (let i = 0; i < rawRecords.length; i++) {
            const result = importRecord.safeParse(rawRecords[i]);
            if (!result.success) {
                const issue = result.error.issues[0];
                const field = issue.path.join('.');
                return { isValid: false, records: [], error: 'Record ' + (i + 1) + (field ? ' (' + field + ')' : '') + ': ' + issue.message };
            }
            const rec = result.data;
            if (!rec._id) {
                rec._id = rec.enrollmentID || rec.applicationID || ('STU_' + crypto.randomUUID());
            }
            rec.importedAt = new Date().toISOString();
            validRecords.push(rec);
        }
        if (validRecords.length === 0) {
            return {
                isValid: false,
                records: [],
                error: 'No valid student records found in JSON file. Expected a SVU student export structure.',
            };
        }
        return {
            isValid: true,
            records: validRecords,
        };
    }
    catch (err) {
        return {
            isValid: false,
            records: [],
            error: `JSON Syntax Error: ${err.message}`,
        };
    }
}
