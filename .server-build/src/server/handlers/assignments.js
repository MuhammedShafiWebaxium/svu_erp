import { assignmentSchema, formError } from '../../lib/formSchemas.js';
import { createItem, deleteItem, listItems, updateItem } from '../campusItems.js';
export default async function handler(req, res) {
    if (req.method === 'OPTIONS')
        return res.status(200).end();
    if (req.method === 'GET') {
        const assignments = await listItems('assignments');
        return res.status(200).json({ success: true, assignments });
    }
    if (req.method === 'POST') {
        const result = assignmentSchema.safeParse(req.body);
        if (!result.success)
            return res.status(400).json({ success: false, error: formError(result.error) });
        const assignment = await createItem('assignments', { ...result.data, submitted: 0, total: 50, status: 'Active' });
        return res.status(200).json({ success: true, assignment });
    }
    if (req.method === 'PUT') {
        const { id, ...updates } = req.body || {};
        if (!id)
            return res.status(400).json({ success: false, error: 'id required' });
        const assignment = await updateItem('assignments', id, updates);
        return res.status(200).json({ success: true, assignment });
    }
    if (req.method === 'DELETE') {
        const { id } = req.body || {};
        if (!id)
            return res.status(400).json({ success: false, error: 'id required' });
        await deleteItem('assignments', id);
        return res.status(200).json({ success: true });
    }
    return res.status(405).json({ success: false, error: 'Method Not Allowed' });
}
