import { rows } from '../lib/db.js'

type Item = Record<string, unknown>
const projection = `details || jsonb_build_object('_id', id, 'createdAt', created_at, 'updatedAt', updated_at) AS item`

export async function listItems(kind: string) {
  return (await rows<{item: Item}>(`SELECT ${projection} FROM campus_items WHERE kind = $1 ORDER BY created_at DESC`, [kind])).map(row => row.item)
}

export async function createItem(kind: string, details: Item) {
  const [row] = await rows<{item: Item}>(`INSERT INTO campus_items(kind, details) VALUES ($1, $2) RETURNING ${projection}`, [kind, details])
  return row.item
}

export async function updateItem(kind: string, id: string, details: Item) {
  const [row] = await rows<{item: Item}>(`UPDATE campus_items SET details = details || $3::jsonb, updated_at = now() WHERE kind = $1 AND id::text = $2 RETURNING ${projection}`, [kind, id, details])
  return row?.item ?? null
}

export async function deleteItem(kind: string, id: string) {
  await rows('DELETE FROM campus_items WHERE kind = $1 AND id::text = $2', [kind, id])
}
