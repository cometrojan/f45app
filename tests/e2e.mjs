// 실제 Chrome으로 화면을 검사한다. 실행: npm run test:e2e  (Chrome 설치 필요)
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { serve } from '../tools/serve.mjs';
import { emptyData } from '../js/model.js';
import { fixture } from './fixture.mjs';

const NOW = '2026-12-29T18:40:00', O = { timeout: 45000 };
let br, srv;
before(async () => { srv = await serve(); br = await chromium.launch({ channel: 'chrome' }); });
after(async () => { await br?.close(); srv?.close(); });

async function open({ data = fixture(), hash = '', setup, width = 390, scheme = 'dark', store = {} } = {}) {
  const ctx = await br.newContext({ viewport: { width, height: 844 }, locale: 'ko-KR', timezoneId: 'Asia/Seoul', colorScheme: scheme }), page = await ctx.newPage(), errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); }); page.on('pageerror', e => errors.push(e.message)); page.on('dialog', x => { errors.push('dialog'); x.dismiss(); });
  page.setDefaultTimeout(8000);
  await page.clock.setFixedTime(new Date(`${NOW}+09:00`));
  if (setup) await setup(ctx);
  await page.addInitScript(([d, st]) => { if (sessionStorage.seeded) return; sessionStorage.seeded = 1; if (d) localStorage['f45log.data'] = JSON.stringify(d); for (const k in st) localStorage[k] = st[k]; }, [data, store]);
  await page.goto(srv.url + hash);
  return { page, errors, data: () => page.evaluate(() => JSON.parse(localStorage['f45log.data'])), done: () => ctx.close() };
}
const tab = (p, name) => p.locator('#tabbar').getByRole('link', { name }).click();

// 시나리오마다 브라우저 컨텍스트가 따로라 동시에 돌려도 서로 영향이 없다.
describe('화면', { concurrency: 4 }, () => {
test('첫 실행: 백업 가져오기 → 누적 표시 → 출석 기록 → 새로고침 유지', O, async () => {
  const { page: p, errors, done } = await open({ data: null });
  await p.getByRole('button', { name: '백업·엑셀 가져오기' }).click();
  await p.locator('dialog input[type=file]').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(fixture())) });
  await p.locator('dialog').getByRole('button', { name: '가져오기', exact: true }).click();
  const hero = p.locator('.card--hero .card__value'); await p.waitForFunction(() => document.querySelector('.card--hero .card__value')?.textContent === '424회');
  await p.getByRole('button', { name: '오늘 출석 기록' }).click();
  assert.equal(await p.locator('dialog input[type=time]').inputValue(), '18:30');
  await p.locator('dialog').getByRole('button', { name: '저장' }).click();
  await p.getByText('누적 425회').waitFor(); await p.reload(); assert.equal(await hero.textContent(), '425회');
  assert.equal(await p.locator('.week__day[data-today]').getAttribute('data-count'), '1'); assert.match(await p.locator('.view').textContent(), /23시간|22시간/);
  assert.deepEqual(errors, []); await done();
});
test('기록: 달력 선택·추가·회복 경고·삭제·되돌리기·검색', O, async () => {
  const { page: p, errors, data, done } = await open({ hash: '#/records' }), n = (await data()).sessions.length;
  await p.getByRole('button', { name: /^12월 27일/ }).click(); await p.getByRole('button', { name: '이 날 출석 추가' }).click();
  await p.locator('dialog input[type=time]').fill('06:30'); await p.locator('dialog .notice--warn').waitFor();
  await p.locator('dialog input[list]').fill('Zulu'); await p.locator('dialog').getByRole('button', { name: '저장' }).click();
  await p.locator('.item', { hasText: 'Zulu' }).click(); assert.equal((await data()).sessions.length, n + 1);
  await p.locator('dialog').getByRole('button', { name: '삭제' }).click(); await p.locator('dialog', { hasText: '지울까요' }).getByRole('button', { name: '삭제' }).click();
  assert.equal((await data()).sessions.length, n); await p.getByRole('button', { name: '되돌리기' }).click(); assert.equal((await data()).sessions.length, n + 1);
  await p.getByRole('button', { name: '날짜 선택 해제' }).click(); await p.locator('#q').fill('zulu'); await p.locator('#q').press('Enter'); await p.getByText('검색 결과 1건').waitFor();
  assert.deepEqual(errors, []); await done();
});
test('엑셀 붙여넣기: 추가·중복 제외', O, async () => {
  const { page: p, errors, data, done } = await open({ hash: '#/settings' }), n = (await data()).sessions.length, t = 'Date\tDay\tTime\tProgram\tType\n2026.12.27\t일\t09:00\tSunday\t근력\n2026.12.26\t토\t06:30\tX\t복합';
  for (const want of [/회 추가/, /^0회 추가, 2회 중복/]) { await p.getByRole('button', { name: /가져오기/ }).click(); await p.locator('dialog textarea').fill(t); await p.locator('dialog').getByRole('button', { name: '가져오기', exact: true }).click(); await p.locator('.toast', { hasText: want }).first().waitFor(); }
  assert.ok((await data()).sessions.length > n); assert.deepEqual(errors, []); await done();
});
test('챌린지: 생성·일일 체크·누적 미션·인바디', O, async () => {
  const { page: p, errors, data, done } = await open({ hash: '#/challenge' });
  await p.getByRole('button', { name: '챌린지 만들기' }).click(); await p.locator('dialog input[type=date]').fill('2026-12-21'); await p.locator('dialog').getByRole('button', { name: '저장' }).click();
  await p.getByText('9일차 / 45일').waitFor(); assert.match(await p.locator('.score').first().textContent(), /\/33/);
  await p.getByRole('switch', { name: '일일 미션' }).check(); await p.getByRole('button', { name: '음주 감점 늘리기' }).click();
  await p.locator('.section', { hasText: '누적 미션' }).getByRole('button', { name: '추가' }).click(); await p.locator('dialog input').first().fill('스윙'); await p.locator('dialog').getByRole('button', { name: '추가', exact: true }).click();
  await p.getByRole('button', { name: '+25' }).click(); await p.getByText('하루 40개').waitFor();
  await p.locator('.section', { hasText: '인바디' }).getByRole('button', { name: '입력' }).click(); const i = p.locator('dialog input'); for (const [k, v] of ['19', '15', '29', '29.5'].entries()) await i.nth(k).fill(v); await p.locator('dialog').getByRole('button', { name: '저장' }).click();
  await p.getByText('체지방 점수는 만점').waitFor();
  const c = (await data()).challenges[0]; assert.deepEqual(c.log['2026-12-29'], { mission: 1, alcohol: 1 }); assert.equal(c.counters[0].entries[0].n, 25);
  assert.deepEqual(errors, []); await done();
});
test('퍼포먼스: 근력 신기록·템포·인바디·PEAK·HYROX', O, async () => {
  const { page: p, errors, data, done } = await open({ hash: '#/perf' });
  for (const w of ['20', '22.5']) { await p.getByRole('button', { name: '근력 기록 추가' }).click(); await p.locator('dialog input').nth(0).fill('벤치'); await p.locator('dialog input').nth(1).fill(w); await p.locator('dialog').getByRole('button', { name: '저장' }).click(); }
  await p.getByText('신기록! 20 → 22.5kg').waitFor();
  const seg = n => p.locator('nav.seg').getByRole('link', { name: n }).click();
  await seg('템포'); await p.getByRole('button', { name: '시작' }).click(); await p.locator('.timer__ring[data-run]').waitFor(); await p.getByRole('button', { name: '정지' }).click();
  await seg('인바디'); for (const [d, m] of [['2026-10-01', '29.3'], ['2026-12-01', '29.6']]) { await p.getByRole('button', { name: '인바디 기록 추가' }).click(); await p.locator('dialog input').nth(0).fill(d); await p.locator('dialog input').nth(2).fill(m); await p.locator('dialog').getByRole('button', { name: '저장' }).click(); } assert.equal(await p.locator('.chart .pt').count(), 2);
  await seg('PEAK'); await p.getByRole('button', { name: /PEAK 500 기록/ }).click(); const i = p.locator('dialog input'); await i.nth(0).fill('싱글'); for (const [k, v] of [80, 68, 62, 62, 70].entries()) await i.nth(k + 2).fill(String(v)); await p.locator('dialog').getByRole('button', { name: '저장' }).click(); await p.locator('.card__value', { hasText: '342점' }).waitFor();
  await seg('HYROX'); await p.getByText('D-135').waitFor(); const a = await p.locator('.card__value').last().textContent(); await p.getByRole('button', { name: '1km 러닝 (×8) 줄이기' }).click(); assert.notEqual(await p.locator('.card__value').last().textContent(), a);
  assert.equal((await data()).strength.length, 2); assert.deepEqual(errors, []); await done();
});
test('GitHub 동기화: 충돌 재시도, 두 기기 병합, 공개 저장소 거절', O, async () => {
  const repo = { file: null, sha: 0, priv: true, conflicts: 1, auth: new Set() };
  const setup = ctx => ctx.route('https://api.github.com/**', async r => {
    const q = r.request(), h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, send = (status, body) => r.fulfill({ status, headers: h, json: body });
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: h });
    repo.auth.add(q.headers().authorization);
    if (!q.url().includes('/contents/')) return send(200, { private: repo.priv });
    if (q.method() === 'GET') return repo.file ? send(200, { sha: String(repo.sha), encoding: 'base64', content: repo.file }) : send(404, {});
    const b = q.postDataJSON(); if (repo.conflicts-- > 0) return send(409, {}); if (repo.file && b.sha !== String(repo.sha)) return send(409, {});
    repo.file = b.content; repo.sha++; return send(200, {});
  });
  const cfg = { 'f45log.github': JSON.stringify({ repo: 'me/f45-data', token: 'tok' }) }, one = fixture(), two = emptyData(); two.sessions = [{ id: 'other', date: '2026-12-28', time: '20:30', program: '한글 프로그램', type: 'cardio', updatedAt: '2026-12-28T00:00:00Z' }];
  const A = await open({ data: one, setup, store: cfg }); await A.page.locator('#syncBtn[data-state=ok]').waitFor();
  const B = await open({ data: two, setup, store: cfg }); await B.page.locator('#syncBtn[data-state=ok]').waitFor();
  await A.page.locator('#syncBtn').click(); await A.page.getByText('동기화했습니다').waitFor();
  const [a, b] = [await A.data(), await B.data()]; assert.equal(a.sessions.length, one.sessions.length + 1); assert.equal(b.sessions.length, a.sessions.length); assert.ok(a.sessions.some(s => s.program === '한글 프로그램')); assert.deepEqual([...repo.auth], ['Bearer tok']);
  await B.page.evaluate(() => { location.hash = '#/settings'; }); const bc = B.page.getByLabel('이름', { exact: true }); await bc.fill('입력 중');
  await A.page.evaluate(() => { location.hash = '#/records'; }); await A.page.getByRole('button', { name: '출석 추가' }).click(); await A.page.locator('dialog').getByRole('button', { name: '저장' }).click(); await A.page.evaluate(() => { location.hash = '#/home'; }); await A.page.locator('#syncBtn').click(); await A.page.waitForTimeout(400);
  await B.page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await B.page.waitForFunction(n => JSON.parse(localStorage['f45log.data']).sessions.length === n, a.sessions.length + 1); assert.equal(await bc.inputValue(), '입력 중');
  repo.priv = false; const sha = repo.sha; await A.page.locator('#syncBtn').click(); await A.page.getByText(/공개 저장소입니다/).waitFor(); assert.equal(repo.sha, sha);
  assert.deepEqual(A.errors.filter(e => !/40[49]/.test(e)), []); await A.done(); await B.done();
});
for (const [width, scheme] of [[360, 'dark'], [390, 'light'], [1200, 'dark']]) test(`배치: ${width}px ${scheme} 모든 화면에 넘침·오류·주입 없음`, O, async () => {
  const { page: p, errors, done } = await open({ width, scheme });
  for (const h of ['home', 'records', 'stats', 'challenge', 'perf/lift', 'perf/tempo', 'perf/body', 'perf/peak', 'perf/hyrox', 'settings']) {
    await p.evaluate(x => { location.hash = `#/${x}`; }, h); await p.waitForFunction(x => document.querySelector('#view').children.length && location.hash.endsWith(x), h);
    const r = await p.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, small: [...document.querySelectorAll('button,a,input:not([type=checkbox])')].filter(e => e.offsetParent && !e.closest('.heat,.cal__grid,svg') && e.getBoundingClientRect().height < 40 && !e.classList.contains('brand')).map(e => e.outerHTML.slice(0, 80)), out: [...document.querySelectorAll('.view *')].filter(e => !e.closest('.chart,.heat,.scroller') && e.getBoundingClientRect().right > innerWidth + 1).length, img: document.querySelectorAll('.view img').length }));
    assert.deepEqual({ h, ...r }, { h, over: 0, small: [], out: 0, img: 0 });
  }
  await p.evaluate(() => { location.hash = '#/stats'; }); const hit = p.locator('.chart .hit').last(); await hit.scrollIntoViewIfNeeded(); await hit.hover(); assert.match(await p.locator('.tip').textContent(), /회/); await p.getByRole('button', { name: '표로 보기' }).click(); await p.locator('.table').waitFor();
  assert.deepEqual(errors, []); await done();
});
});
