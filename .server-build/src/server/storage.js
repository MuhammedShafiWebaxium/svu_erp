import { randomUUID } from 'node:crypto';
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { rows } from '../lib/db.js';
import { getActor } from './auth.js';
export function storage() {
    const endpoint = process.env.AWS_ENDPOINT_URL_S3;
    const bucket = process.env.NEON_STORAGE_BUCKET;
    const region = process.env.AWS_REGION;
    const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
    const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
    if (!endpoint || !bucket || !region || !accessKeyId || !secretAccessKey)
        throw new Error('Neon Object Storage is not configured');
    const client = new S3Client({
        endpoint, region, forcePathStyle: true,
        requestChecksumCalculation: 'WHEN_REQUIRED', responseChecksumValidation: 'WHEN_REQUIRED',
        credentials: { accessKeyId, secretAccessKey, sessionToken: process.env.AWS_SESSION_TOKEN || undefined },
    });
    return { client, bucket };
}
const contentTypes = new Set(['application/pdf', 'image/jpeg', 'image/png', 'text/plain',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']);
export async function handleFiles(req, res) {
    const actor = await getActor(req);
    if (!actor)
        return res.status(401).json({ success: false, error: 'Sign in required' });
    if (req.method === 'POST') {
        const { name, contentType, base64 } = req.body ?? {};
        if (typeof name !== 'string' || !name.trim() || name.length > 200 || /[\x00-\x1f\x7f]/.test(name) ||
            !contentTypes.has(contentType) || typeof base64 !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) {
            return res.status(400).json({ success: false, error: 'Valid name, file type and base64 content required' });
        }
        const body = Buffer.from(base64, 'base64');
        if (!body.length || body.length > 3 * 1024 * 1024)
            return res.status(413).json({ success: false, error: 'File must be between 1 byte and 3 MB' });
        const id = randomUUID();
        const key = `erp/${id}`;
        const { client, bucket } = storage();
        await client.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: contentType, ContentDisposition: 'attachment' }));
        try {
            await rows('INSERT INTO stored_files(id,owner_id,owner_role,object_key,name,content_type) VALUES ($1,$2,$3,$4,$5,$6)', [id, actor.id, actor.role, key, name, contentType]);
        }
        catch (error) {
            await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key })).catch(cleanup => console.error('File cleanup failed', cleanup));
            throw error;
        }
        return res.status(201).json({ success: true, id, name });
    }
    if (req.method === 'GET') {
        const [file] = await rows(`SELECT object_key,name FROM stored_files WHERE id::text=$1
      AND (owner_id=$2 AND owner_role=$3 OR $3='admin')`, [req.query.id, actor.id, actor.role]);
        if (!file)
            return res.status(404).json({ success: false, error: 'File not found' });
        const { client, bucket } = storage();
        const url = await getSignedUrl(client, new GetObjectCommand({
            Bucket: bucket, Key: file.object_key,
        }), { expiresIn: 300 });
        return res.json({ success: true, name: file.name, url });
    }
    return res.status(405).json({ success: false, error: 'Method Not Allowed' });
}
