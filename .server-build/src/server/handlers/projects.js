import { createItem, deleteItem, listItems, updateItem } from '../campusItems.js';
export default async function handler(req, res) {
    if (req.method === 'OPTIONS')
        return res.status(200).end();
    if (req.method === 'GET') {
        const projects = await listItems('projects');
        return res.status(200).json({ success: true, projects });
    }
    if (req.method === 'POST') {
        const { title, lead, tech, progress, status, category } = req.body || {};
        if (!title || !lead) {
            return res.status(400).json({ success: false, error: 'title and lead required' });
        }
        const project = await createItem('projects', {
            title,
            lead,
            tech: Array.isArray(tech) ? tech : [],
            progress: progress ?? 0,
            status: status || 'Development',
            category: category || 'General',
        });
        return res.status(200).json({ success: true, project });
    }
    if (req.method === 'PUT') {
        const { id, ...updates } = req.body || {};
        if (!id)
            return res.status(400).json({ success: false, error: 'id required' });
        const project = await updateItem('projects', id, updates);
        return res.status(200).json({ success: true, project });
    }
    if (req.method === 'DELETE') {
        const { id } = req.body || {};
        if (!id)
            return res.status(400).json({ success: false, error: 'id required' });
        await deleteItem('projects', id);
        return res.status(200).json({ success: true });
    }
    return res.status(405).json({ success: false, error: 'Method Not Allowed' });
}
