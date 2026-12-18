import { formError, ticketSchema, ticketMessageSchema, ticketStatusSchema } from '../../lib/formSchemas.js';
import { getActor } from '../auth.js';
import { createThread, getAllThreads, getStudentThreads, getThread, reopenThread, sendMessage, updateThreadStatus } from '../supportService.js';
export default async function handler(req, res) {
    if (req.method === 'OPTIONS')
        return res.status(200).end();
    const actor = await getActor(req);
    if (!actor)
        return res.status(401).json({ success: false, error: 'Sign in required' });
    const admin = actor.role === 'admin';
    const notFound = () => res.status(404).json({ success: false, error: 'Ticket not found' });
    if (req.method === 'GET') {
        const { action, studentId, threadId, status, category, page } = req.query;
        if (action === 'studentThreads')
            return res.json({ success: true, threads: await getStudentThreads(admin ? String(studentId ?? '') : actor.id) });
        if (action === 'thread') {
            const data = await getThread(String(threadId ?? ''), admin ? undefined : actor.id);
            return data ? res.json({ success: true, ...data }) : notFound();
        }
        if (action === 'allThreads' && admin)
            return res.json({ success: true, ...await getAllThreads({ status: String(status ?? ''), category: String(category ?? ''), page: Number(page) }) });
    }
    if (req.method === 'POST') {
        const body = req.body ?? {};
        if (body.action === 'createThread' && !admin) {
            const result = ticketSchema.safeParse(body);
            if (!result.success)
                return res.status(400).json({ success: false, error: formError(result.error) });
            const thread = await createThread({ studentId: actor.id, studentName: body.studentName || 'Student', ...result.data });
            return res.json({ success: true, thread });
        }
        if (body.action === 'sendMessage') {
            const result = ticketMessageSchema.safeParse(body.body);
            if (!result.success)
                return res.status(400).json({ success: false, error: formError(result.error) });
            const message = await sendMessage({ threadId: body.threadId, senderType: actor.role, senderId: actor.id,
                senderName: body.senderName || actor.role, body: result.data });
            return message ? res.json({ success: true, message }) : notFound();
        }
        if (body.action === 'reopenThread' && !admin) {
            return await reopenThread({ threadId: body.threadId, studentId: actor.id, studentName: body.studentName || 'Student' })
                ? res.json({ success: true }) : notFound();
        }
        if (body.action === 'updateStatus' && admin) {
            const result = ticketStatusSchema.safeParse(body.status);
            if (!result.success)
                return res.status(400).json({ success: false, error: 'Choose a valid ticket status.' });
            return await updateThreadStatus({ threadId: body.threadId, status: result.data, actorName: body.actorName || 'Admin', actorType: 'admin' })
                ? res.json({ success: true }) : notFound();
        }
    }
    return res.status(400).json({ success: false, error: 'Invalid or unauthorized ticket action' });
}
