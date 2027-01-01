// npm run serve: dist/를 로컬에서 연다. --lan이면 같은 와이파이의 핸드폰에서도 열 수 있다.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { extname, join, normalize, sep } from 'node:path';
import { fail, root } from './lib/data.js';

const lan = process.argv.includes('--lan');
const port = Number(process.env.PORT) || 5173;
const dist = root('dist');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.txt': 'text/plain' };

const server = createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const file = normalize(join(dist, path.endsWith('/') ? `${path}index.html` : path));
    if (!file.startsWith(dist + sep)) throw new Error('outside');
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': `${TYPES[extname(file)] ?? 'application/octet-stream'}; charset=utf-8`, 'Cache-Control': 'no-store' });
    res.end(body);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('없는 페이지');
  }
});

server.on('error', (e) => fail(e.code === 'EADDRINUSE' ? `${port}번 포트를 다른 프로그램이 쓰고 있다` : e.message));
server.listen(port, lan ? '0.0.0.0' : '127.0.0.1', () => {
  console.log(`PC에서: http://localhost:${port}`);
  if (lan) {
    for (const a of Object.values(networkInterfaces()).flat()) {
      if (a.family === 'IPv4' && !a.internal) console.log(`핸드폰에서: http://${a.address}:${port}`);
    }
  }
  console.log('끝내려면 Ctrl+C');
});
