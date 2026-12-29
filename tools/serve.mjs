// 로컬 확인용 정적 서버. 이 컴퓨터에서만 접속되고 private 폴더는 내보내지 않는다.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = fileURLToPath(new URL('..', import.meta.url)), OK = /^(index\.html|manifest\.json|sw\.js|(css|js|assets)[\\/].+)$/;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' };
export function serve(port = 0) {
  const srv = createServer(async (q, r) => {
    const p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)).replace(/^[\\/]+/, '') || 'index.html';
    if (p.includes('..' + sep) || !OK.test(p)) { r.writeHead(404).end(); return; }
    try { const b = await readFile(join(ROOT, p)); r.writeHead(200, { 'content-type': MIME[extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(b); } catch { r.writeHead(404).end(); }
  });
  return new Promise(res => srv.listen(port, '127.0.0.1', () => res({ url: `http://127.0.0.1:${srv.address().port}/`, close: () => { srv.close(); srv.closeAllConnections(); } })));
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log('열기:', (await serve(4545)).url);
