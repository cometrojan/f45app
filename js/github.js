// 개인 데이터는 비공개 GitHub 저장소의 data.json 한 파일에 둔다. 코드 저장소(공개)와 분리한다.
import { LISTS, emptyData, merge, normalize } from './model.js';
import * as store from './store.js';
import * as logos from './logos.js';
const CFG = 'f45log.github', API = 'https://api.github.com';
const FILE = 'data.json', LOGOS = 'logos.json';

export const config = () => { try { return JSON.parse(localStorage.getItem(CFG)) || null; } catch { return null; } };
export function setConfig(c) { c ? localStorage.setItem(CFG, JSON.stringify(c)) : localStorage.removeItem(CFG); }

async function api(cfg, path, init = {}) {
  let res;
  try { res = await fetch(API + path, { cache: 'no-store', ...init, headers: { accept: 'application/vnd.github+json', authorization: `Bearer ${cfg.token}`, 'x-github-api-version': '2022-11-28' } }); }
  catch { throw new Error('GitHub에 연결하지 못했습니다. 인터넷 연결을 확인하세요.'); }
  if (res.ok) return res.json();
  const e = new Error({ 401: '토큰이 만료됐거나 잘못됐습니다.', 403: '토큰에 이 저장소 쓰기 권한이 없습니다.', 404: '저장소를 찾지 못했습니다. 이름과 토큰 권한을 확인하세요.' }[res.status] || `GitHub 오류 ${res.status}`);
  e.status = res.status; throw e;
}
export function encode(text) { let b = ''; for (const x of new TextEncoder().encode(text)) b += String.fromCharCode(x); return btoa(b); }
export function decode(b64) { return new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), c => c.charCodeAt(0))); }
const canon = d => JSON.stringify({ p: d.profile, x: d.deleted, l: LISTS.map(k => [...d[k]].sort((a, b) => (a.id < b.id ? -1 : 1))) });

/** 연결 확인. 공개 저장소면 거절한다(신체 정보가 공개되는 사고 방지). */
export async function check(cfg) {
  const r = await api(cfg, `/repos/${cfg.repo}`);
  if (!r.private) throw new Error('공개 저장소입니다. 신체 기록이 노출되니 비공개 저장소를 쓰세요.');
}
async function pull(cfg) {
  let f;
  try { f = await api(cfg, `/repos/${cfg.repo}/contents/${FILE}`); }
  catch (e) { if (e.status === 404) return { sha: null, data: emptyData() }; throw e; }
  const content = f.encoding === 'base64' && f.content ? f.content : (await api(cfg, `/repos/${cfg.repo}/git/blobs/${f.sha}`)).content;
  return { sha: f.sha, data: normalize(JSON.parse(decode(content))).data };
}
const read = async (cfg, sha) => JSON.parse(decode((await api(cfg, `/repos/${cfg.repo}/git/blobs/${sha}`)).content));
/** 비공개 저장소에 둔 프로그램 로고. 목록만 먼저 보고 바뀌었을 때만 받는다. 없거나 실패해도 기록 동기화에는 영향이 없다. */
async function pullLogos(cfg) {
  try {
    const list = await api(cfg, `/repos/${cfg.repo}/contents/`); if (!Array.isArray(list)) return;
    const f = list.find(x => x.name === LOGOS), sha = f?.sha || '';
    if (sha === logos.version()) return;
    sha ? logos.save(sha, await read(cfg, sha)) : logos.clear();
    store.touch();
  } catch (e) { console.warn('로고를 받지 못했습니다:', e.message); }
}
let running = null;
export function sync() { return (running ||= run().finally(() => { running = null; })); }
async function run() {
  const cfg = config();
  if (!cfg) return null;
  await check(cfg);
  for (let i = 0; ; i++) {
    const remote = await pull(cfg), local = store.get(), merged = merge(local, remote.data);
    if (canon(merged) !== canon(local)) store.replace(merged, 'remote');
    if (remote.sha && canon(merged) === canon(remote.data)) break;
    try {
      await api(cfg, `/repos/${cfg.repo}/contents/${FILE}`, { method: 'PUT', body: JSON.stringify({ message: '운동기록 동기화', content: encode(JSON.stringify(merged, null, 1)), ...(remote.sha && { sha: remote.sha }) }) });
      break;
    } catch (e) { if (i < 2 && (e.status === 409 || e.status === 422)) continue; throw e; } // 다른 기기가 먼저 저장한 경우 다시 합친다
  }
  const at = new Date().toISOString();
  setConfig({ ...cfg, lastSync: at });
  await pullLogos(cfg);
  return at;
}
