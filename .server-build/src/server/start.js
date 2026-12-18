import 'dotenv/config';
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { serveApi } from './http.js';
const root = resolve('dist');
const contentTypes = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg',
    '.png': 'image/png', '.webp': 'image/webp', '.ico': 'image/x-icon',
};
process.env.NODE_ENV ||= 'production';
createServer(async (req, res) => {
    try {
        const url = new URL(req.url ?? '/', 'http://localhost');
        if (url.pathname.startsWith('/api/'))
            return await serveApi(req, res, url);
        if (req.method !== 'GET' && req.method !== 'HEAD') {
            res.writeHead(405).end();
            return;
        }
        let file = resolve(root, '.' + decodeURIComponent(url.pathname));
        if (file !== root && !file.startsWith(root + sep)) {
            res.writeHead(404).end();
            return;
        }
        const info = await stat(file).catch(() => null);
        if (!info?.isFile()) {
            if (extname(file)) {
                res.writeHead(404).end();
                return;
            }
            file = resolve(root, 'index.html');
        }
        res.setHeader('Content-Type', contentTypes[extname(file)] ?? 'application/octet-stream');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cache-Control', file.startsWith(resolve(root, 'assets') + sep)
            ? 'public, max-age=31536000, immutable' : 'no-cache');
        if (req.method === 'HEAD') {
            res.end();
            return;
        }
        createReadStream(file).on('error', () => { if (!res.headersSent)
            res.statusCode = 500; res.end(); }).pipe(res);
    }
    catch (error) {
        console.error(error);
        if (!res.headersSent)
            res.statusCode = 500;
        res.end();
    }
}).listen(Number(process.env.PORT || 3000), '0.0.0.0', () => console.log('ERP server is listening'));
