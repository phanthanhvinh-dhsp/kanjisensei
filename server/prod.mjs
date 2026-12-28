import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import { ensureDbReady, getDbEngine, handleApiRequest } from './index.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.resolve(__dirname, '..', 'dist');
const PORT = Number(process.env.PORT || process.env.KANJI_PORT || 5173);
const HOST = process.env.HOST || '0.0.0.0';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

const COMPRESSIBLE_EXTS = new Set(['.html', '.js', '.css', '.json', '.webmanifest', '.svg']);
const gzipCache = new Map();

function readStaticEntry(filePath, ext) {
  const stat = fs.statSync(filePath);
  const cached = gzipCache.get(filePath);
  if (cached && cached.mtimeMs === stat.mtimeMs) {
    return cached;
  }
  const raw = fs.readFileSync(filePath);
  const gzipped = COMPRESSIBLE_EXTS.has(ext) ? zlib.gzipSync(raw, { level: 6 }) : null;
  const entry = { mtimeMs: stat.mtimeMs, raw, gzipped };
  gzipCache.set(filePath, entry);
  return entry;
}

const server = http.createServer((req, res) => {
  const rawUrl = req.url || '/';
  if (rawUrl.startsWith('/api/')) {
    void handleApiRequest(req, res);
    return;
  }

  const urlObj = new URL(rawUrl, `http://localhost:${PORT}`);
  let relPath = decodeURIComponent(urlObj.pathname);
  if (relPath === '/') relPath = '/index.html';

  const safePath = path.normalize(relPath).replace(/^(\.\.[/\\])+/, '');
  let filePath = path.join(DIST_DIR, safePath);
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, 'index.html');
  }

  const ext = path.extname(filePath).toLowerCase();
  const mime = MIME_TYPES[ext] || 'application/octet-stream';
  const cacheHeader =
    safePath.endsWith('sw.js') || safePath.endsWith('index.html')
      ? 'no-cache'
      : 'public, max-age=86400';

  try {
    const entry = readStaticEntry(filePath, ext);
    const acceptEncoding = String(req.headers['accept-encoding'] || '');
    const useGzip = Boolean(entry.gzipped && acceptEncoding.includes('gzip'));
    const payload = useGzip ? entry.gzipped : entry.raw;

    const headers = {
      'Content-Type': mime,
      'Cache-Control': cacheHeader,
      'Content-Length': payload.length,
    };
    if (useGzip) {
      headers['Content-Encoding'] = 'gzip';
      headers.Vary = 'Accept-Encoding';
    }

    res.writeHead(200, headers);
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    res.end(payload);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found. Hãy chạy `npm run build` trước khi khởi động production server.');
  }
});

ensureDbReady()
  .catch((err) => {
    console.error('[KanjiSensei Production] Initial DB warm-up error (will retry on request):', err.message);
  })
  .finally(() => {
    server.listen(PORT, HOST, () => {
      console.log(`\n[KanjiSensei Production PWA + Shared DB Server]`);
      console.log(`  DB Mode: ${getDbEngine() === 'postgres' ? 'PostgreSQL (Persistent Cloud DB)' : 'Local JSON DB'}`);
      console.log(`  Local:   http://127.0.0.1:${PORT}`);
      const nets = os.networkInterfaces();
      for (const addrs of Object.values(nets)) {
        for (const info of addrs || []) {
          if (info.family === 'IPv4' && !info.internal) {
            console.log(`  Wi-Fi:   http://${info.address}:${PORT}  (mở trên iPhone/iPad cùng Wi-Fi)`);
          }
        }
      }
      console.log('');
    });
  });
