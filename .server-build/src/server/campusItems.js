import { rows } from '../lib/db.js';
const projection = `details || jsonb_build_object('_id', id, 'createdAt', created_at, 'updatedAt', updated_at) AS item`;
export async function listItems(kind) {
    return (await rows(`SELECT ${projection} FROM campus_items WHERE kind = $1 ORDER BY created_at DESC`, [kind])).map(row => row.item);
}
export async function createItem(kind, details) {
    const [row] = await rows(`INSERT INTO campus_items(kind, details) VALUES ($1, $2) RETURNING ${projection}`, [kind, details]);
    return row.item;
}
export async function updateItem(kind, id, details) {
    const [row] = await rows(`UPDATE campus_items SET details = details || $3::jsonb, updated_at = now() WHERE kind = $1 AND id::text = $2 RETURNING ${projection}`, [kind, id, details]);
    return row?.item ?? null;
}
export async function deleteItem(kind, id) {
    await rows('DELETE FROM campus_items WHERE kind = $1 AND id::text = $2', [kind, id]);
}
