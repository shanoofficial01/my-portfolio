import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ASSETS_DIR = path.resolve(__dirname, 'assets');

const port = Number(process.env.PORT) || 8080;
const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8',
};

const ROOT_FILES = new Map([
  ['/', 'index.html'],
  ['/index.html', 'index.html'],
  ['/styles.css', 'styles.css'],
  ['/app.js', 'app.js'],
]);

function setSecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
}

function getCacheControl(ext) {
  if (ext === '.html') {
    return 'public, max-age=300';
  }
  if (ext === '.css' || ext === '.js' || ext === '.mjs') {
    return 'public, max-age=3600';
  }
  return 'public, max-age=86400';
}

function resolveStaticPath(rawPathname) {
  let pathname;
  try {
    pathname = decodeURIComponent(rawPathname);
  } catch {
    return null;
  }

  if (pathname.includes('\0')) {
    return null;
  }

  if (ROOT_FILES.has(pathname)) {
    return path.join(__dirname, ROOT_FILES.get(pathname));
  }

  if (pathname.startsWith('/assets/')) {
    const relativeAsset = pathname.slice('/assets/'.length);
    if (!relativeAsset || relativeAsset.startsWith('.')) {
      return null;
    }
    const candidate = path.resolve(ASSETS_DIR, relativeAsset);
    if (!candidate.startsWith(ASSETS_DIR + path.sep)) {
      return null;
    }
    return candidate;
  }

  return null;
}

const server = http.createServer(async (req, res) => {
  setSecurityHeaders(res);

  const method = req.method || 'GET';
  if (method !== 'GET' && method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8', Allow: 'GET, HEAD' });
    res.end('Method Not Allowed');
    return;
  }

  const parsedUrl = new URL(req.url || '/', 'http://localhost');
  if (parsedUrl.pathname === '/healthz') {
    const body = JSON.stringify({ status: 'ok' });
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Length': Buffer.byteLength(body),
    });
    if (method === 'HEAD') {
      res.end();
      return;
    }
    res.end(body);
    return;
  }

  const filePath = resolveStaticPath(parsedUrl.pathname);
  if (!filePath) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
    return;
  }

  try {
    const fileStat = await stat(filePath);
    if (!fileStat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const headers = {
      'Content-Type': contentType,
      'Content-Length': fileStat.size,
      'Cache-Control': getCacheControl(ext),
    };

    res.writeHead(200, headers);
    if (method === 'HEAD') {
      res.end();
      return;
    }

    const content = await readFile(filePath);
    res.end(content);
  } catch (err) {
    if (err && err.code === 'ENOENT') {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Internal Server Error');
  }
});

server.listen(port, host, () => {
  console.log(`Portfolio running at http://localhost:${port}`);
});
