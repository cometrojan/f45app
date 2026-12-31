// 내 기록을 이 컴퓨터의 브라우저에서 본다. 실행: npm run my  → http://127.0.0.1:4580
// 설정 private/local.json: { "data": "owner/repo 또는 data.json 경로", "fallback": "저장소를 못 읽을 때 쓸 파일" }
// 기록은 이 컴퓨터 안에서만 오가고, 앱이 연 화면이 아닌 다른 사이트의 요청은 거절한다.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { staticFile } from './serve.mjs';

/** 크롬으로 연다. 크롬이 없으면 윈도우 기본 브라우저를 쓴다. */
function openChrome(url) {
  const exe = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA].filter(Boolean).map(d => join(d, 'Google/Chrome/Application/chrome.exe')).find(existsSync);
  if (exe) spawn(exe, [url], { detached: true, stdio: 'ignore' }).unref(); else execFileSync('cmd', ['/c', 'start', '', url]);
}
const ROOT = fileURLToPath(new URL('..', import.meta.url)), PORT = 4580, LOGOS = join(ROOT, 'private/logos.json');
// 저장소의 최신 기록을 브라우저에 있는 기록과 합친 뒤 앱을 연다. 합치는 규칙은 기기 동기화와 같다(항목마다 최신이 남는다).
const BOOT = `import { emptyData, merge, normalize } from '../js/model.js';
import * as logos from '../js/logos.js';
const KEY = 'f45log.data';
try {
  const r = await fetch('/local/records.json', { headers: { 'x-flog': '1' } }); if (!r.ok) throw new Error(r.status);
  const mine = localStorage.getItem(KEY); localStorage.setItem(KEY, JSON.stringify(merge(mine ? normalize(JSON.parse(mine)).data : emptyData(), normalize(await r.json()).data)));
} catch (e) { console.warn('최신 기록을 가져오지 못해 이 브라우저에 있는 기록을 보여 줍니다:', e.message); }
try { const r = await fetch('/local/logos.json', { headers: { 'x-flog': '1' } }); if (r.ok) logos.save('local', await r.json()); } catch (e) { console.warn('로고를 읽지 못했습니다:', e.message); }
await import('../js/app.js');
`;

export function readRecords(cfg, run = execFileSync) {
  const file = f => readFileSync(join(ROOT, f), 'utf8');
  if (!/^[\w.-]+\/[\w.-]+$/.test(cfg.data)) return file(cfg.data);
  try { return run('gh', ['api', `repos/${cfg.data}/contents/data.json`, '-H', 'Accept: application/vnd.github.raw'], { encoding: 'utf8', maxBuffer: 64e6, timeout: 15000, stdio: ['ignore', 'pipe', 'ignore'] }); }
  catch (e) { if (!cfg.fallback) throw e; console.log('저장소를 읽지 못해 PC에 있는 사본을 보여 줍니다.'); return file(cfg.fallback); }
}

export function serveMine(records, port = 0, logos = () => '{}') {
  const srv = createServer(async (q, r) => {
    const own = [`127.0.0.1:${srv.address().port}`, `localhost:${srv.address().port}`], path = new URL(q.url, 'http://x').pathname, send = (code, type = 'text/plain', body = '') => r.writeHead(code, { 'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'cross-origin-resource-policy': 'same-origin' }).end(body);
    if (!own.includes(q.headers.host) || q.method !== 'GET') return send(403);
    if (path === '/sw.js') return send(404); // 오프라인 저장본이 최신 기록을 가리지 않게 한다
    if (path === '/local/boot.js') return send(200, 'text/javascript', BOOT);
    if (path === '/local/records.json' || path === '/local/logos.json') { if (q.headers['x-flog'] !== '1' || !['same-origin', undefined].includes(q.headers['sec-fetch-site'])) return send(403); try { return send(200, 'application/json', path.endsWith('logos.json') ? logos() : records()); } catch (e) { console.log(e.message); return send(500); } }
    const f = await staticFile(path); if (!f) return send(404);
    return send(200, f.type, f.name === 'index.html' ? String(f.body).replace('src="js/app.js"', 'src="local/boot.js"') : f.body);
  });
  return new Promise((ok, no) => srv.once('error', no).listen(port, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${srv.address().port}/`, close: () => { srv.close(); srv.closeAllConnections(); } })));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const cfg = JSON.parse(readFileSync(join(ROOT, 'private/local.json'), 'utf8'));
  const url = `http://127.0.0.1:${PORT}/`, open = () => process.argv.includes('--open') && process.platform === 'win32' && openChrome(url);
  try { await serveMine(() => readRecords(cfg), PORT, () => existsSync(LOGOS) ? readFileSync(LOGOS, 'utf8') : '{}'); console.log('열기:', url, '(끄려면 이 창을 닫으세요)'); open(); }
  catch (e) { if (e.code !== 'EADDRINUSE') throw e; console.log('이미 켜져 있습니다:', url); open(); }
}
