import { createItem, deleteItem, listItems, updateItem } from '../campusItems.js';
export default async function handler(req, res) {
    if (req.method === 'OPTIONS')
        return res.status(200).end();
    if (req.method === 'GET') {
        const classes = await listItems('classes');
        return res.status(200).json({ success: true, classes });
    }
    if (req.method === 'POST') {
        const { title, code, instructor, time, room, status, students } = req.body || {};
        if (!title || !code || !instructor) {
            return res.status(400).json({ success: false, error: 'title, code, instructor required' });
        }
        const classItem = await createItem('classes', {
            title,
            code,
            instructor,
            time: time || 'TBD',
            room: room || 'TBD',
            status: status || 'Upcoming',
            students: students ?? 0,
        });
        return res.status(200).json({ success: true, class: classItem });
    }
    if (req.method === 'PUT') {
        const { id, ...updates } = req.body || {};
        if (!id)
            return res.status(400).json({ success: false, error: 'id required' });
        const classItem = await updateItem('classes', id, updates);
        return res.status(200).json({ success: true, class: classItem });
    }
    if (req.method === 'DELETE') {
        const { id } = req.body || {};
        if (!id)
            return res.status(400).json({ success: false, error: 'id required' });
        await deleteItem('classes', id);
        return res.status(200).json({ success: true });
    }
    return res.status(405).json({ success: false, error: 'Method Not Allowed' });
}
