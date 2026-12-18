import pg from 'pg'
import type { PoolClient, QueryResultRow } from 'pg'

let pool: pg.Pool | undefined

export function database() {
  if (!pool) {
    if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not configured')
    pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 8, connectionTimeoutMillis: 10000 })
    pool.on('error', error => console.error('Idle PostgreSQL connection failed', error))
  }
  return pool
}

export async function rows<T extends QueryResultRow>(sql: string, params: unknown[] = [], client?: PoolClient) {
  return (await (client ?? database()).query<T>(sql, params)).rows
}

export async function transaction<T>(work: (client: PoolClient) => Promise<T>) {
  const client = await database().connect()
  try {
    await client.query('BEGIN')
    const result = await work(client)
    await client.query('COMMIT')
    return result
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}
