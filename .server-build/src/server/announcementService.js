import { createItem, deleteItem, listItems } from './campusItems.js';
export async function createAnnouncement(data) {
    const announcement = await createItem('announcements', {
        title: data.title.trim(), message: data.message.trim(), targetType: data.targetType,
        targetBranch: data.targetBranch?.trim() ?? '', targetStudentId: data.targetStudentId?.trim() ?? '',
        priority: data.priority ?? 'normal', expiresAt: new Date(Date.now() + data.durationHours * 3_600_000),
    });
    return { success: true, announcement };
}
export async function getActiveAnnouncementsForStudent(opts) {
    const ids = [opts.studentId, opts.enrollmentID, opts.applicationID].filter(Boolean);
    const priorities = { urgent: 3, high: 2, normal: 1 };
    const announcements = (await listItems('announcements')).filter(item => Date.parse(String(item.expiresAt)) > Date.now() &&
        (item.targetType === 'all' ||
            (item.targetType === 'branch' && item.targetBranch === opts.branch) ||
            (item.targetType === 'student' && ids.includes(String(item.targetStudentId))))).sort((a, b) => priorities[String(b.priority)] - priorities[String(a.priority)]);
    return { success: true, announcements };
}
export async function getAllAnnouncements() {
    return { success: true, announcements: await listItems('announcements') };
}
export async function deleteAnnouncement(id) {
    await deleteItem('announcements', id);
    return { success: true };
}
