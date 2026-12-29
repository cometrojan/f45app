// F45 - Korea (new) 앱의 플랫폼인 Glofox 공식 API에서 "내 예약·출석"을 읽어 data.json에 합친다.
// 문서: https://api-portal.glofox.com/api-portal/#/glofox/api-reference  (GET /2.0/bookings)
// 키는 서버 쪽(GitHub Actions secrets)에서만 쓴다. 브라우저 코드에 절대 넣지 않는다.
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { emptyData, mergeExternal, normalize, plannedType } from '../js/model.js';

const BASE = 'https://gf-api.aws.glofox.com/prod';
const wait = ms => new Promise(r => setTimeout(r, ms));

/** UTC 초 → 서울 날짜·시간 */
export function seoul(sec) {
  const d = new Date((sec + 9 * 3600) * 1000).toISOString();
  return { date: d.slice(0, 10), time: d.slice(11, 16) };
}

export function toSession(b, stamp) {
  const { date, time } = seoul(b.time_start);
  return {
    id: `glofox-${b._id}`, date, time, program: (b.event_name || b.model_name || '').trim(),
    type: plannedType(date), typeSource: 'weekday', note: '', source: 'glofox', updatedAt: stamp,
  };
}

export async function fetchBookings(cfg, from, to, { fetchImpl = fetch, backoff = 1000 } = {}) {
  const out = [];
  for (let page = 1; page <= 200; page++) {
    const q = new URLSearchParams({ branchId: cfg.branchId, user_id: cfg.userId, time_start: from, time_end: to, limit: 50, page, sort_by: 'time_start', exclude_cancelled: true });
    let res;
    for (let i = 0; i < 4; i++) {
      res = await fetchImpl(`${cfg.base || BASE}/2.0/bookings?${q}`, { headers: { 'x-glofox-branch-id': cfg.branchId, 'x-api-key': cfg.apiKey, 'x-glofox-api-token': cfg.apiToken } });
      if (res.status !== 429 && res.status < 500) break;
      await wait(backoff * 2 ** i);
    }
    if (res.status === 401 || res.status === 403) throw new Error(`Glofox 인증 실패(${res.status}). 키와 지점 ID를 확인하세요.`);
    if (!res.ok) throw new Error(`Glofox 응답 오류 ${res.status}`);
    const body = await res.json();
    // 오래된 엔드포인트는 실패도 200 + success:false로 준다(공식 FAQ).
    if (body.success === false || !Array.isArray(body.data)) throw new Error(`Glofox 요청 거절: ${body.message || body.message_code || '형식이 다른 응답'}`);
    out.push(...body.data);
    if (!body.has_more) return out;
  }
  throw new Error('페이지가 너무 많습니다. 조회 기간을 줄여 주세요.');
}

/** 남의 예약이 섞여 오면 저장하지 않는다. 출석 처리된 지난 수업만 남긴다. */
export const attendedOnly = (list, userId, now) => list.filter(b => b.user_id === userId && b.attended === true && Number.isFinite(b.time_start) && b.time_start <= now);

export async function run(env, opts = {}) {
  const need = ['GLOFOX_BRANCH_ID', 'GLOFOX_API_KEY', 'GLOFOX_API_TOKEN', 'GLOFOX_USER_ID'];
  const miss = need.filter(k => !env[k]);
  if (miss.length) throw new Error(`설정되지 않은 secret: ${miss.join(', ')}`);
  const file = env.DATA_FILE || 'data.json';
  let data = emptyData();
  try { data = normalize(JSON.parse(await readFile(file, 'utf8'))).data; } catch (e) { if (e.code !== 'ENOENT') throw e; }
  const now = Math.floor((opts.now || Date.now()) / 1000);
  const from = Math.floor(Date.parse(`${env.SYNC_FROM || '2026-02-01'}T00:00:00+09:00`) / 1000);
  const cfg = { base: env.GLOFOX_BASE, branchId: env.GLOFOX_BRANCH_ID, apiKey: env.GLOFOX_API_KEY, apiToken: env.GLOFOX_API_TOKEN, userId: env.GLOFOX_USER_ID };
  const raw = await fetchBookings(cfg, from, now, opts);
  const stamp = new Date(now * 1000).toISOString();
  const r = mergeExternal(data, attendedOnly(raw, cfg.userId, now).map(b => toSession(b, stamp)));
  if (r.added || r.linked) await writeFile(file, JSON.stringify(r.data, null, 1));
  return { fetched: raw.length, added: r.added, linked: r.linked, skipped: r.skipped };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  run(process.env).then(r => console.log(`조회 ${r.fetched} · 추가 ${r.added} · 연결 ${r.linked} · 기존 ${r.skipped}`))
    .catch(e => { console.error(e.message); process.exit(1); });
}
