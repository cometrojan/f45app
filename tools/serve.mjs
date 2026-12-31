// 로컬 확인용 정적 서버. 이 컴퓨터에서만 접속되고 private 폴더는 내보내지 않는다.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = fileURLToPath(new URL('..', import.meta.url)), OK = /^(index\.html|manifest\.json|sw\.js|(css|js|assets)[\\/].+)$/;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' };
/** 공개해도 되는 앱 파일만 돌려준다. 그 밖의 경로는 null. */
export async function staticFile(path) {
  try {
    const p = normalize(decodeURIComponent(path)).replace(/^[\\/]+/, '') || 'index.html';
    if (p.includes('..' + sep) || !OK.test(p)) return null;
    return { name: p, body: await readFile(join(ROOT, p)), type: MIME[extname(p)] || 'application/octet-stream' };
  } catch { return null; }
}
export function serve(port = 0) {
  const srv = createServer(async (q, r) => {
    const f = await staticFile(new URL(q.url, 'http://x').pathname); if (!f) { r.writeHead(404).end(); return; }
    r.writeHead(200, { 'content-type': f.type, 'cache-control': 'no-store' }).end(f.body);
  });
  return new Promise(res => srv.listen(port, '127.0.0.1', () => res({ url: `http://127.0.0.1:${srv.address().port}/`, close: () => { srv.close(); srv.closeAllConnections(); } })));
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log('열기:', (await serve(4545)).url);
