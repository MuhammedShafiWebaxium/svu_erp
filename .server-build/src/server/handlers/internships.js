import { createItem, deleteItem, listItems, updateItem } from '../campusItems.js';
export default async function handler(req, res) {
    if (req.method === 'OPTIONS')
        return res.status(200).end();
    if (req.method === 'GET') {
        const internships = await listItems('internships');
        return res.status(200).json({ success: true, internships });
    }
    if (req.method === 'POST') {
        const { company, role, location, stipend, applicants, status, logo } = req.body || {};
        if (!company || !role) {
            return res.status(400).json({ success: false, error: 'company and role required' });
        }
        const internship = await createItem('internships', {
            company,
            role,
            location: location || 'Remote',
            stipend: stipend || 'N/A',
            applicants: applicants ?? 0,
            status: status || 'Open',
            logo: logo || '🏢',
        });
        return res.status(200).json({ success: true, internship });
    }
    if (req.method === 'PUT') {
        const { id, ...updates } = req.body || {};
        if (!id)
            return res.status(400).json({ success: false, error: 'id required' });
        const internship = await updateItem('internships', id, updates);
        return res.status(200).json({ success: true, internship });
    }
    if (req.method === 'DELETE') {
        const { id } = req.body || {};
        if (!id)
            return res.status(400).json({ success: false, error: 'id required' });
        await deleteItem('internships', id);
        return res.status(200).json({ success: true });
    }
    return res.status(405).json({ success: false, error: 'Method Not Allowed' });
}
