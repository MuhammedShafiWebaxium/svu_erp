import 'dotenv/config';
import { readFile, readdir } from 'node:fs/promises';
import { database, rows, transaction } from '../lib/db.js';
import { hashPassword } from './auth.js';
import { sendMail, verifyMail } from './mail.js';
async function migrate() {
    await transaction(async (client) => {
        await client.query("SELECT pg_advisory_xact_lock(hashtext('svu-erp-migrations'))");
        await client.query('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz DEFAULT now())');
        const applied = await rows('SELECT name FROM schema_migrations', [], client);
        for (const name of (await readdir('db')).filter(name => /^\d+_.+\.sql$/.test(name)).sort()) {
            if (applied.some(row => row.name === name))
                continue;
            await client.query(await readFile('db/' + name, 'utf8'));
            await client.query('INSERT INTO schema_migrations(name) VALUES ($1)', [name]);
            console.log('Applied', name);
        }
    });
}
async function main() {
    const command = process.argv[2];
    if (command === 'mail-check') {
        await verifyMail();
        console.log('Gmail authentication verified');
        return;
    }
    if (command === 'mail-test') {
        const to = process.argv[3];
        if (!to || !/^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(to))
            throw new Error('Supply one recipient email');
        await sendMail(to, 'SVU ERP email test', 'Gmail delivery is configured for SVU ERP.');
        console.log('Test email submitted to Gmail');
        return;
    }
    if (command !== 'migrate' && command !== 'seed-admin')
        throw new Error('Use migrate, seed-admin, mail-check, or mail-test');
    const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.SEED_ADMIN_PASSWORD;
    if (command === 'seed-admin' && (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !password || password.length < 8 || password.length > 1024)) {
        throw new Error('Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD (8–1024 characters)');
    }
    database();
    try {
        await migrate();
        if (command === 'seed-admin' && password) {
            const inserted = await rows(`INSERT INTO admins(email,password_hash) VALUES ($1,$2)
        ON CONFLICT(email) DO NOTHING RETURNING id`, [email, hashPassword(password)]);
            console.log(inserted.length ? 'Admin created' : 'Admin already exists; password left unchanged');
        }
    }
    finally {
        await database().end();
    }
}
main().catch(error => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
