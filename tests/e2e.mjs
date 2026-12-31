// 실제 Chrome으로 화면을 검사한다. 실행: npm run test:e2e  (Chrome 설치 필요)
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { serve } from '../tools/serve.mjs';
import { emptyData } from '../js/model.js';
import { fixture, richFixture } from './fixture.mjs';

const NOW = '2026-12-29T18:40:00', O = { timeout: 45000 };
let br, srv;
const t0 = Date.now(), lap = m => process.env.E2E_TIME && console.log(`[시간] ${m} ${Date.now() - t0}ms`);
before(async () => { lap('불러옴'); srv = await serve(); br = await chromium.launch({ channel: 'chrome' }); lap('브라우저'); });
after(async () => { lap('시험 끝'); await br?.close(); srv?.close(); lap('닫음'); });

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
  await p.getByText('신기록! 20 → 22.5kg').waitFor(); await p.locator('.badge--bw', { hasText: '체중 38%' }).waitFor();
  await p.getByRole('button', { name: '근력 기록 추가' }).click(); await p.locator('dialog input').nth(0).fill('벤치'); await p.locator('dialog input').nth(1).fill('22.5'); await p.getByRole('switch', { name: /양손/ }).check(); await p.locator('dialog').getByRole('button', { name: '저장' }).click(); await p.locator('.badge--bw', { hasText: '체중 75%' }).waitFor();
  const seg = n => p.locator('nav.seg').getByRole('link', { name: n }).click();
  await seg('템포'); await p.getByRole('button', { name: '시작' }).waitFor();
  // 지나간 단계를 모두 적어 순서를 본다. PC가 바빠 여러 단계가 한꺼번에 바뀌어도 놓치지 않게 '바뀌기 직전 값'을 모은다
  await p.evaluate(() => { const r = document.querySelector('.timer__ring'); window.seen = []; new MutationObserver(rs => window.seen.push(...rs.map(x => x.oldValue).filter(Boolean))).observe(r, { attributes: true, attributeOldValue: true, attributeFilter: ['data-phase'] }); });
  await p.getByRole('button', { name: '시작' }).click(); await p.waitForFunction(() => window.seen.length >= 4, null, { timeout: 20000 }); assert.deepEqual((await p.evaluate(() => window.seen)).slice(0, 4), ['ready', 'down', 'hold', 'up']);
  await p.getByRole('button', { name: '정지' }).click(); assert.equal(await p.locator('.timer__ring[data-phase]').count(), 0);
  await seg('인바디'); for (const [d, m] of [['2026-10-01', '29.3'], ['2026-12-01', '29.6']]) { await p.getByRole('button', { name: '인바디 기록 추가' }).click(); await p.locator('dialog input').nth(0).fill(d); await p.locator('dialog input').nth(2).fill(m); await p.locator('dialog').getByRole('button', { name: '저장' }).click(); } assert.equal(await p.locator('.chart .pt').count(), 2);
  await seg('PEAK'); await p.getByRole('button', { name: 'PEAK500 결과 기록' }).waitFor();
  await seg('HYROX'); await p.getByText('D-135').waitFor(); assert.equal(await p.locator('.split').count(), 0); await p.getByRole('button', { name: '더블스' }).click(); await p.getByRole('button', { name: /^스키 에르그.*분담 나 50, 짝꿍 50/ }).click(); await p.locator('dialog').getByRole('button', { name: '60:40' }).click(); await p.locator('dialog').getByRole('button', { name: '적용' }).click(); await p.getByRole('button', { name: /^스키 에르그.*나 60, 짝꿍 40/ }).waitFor(); await p.getByRole('button', { name: '슬레드 푸시 50m 중점 종목' }).click(); assert.deepEqual((await data()).profile.hyroxPlan.focus, ['push']);
  const a = await p.locator('.card__value').last().textContent(); await p.getByRole('button', { name: '1km 러닝 ×8 줄이기' }).click(); assert.notEqual(await p.locator('.card__value').last().textContent(), a);
  assert.equal((await data()).strength.length, 3); assert.deepEqual(errors, []); await done();
});
test('홈 체크·마일스톤·회복 게이지', O, async () => {
  const d = fixture(); d.sessions.push({ id: 'z', date: '2026-12-28', time: '20:30', program: 'P', type: 'cardio', updatedAt: '1' });
  const { page: p, errors, data, done } = await open({ data: d });
  assert.deepEqual(await p.locator('.milestone').evaluateAll(e => e.map(x => x.textContent + x.dataset.state[0])), ['45d', '100d', '200d', '300d', '400d', '500n']);
  assert.equal(await p.locator('.card[data-state]').getAttribute('data-state'), 'warn'); await p.getByText('1시간 50분').waitFor();
  await p.getByRole('button', { name: '단백질' }).click(); await p.getByText('1 / 7').waitFor(); await p.getByRole('button', { name: '폼롤러' }).click(); await p.reload(); await p.getByText('2 / 7').waitFor(); assert.equal(await p.getByRole('button', { name: '단백질' }).getAttribute('aria-pressed'), 'true');
  await p.getByRole('button', { name: '단백질' }).click(); assert.deepEqual((await data()).daily, [{ ...(await data()).daily[0], id: 'day-2026-12-29', done: ['r5'] }]);
  assert.deepEqual(errors, []); await done();
});
test('병행 운동: 페이스·케이던스 경고·종류 전환·출석 수 불변', O, async () => {
  const { page: p, errors, data, done } = await open({ hash: '#/records' }); await p.getByRole('link', { name: '병행 운동' }).click();
  await p.getByRole('button', { name: '병행 운동 추가' }).click(); const g = p.locator('dialog'); await g.getByLabel('시간 (분:초)').fill('17:30'); await g.getByText('페이스 5:50/km').waitFor();
  await g.getByLabel('케이던스 (spm)').fill('172'); await g.getByText(/케이던스 172/).waitFor(); await g.getByLabel('케이던스 (spm)').fill('180'); assert.equal(await g.locator('.notice--warn').count(), 0); await g.getByRole('button', { name: '저장' }).click(); await p.locator('.item', { hasText: '5:50/km' }).waitFor();
  await p.getByRole('button', { name: '병행 운동 추가' }).click(); await g.getByRole('button', { name: '수영' }).click(); assert.equal(await g.getByLabel(/거리/).inputValue(), '1000'); assert.equal(await g.getByLabel('케이던스 (spm)').isVisible(), false); await g.getByRole('button', { name: '저장' }).click();
  const x = await data(); assert.equal(x.cross.length, 2); assert.equal(x.cross[1].cadence, null); await p.evaluate(() => { location.hash = '#/home'; }); await p.locator('.card--hero .card__value', { hasText: '424회' }).waitFor();
  assert.deepEqual(errors, []); await done();
});
test('설정: 항목을 고쳐도 지난 체크가 유지된다', O, async () => {
  const { page: p, errors, data, done } = await open({ hash: '#/settings' }); const a = p.getByLabel('운동 직후'); await a.fill('단백질\n바나나'); await p.getByRole('button', { name: '저장', exact: true }).click(); await p.getByText('저장했습니다').waitFor();
  const r = (await data()).profile.routines; assert.equal(r.find(x => x.text === '단백질').id, 'r1'); assert.ok(r.some(x => x.text === '바나나')); assert.ok(!r.some(x => x.text === '전해질')); assert.deepEqual((await data()).profile.runTarget, { cadence: 180, cadenceMin: 176, hrLow: 124, hrHigh: 144 });
  assert.deepEqual(errors, []); await done();
});
test('PEAK500: 결과 입력·규칙 검사·신기록·완주 시간·옛 기록 편집', O, async () => {
  const d = fixture(); d.peak = [{ id: 'old', name: 'Mixed Double', total: 337, dateUnknown: true, date: '2026-12-01', stations: { ski: 66, row: 71 }, note: '', updatedAt: '1' }];
  const { page: p, errors, data, done } = await open({ data: d, hash: '#/records' }); await p.getByRole('link', { name: 'PEAK500' }).click(); await p.getByRole('heading', { name: '혼성 더블' }).waitFor();
  const g = p.locator('dialog'), start = () => p.getByRole('button', { name: 'PEAK500 결과 기록' }).click(), save = () => g.getByRole('button', { name: '저장' }).click();
  const fill = async v => { for (const [k, x] of Object.entries(v)) await g.getByLabel(k).fill(String(x)); }, S = (a, b, c, e, f, r) => ({ '1. 바이크': a, '2. 데빌스': b, '3. 스키': c, '4. 셔틀': e, '4. 쓰러스터': f, '5. 로잉': r });
  await start(); await g.getByLabel('부문').selectOption('men-single'); await g.getByRole('button', { name: 'Classic' }).click(); await g.getByText('12.5kg×2 · 25kg').waitFor();
  await fill(S(80, 68, 62, 15, 42, 70)); await g.getByText(/셔틀 20회를 마친 뒤/).waitFor(); await save(); assert.equal((await data()).peak.length, 1); // 규칙에 어긋나면 저장되지 않는다
  await fill({ '4. 셔틀': 20 }); assert.equal(await g.locator('.notice--warn').count(), 0); await g.getByText('342점').waitFor(); await g.getByText('Intermediate').waitFor(); await g.getByLabel('날짜').fill('2026-12-01'); await save();
  await p.getByText('Advanced(400점)까지 58점').waitFor(); await p.getByText('가장 낮은 곳: 스키 에르그, 셔틀 + 쓰러스터 (100까지 38)').waitFor(); assert.equal((await data()).peak.at(-1).stations.shuttle, 62);
  await start(); assert.equal(await g.getByLabel('부문').inputValue(), 'men-single'); await fill(S(120, 80, 70, 20, 50, 80)); await g.getByText('바이크는 0~100').waitFor(); await fill({ '1. 바이크': 90 }); await g.getByText('최고 기록보다 +48점').waitFor(); await save(); await p.getByText('신기록! 342 → 390점').waitFor(); assert.equal(await p.locator('.chart .pt').count(), 2);
  await start(); await fill(S(100, 100, 100, 20, 80, 100)); await g.getByLabel(/남은 시간 합계/).fill('3:20'); await save(); await p.locator('.card__value', { hasText: '500 + 3:20' }).waitFor(); await p.getByText('Elite').first().waitFor();
  await start(); await g.getByRole('button', { name: '목표' }).click(); await fill(S(90, 90, 90, 20, 70, 90)); await save(); await p.getByText(/눈금은 목표\(450점\)/).waitFor(); assert.equal(await p.locator('.bar__cap').count(), 5);
  await p.locator('.item', { hasText: '337점' }).click(); assert.equal(await g.getByLabel(/총점만 알 때/).inputValue(), '337'); await g.getByLabel('메모').fill('첫 출전'); await save(); const o = (await data()).peak.find(x => x.id === 'old'); assert.deepEqual([o.total, o.cat, o.dateUnknown, o.note], [337, 'mixed-pair', true, '첫 출전']);
  assert.deepEqual(errors, []); await done();
});
const fakeRepo = data => ctx => ctx.route('https://api.github.com/**', r => {
  const q = r.request(), h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, send = (status, json) => r.fulfill({ status, headers: h, json });
  if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: h });
  if (q.headers().authorization !== 'Bearer github_pat_good') return send(401, {});
  if (!q.url().includes('/contents/')) return send(200, { private: true });
  return q.method() === 'GET' ? send(200, { sha: '1', encoding: 'base64', content: Buffer.from(JSON.stringify(data)).toString('base64') }) : send(200, {});
});
test('공식 로고: 로그인하면 비공개 저장소의 그림으로 바뀌고, 데이터를 지우면 함께 지워진다', O, async () => {
  const px = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', seen = [];
  const setup = async ctx => { await fakeRepo(fixture())(ctx); await ctx.route(/api\.github\.com\/repos\/[^/]+\/[^/]+\/(contents\/$|git\/blobs\/)/, r => {
    const q = r.request(), h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }; if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: h }); seen.push(q.url().split('/').pop());
    return r.fulfill({ headers: h, json: q.url().endsWith('/contents/') ? [{ name: 'data.json', sha: '1' }, { name: 'logos.json', sha: 'L1' }] : { content: Buffer.from(JSON.stringify({ foxy: px, titans: px })).toString('base64') } });
  }); };
  const { page: p, errors, done } = await open({ data: fixture(), setup, store: { 'f45log.github': JSON.stringify({ repo: 'me/f45-data', token: 'github_pat_good' }) } });
  await p.locator('#syncBtn[data-state=ok]').waitFor(); await p.evaluate(() => { location.hash = '#/records'; });
  const img = p.locator('.prog--logo > img').first(); await img.waitFor(); assert.ok(await img.evaluate(i => i.complete && i.naturalWidth > 0));
  assert.ok(await p.locator('.prog:not(.prog--logo) svg').count() > 0); // 로고가 없는 프로그램은 선 아이콘 그대로
  await p.locator('#syncBtn').click(); await p.getByText('동기화했습니다').waitFor(); assert.equal(seen.filter(x => x === 'L1').length, 1); // 바뀌지 않았으면 다시 받지 않는다
  await p.evaluate(() => { location.hash = '#/settings'; }); await p.getByRole('button', { name: '이 기기의 데이터 지우기' }).click(); await p.getByRole('button', { name: '지우기', exact: true }).click();
  await p.waitForFunction(() => !localStorage['f45log.logos'] && !localStorage['f45log.data']); assert.deepEqual(errors, []); await done();
});
test('로그인: 파일 없이 기록이 바로 나온다, 틀린 열쇠 안내, 로그아웃', O, async () => {
  const { page: p, errors, data, done } = await open({ data: null, setup: fakeRepo(fixture()) }), g = p.locator('dialog'), go = g.getByRole('button', { name: '로그인', exact: true });
  await p.getByRole('button', { name: '로그인', exact: true }).click(); await g.getByLabel('계정/기록 저장소').fill('someone/f45-data');
  await g.getByText('열쇠가 없다면').click(); const u = new URL(await g.getByRole('link', { name: /열쇠 만들기/ }).getAttribute('href')); assert.equal(u.origin + u.pathname, 'https://github.com/settings/personal-access-tokens/new'); assert.deepEqual([u.searchParams.get('target_name'), u.searchParams.get('contents'), u.searchParams.get('expires_in')], ['someone', 'write', '366']);
  await go.click(); await g.getByText('열쇠도 함께 넣어 주세요').waitFor();
  const key = g.getByLabel('열쇠 (GitHub 토큰)'); await key.fill('bad'); await go.click(); await g.getByText(/만료됐거나 잘못됐습니다/).waitFor(); assert.equal(await p.evaluate(() => localStorage['f45log.github']), undefined);
  await key.fill('github_pat_good'); await go.click(); await p.waitForFunction(() => document.querySelector('.card--hero .card__value')?.textContent === '424회'); assert.equal(await g.count(), 0); assert.equal((await data()).sessions.length, fixture().sessions.length);
  await p.evaluate(() => { location.hash = '#/settings'; }); await p.getByRole('button', { name: '로그아웃' }).click(); await p.getByRole('button', { name: '로그인', exact: true }).waitFor(); assert.equal(await p.evaluate(() => localStorage['f45log.github']), undefined); assert.ok((await data()).sessions.length);
  assert.deepEqual(errors.filter(e => !/401/.test(e)), []); await done();
});
test('QR 로그인: 주소에서 열쇠를 지우고 계정을 확인받은 뒤에만 연결한다', O, async () => {
  const hash = '#/login/someone/f45-data/github_pat_good', { page: p, errors, done } = await open({ data: null, hash, setup: fakeRepo(fixture()) }), g = p.locator('dialog');
  await g.getByText('someone/f45-data').waitFor(); assert.ok(!(await p.evaluate(() => location.href)).includes('github_pat')); assert.equal(await p.evaluate(() => localStorage['f45log.github']), undefined);
  await g.getByRole('button', { name: '닫기' }).click(); await p.getByRole('button', { name: '로그인', exact: true }).waitFor(); assert.equal(await p.evaluate(() => localStorage['f45log.github']), undefined);
  await p.evaluate(h => { location.hash = h; }, hash); await g.getByRole('button', { name: '로그인', exact: true }).click(); await p.waitForFunction(() => document.querySelector('.card--hero .card__value')?.textContent === '424회');
  await p.evaluate(() => { location.hash = '#/settings'; }); await p.getByRole('button', { name: '다른 기기 로그인' }).click(); const box = await g.locator('.qr').boundingBox(); assert.ok(box.width >= 240 && Math.abs(box.width - box.height) < 2); assert.ok(await g.locator('.qr__fg').getAttribute('d'));
  assert.deepEqual(errors, []); await done();
});
test('코치: 최근 코치 칩, 두 명 입력, 목록·검색·통계', O, async () => {
  const d = fixture(); d.sessions = d.sessions.map((s, i) => ({ ...s, coach: i % 2 ? 'Coach A' : 'Coach B' }));
  const { page: p, errors, data, done } = await open({ data: d, hash: '#/records' }), g = p.locator('dialog'); await p.getByRole('button', { name: '출석 추가' }).click();
  await g.getByRole('button', { name: 'Coach A' }).click(); await g.getByRole('button', { name: 'Coach B' }).click(); assert.equal(await g.getByLabel('코치', { exact: true }).inputValue(), 'Coach A, Coach B'); await g.getByRole('button', { name: '저장' }).click();
  assert.ok((await data()).sessions.some(s => s.coach === 'Coach A, Coach B')); await p.getByText('코치 Coach A, Coach B').first().waitFor();
  await p.getByPlaceholder(/코치/).fill('coach b'); await p.getByPlaceholder(/코치/).press('Enter'); await p.waitForFunction(() => { const x = [...document.querySelectorAll('.item')]; return x.length && x.every(e => /Coach B/.test(e.textContent)); });
  await p.evaluate(() => { location.hash = '#/stats'; }); await p.getByText('함께한 코치').waitFor(); assert.deepEqual(errors, []); await done();
});
test('PEAK500 작전: 다음 티어까지 배분, 1차 목표, 더블 규칙, 목표 저장', O, async () => {
  const d = fixture(), S = (bike, devils, ski, shuttle, row) => ({ bike, devils, ski, shuttle, row }), u = { updatedAt: '2026-12-01T00:00:00Z' };
  d.peak = [{ id: 'a', date: '2026-11-29', cat: 'men-pair', level: 'open', stations: S(100, 68, 81, 65, 81), ...u }, { id: 'b', date: '2026-03-01', cat: 'men-single', level: 'classic', stations: S(80, 68, 62, 62, 70), ...u }];
  const { page: p, errors, data, done } = await open({ data: d, hash: '#/records/peak' }), g = p.locator('dialog'), go = p.getByRole('button', { name: '400점 작전 보기' });
  await go.first().click(); await g.getByText('395 → 400').waitFor(); await g.getByText(/둘이 동시에 해야 인정됩니다/).waitFor(); await g.getByText('만점').waitFor(); await g.getByRole('button', { name: '닫기' }).click();
  await go.last().click(); await g.getByText('342 → 371').waitFor(); await g.getByRole('button', { name: '400점', exact: true }).click(); await g.getByText('342 → 400').waitFor(); await g.getByRole('button', { name: '이 점수를 목표로 저장' }).click();
  const plan = (await data()).peak.find(x => x.plan); assert.equal(plan.cat, 'men-single'); assert.equal(Object.values(plan.stations).reduce((a, b) => a + b), 400); await p.getByText(/눈금은 목표\(400점\)/).waitFor();
  assert.deepEqual(errors, []); await done();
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
test('프로그램 아이콘과 동작 사전: 타일 그림, 편집 중 바뀜, 검색·분류·펼치기', O, async () => {
  const data = fixture(); data.sessions.push({ id: 'pi', date: '2026-12-28', time: '12:00', program: 'Titans', type: 'strength', typeSource: 'record', note: '' });
  const { page: p, errors, done } = await open({ data, hash: '#/records' }), item = p.locator('.item', { hasText: 'Titans' }).first();
  assert.equal(await item.locator('.prog use').getAttribute('href'), 'assets/programs.svg#p-titans'); assert.match(await p.locator('.item', { hasText: 'Alpha' }).first().locator('.prog use').getAttribute('href'), /^assets\/icons\.svg#/);
  await p.waitForFunction(() => { const b = document.querySelector('.item .prog use[href$="p-titans"]')?.getBBox(); return b && b.width > 8 && b.height > 8; }); // 그림이 실제로 그려져야 한다
  await item.click(); const tile = p.locator('dialog .prog use'); assert.match(await tile.getAttribute('href'), /p-titans$/); await p.locator('dialog input[list]').fill('T-10'); assert.match(await tile.getAttribute('href'), /p-t10$/); await p.locator('dialog').getByRole('button', { name: '닫기' }).click();
  await p.locator('nav.seg').getByRole('link', { name: '동작 사전' }).click(); const moves = p.locator('details.move'); await moves.first().waitFor(); assert.ok(await moves.count() >= 100);
  await p.locator('#mq').fill('쓰러'); assert.equal(await moves.count(), 2); const one = p.locator('details.move', { hasText: 'Thruster' }); await one.locator('summary').click(); await p.getByText('프론트 스쿼트에서 일어나는 힘').waitFor(); assert.match(await one.textContent(), /PEAK500/);
  await p.locator('#mq').fill('zzz'); await p.getByText('찾는 동작이 없습니다').waitFor(); await p.locator('#mq').fill(''); await p.getByRole('button', { name: '코어', exact: true }).click(); await p.getByRole('heading', { name: '17개' }).waitFor();
  assert.deepEqual(errors, []); await done();
});
for (const [width, scheme] of [[360, 'dark'], [390, 'light'], [1200, 'dark']]) test(`배치: ${width}px ${scheme} 모든 화면에 넘침·오류·주입 없음`, O, async () => {
  const { page: p, errors, done } = await open({ width, scheme, data: richFixture() });
  for (const h of ['home', 'records', 'records/cross', 'records/peak', 'records/moves', 'stats', 'challenge', 'perf/lift', 'perf/tempo', 'perf/body', 'perf/peak', 'perf/hyrox', 'settings']) {
    await p.evaluate(x => { location.hash = `#/${x}`; }, h); await p.waitForFunction(x => document.querySelector('#view').children.length && location.hash.endsWith(x), h);
    const r = await p.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, small: [...document.querySelectorAll('button,a,input:not([type=checkbox])')].filter(e => e.offsetParent && !e.closest('.heat,.cal__grid,svg') && Math.max(e.getBoundingClientRect().height, parseFloat(getComputedStyle(e, '::after').minHeight) || 0) < 40 && !e.classList.contains('brand')).map(e => e.outerHTML.slice(0, 80)), out: [...document.querySelectorAll('.view *')].filter(e => !e.closest('.chart,.heat,.scroller') && e.getBoundingClientRect().right > innerWidth + 1).length, img: document.querySelectorAll('.view img').length }));
    assert.deepEqual({ h, ...r }, { h, over: 0, small: [], out: 0, img: 0 });
  }
  await p.evaluate(() => { location.hash = '#/stats'; }); const hit = p.locator('.chart .hit').last(); await hit.scrollIntoViewIfNeeded(); await hit.hover(); assert.match(await p.locator('.tip').textContent(), /회/); await p.getByRole('button', { name: '표로 보기' }).click(); await p.locator('.table').waitFor();
  assert.deepEqual(errors, []); await done();
});
});
