import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { emptyData } from '../js/model.js';
import { run, seoul } from '../sync/glofox.mjs';

// 공식 문서의 요청/응답 형식을 흉내 낸 서버. 실제 Glofox에 붙은 검증은 아니다.
async function mock(handler) {
  const srv = createServer((q, s) => { const r = handler(new URL(q.url, 'http://x'), q.headers); s.writeHead(r.status || 200, { 'content-type': 'application/json' }); s.end(JSON.stringify(r.body || {})); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  return { base: `http://127.0.0.1:${srv.address().port}`, close: () => srv.close() };
}
const T = s => Date.parse(s + '+09:00') / 1000;
const env = async base => ({ GLOFOX_BASE: base, GLOFOX_BRANCH_ID: 'b', GLOFOX_API_KEY: 'k', GLOFOX_API_TOKEN: 't', GLOFOX_USER_ID: 'me', DATA_FILE: join(await mkdtemp(join(tmpdir(), 'gf-')), 'data.json') });
const bk = (id, when, x = {}) => ({ _id: id, user_id: 'me', attended: true, status: 'BOOKED', event_name: 'Titans', time_start: T(when), ...x });
const opts = { now: Date.parse('2026-03-10T00:00:00+09:00'), backoff: 1 };

test('UTC → 서울 시간', () => assert.deepEqual(seoul(Date.parse('2026-03-02T21:30:00Z') / 1000), { date: '2026-03-03', time: '06:30' }));

test('페이지 넘김·429 재시도·출석만·중복 연결·재실행 무변화', async () => {
  let n = 0, seen;
  const m = await mock((u, h) => {
    seen = h; if (n++ === 0) return { status: 429 };
    return u.searchParams.get('page') === '1'
      ? { body: { has_more: true, data: [bk('1', '2026-03-03T06:30:00'), bk('2', '2026-03-04T19:30:00', { attended: false }), bk('3', '2026-03-05T12:00:00', { user_id: 'other' })] } }
      : { body: { has_more: false, data: [bk('4', '2026-03-05T17:30:00')] } };
  });
  const e = await env(m.base), d = emptyData();
  d.sessions = [{ id: 'hand', date: '2026-03-05', time: '17:30', type: 'strength', program: '', note: '메모', updatedAt: '1' }];
  await writeFile(e.DATA_FILE, JSON.stringify(d));
  assert.deepEqual(await run(e, opts), { fetched: 4, added: 1, linked: 1, skipped: 0 });
  assert.equal(seen['x-glofox-branch-id'], 'b'); assert.equal(seen['x-api-key'], 'k'); assert.equal(seen['x-glofox-api-token'], 't');
  const s = JSON.parse(await readFile(e.DATA_FILE, 'utf8')).sessions;
  assert.deepEqual(s.map(x => [x.id, x.date, x.time, x.type]), [['glofox-1', '2026-03-03', '06:30', 'strength'], ['hand', '2026-03-05', '17:30', 'strength']]);
  assert.equal(s[1].note, '메모'); assert.equal(s[1].program, 'Titans');
  assert.deepEqual(await run(e, opts), { fetched: 4, added: 0, linked: 0, skipped: 2 });
  m.close();
});
test('인증 실패, success:false, secret 누락은 오류로 끝난다', async () => {
  const a = await mock(() => ({ status: 401 })), b = await mock(() => ({ body: { success: false, message: 'bad' } }));
  await assert.rejects(run(await env(a.base), opts), /인증 실패/);
  await assert.rejects(run(await env(b.base), opts), /거절: bad/);
  await assert.rejects(run({}, opts), /GLOFOX_API_KEY/);
  a.close(); b.close();
});
