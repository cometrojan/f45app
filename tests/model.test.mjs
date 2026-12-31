import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../js/model.js';
const S = (id, date, time = '', type = 'cardio', x = {}) => ({ id, date, time, type, program: 'P', updatedAt: '1', ...x });

test('날짜 도우미', () => {
  assert.equal(M.weekStart('2026-12-29'), '2026-12-28');
  assert.equal(M.weekStart('2026-12-27'), '2026-12-21');
  assert.equal(M.addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(M.diffDays('2026-12-29', '2027-05-13'), 135);
  assert.equal(M.isDate('2026-02-30'), false);
});
test('누적 출석은 기준일 뒤 기록만 더한다', () => {
  const d = M.emptyData();
  d.sessions = [S('a', '2026-01-01'), S('b', '2026-12-29'), S('c', '2026-12-30')];
  assert.equal(M.totalCount(d), 3);
  d.profile.baseline = { count: 424, date: '2026-12-29' };
  assert.equal(M.totalCount(d), 425);
  // 확인한 시각을 알면 같은 날 그 뒤에 시작한 수업도 더한다. 시간을 모르는 기록은 더하지 않는다.
  d.sessions.push(S('d', '2026-12-29', '12:00'), S('e', '2026-12-29', '20:30'));
  assert.equal(M.totalCount(d), 425);
  d.profile.baseline.time = '14:50';
  assert.equal(M.totalCount(d), 426);
});
test('요일별 유형은 해마다 바뀐 편성을 따른다', () => {
  const week = from => [0, 1, 2, 3, 4, 5, 6].map(i => M.plannedType(M.addDays(from, i))[0]).join('');
  assert.equal(week('2025-12-29'), 'cscshhs');
  assert.equal(week('2026-01-05'), 'hscshhs');
  assert.equal(week('2026-12-28'), 'hscshhs');
  assert.equal(week('2027-01-04'), 'hshshhs');
});
test('회복 창구: 금 19:30 → 토 09:00 경고, 금 06:30 → 토 09:00 통과', () => {
  assert.ok(M.gapWarning([S('a', '2026-12-25', '19:30')], S('b', '2026-12-26', '09:00')));
  assert.equal(M.gapWarning([S('a', '2026-12-25', '06:30')], S('b', '2026-12-26', '09:00')), null);
  const r = M.recovery([S('a', '2026-12-25', '19:30')], new Date(2026, 11, 26, 9, 0));
  assert.equal(r.left / 3600000, 10.5);
});
test('연속 주는 진행 중인 주 때문에 끊기지 않는다', () => {
  const s = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-28'].map((d, i) => S('s' + i, d));
  assert.equal(M.weekStreak(s, '2026-12-29'), 2);
});
test('45일 챌린지 출석 만점은 33점(6주×5 + 3일)', () => {
  const c = M.newChallenge('2026-01-05', 45);
  const all = Array.from({ length: 45 }, (_, i) => S('d' + i, M.addDays('2026-01-05', i)));
  const r = M.scoreChallenge(c, all);
  assert.equal(r.maxAttendance, 33); assert.equal(r.parts.attendance, 33); assert.equal(r.weeks.length, 7);
});
test('챌린지: 하루 1회 인정, 체지방 3점 상한, 음주·초과 감점', () => {
  const c = M.newChallenge('2026-01-05', 45);
  c.body = { startFat: 19, endFat: 15, startMuscle: 29, endMuscle: 29.3 };
  c.log = { '2026-01-05': { mission: 1, diet: 1, alcohol: 2 }, '2026-01-06': { mission: 1, rest: 1, over: 1 }, '2027-01-01': { mission: 1 } };
  const two = [S('a', '2026-01-05', '06:30'), S('b', '2026-01-05', '17:30')];
  const r = M.scoreChallenge(c, two);
  assert.deepEqual(r.parts, { attendance: 1, mission: 1, diet: 0, alcohol: -2, special: 0, fat: 3, muscle: 0.3 });
  assert.equal(r.fatCapped, true); assert.equal(r.total, 3.3);
  c.rules.onePerDay = false;
  assert.equal(M.scoreChallenge(c, two).parts.attendance, 2);
});
test('누적 카운터: 스윙 1,500개', () => {
  const r = M.counterStatus({ target: 1500, entries: [{ n: 100 }, { n: 100 }] }, '2026-01-10', '2026-01-19');
  assert.deepEqual([r.done, r.left, r.perDay], [200, 1300, 130]);
});
test('병합: 최신 수정 우선, 삭제는 유지, 삭제 뒤 수정은 복구', () => {
  const a = M.emptyData(), b = M.emptyData();
  a.sessions = [S('x', '2026-01-01', '', 'cardio', { updatedAt: '2', note: 'new' }), S('y', '2026-01-02')];
  b.sessions = [S('x', '2026-01-01', '', 'cardio', { updatedAt: '1' }), S('z', '2026-01-03', '', 'cardio', { updatedAt: '9' })];
  b.deleted = { y: '5', z: '3' };
  const m = M.merge(a, b);
  assert.deepEqual(m.sessions.map(s => s.id), ['x', 'z']); assert.equal(m.sessions[0].note, 'new');
  assert.deepEqual(M.merge(b, a).sessions.map(s => s.id), ['x', 'z']);
});
test('normalize: 다른 파일은 거절, 깨진 항목은 버린다', () => {
  assert.throws(() => M.normalize({}));
  const r = M.normalize({ app: 'f45log', version: 1, sessions: [S('a', '2026-13-01'), S('b', '2026-01-01', '99:00', 'zzz')] });
  assert.equal(r.dropped, 1); assert.equal(r.data.sessions[0].time, ''); assert.equal(r.data.sessions[0].type, 'strength');
});
test('normalize: 순서가 섞인 파일도 날짜·시간순으로 정렬', () => {
  const r = M.normalize({ app: 'f45log', version: 1, sessions: [S('b', '2026-01-01', '17:30'), S('a', '2026-01-01', '06:30'), S('c', '2025-12-31', '20:30')] });
  assert.deepEqual(r.data.sessions.map(s => s.id), ['c', 'a', 'b']);
});
test('PEAK 500 합계와 템포', () => {
  assert.equal(M.peakTotal({ stations: { bike: 80, devils: 68, ski: 62, shuttle: 62, row: 70 } }), 342);
  assert.deepEqual(M.tempoPhases('3-1-1-0'), [['내리기', 3], ['아래 멈춤', 1], ['올리기', 1]]);
  assert.equal(M.tempoPhases('0-0-0-0'), null); assert.equal(M.tempoPhases('a-1'), null);
});
test('마일스톤: 45·100·…·500, 500을 넘으면 다음 100회까지 6개', () => {
  assert.deepEqual(M.milestones(424).map(x => `${x.n}${x.state[0]}`), ['45d', '100d', '200d', '300d', '400d', '500n']);
  assert.deepEqual(M.milestones(10).map(x => `${x.n}${x.state[0]}`), ['45n', '100l', '200l', '300l', '400l', '500l']);
  assert.deepEqual(M.milestones(500).map(x => `${x.n}${x.state[0]}`), ['100d', '200d', '300d', '400d', '500d', '600n']);
});
test('회복 게이지: 18시간 전 위험, 18~24 주의, 이후 정상', () => {
  const at = h => { const now = new Date(2026, 11, 29, 6, 30); now.setHours(now.getHours() + h); return M.recoveryGauge(M.recovery([S('a', '2026-12-29', '06:30')], now, 24), 24); };
  assert.deepEqual([at(6), at(18), at(23), at(24), at(40)].map(x => x.state), ['danger', 'warn', 'warn', 'ok', 'ok']); assert.equal(at(6).ratio, 0.25);
});
test('체중 대비: 양손 덤벨은 두 개 합, 인바디 체중 우선', () => {
  const d = M.emptyData(), bench = { id: '1', lift: '벤치', weight: 22.5, hands: 2, reps: null };
  assert.equal(M.bodyWeight(d), null); d.profile.bodyWeight = 62; assert.equal(M.bwPct(bench, M.bodyWeight(d).kg), 73);
  d.inbody = [{ date: '2026-12-01', weight: 60 }, { date: '2026-11-01', weight: 70 }]; assert.equal(M.bodyWeight(d).kg, 60);
  assert.equal(M.bestLifts([{ lift: '벤치', weight: 40 }, bench])[0], bench);
});
test('러닝: 시간 해석·페이스·케이던스와 심박 경고', () => {
  assert.equal(M.parseDuration('17:30'), 1050); assert.equal(M.parseDuration('1:02:03'), 3723); assert.equal(M.parseDuration('18'), 1080); assert.equal(M.parseDuration('17:75'), null); assert.equal(M.parseDuration(''), null);
  assert.equal(M.pace({ kind: 'run', distance: 3, seconds: 1050 }), 350); assert.equal(M.pace({ kind: 'swim', distance: 1000, seconds: 1500 }), 150); assert.equal(M.pace({ kind: 'yoga', seconds: 60 }), null);
  const t = { cadence: 180, cadenceMin: 176, hrLow: 124, hrHigh: 144 }, r = { kind: 'run', cadence: 175, hr: 150 };
  assert.equal(M.runWarnings(r, t).length, 2); assert.equal(M.runWarnings({ ...r, cadence: 176, hr: 144 }, t).length, 0); assert.equal(M.runWarnings(r, {}).length, 0);
});
test('HYROX 분담: 두 사람 작업 시간의 합은 스테이션 합과 같다', () => {
  const p = { run: 330, roxzone: 360, stations: { ski: 300 }, split: { ski: 60, wall: 0 } }, r = M.hyroxShare(p), sum = M.hyroxTotal(p) - 330 * 8 - 360;
  assert.ok(Math.abs(r.me + r.partner - sum) <= 1); assert.ok(r.partner > r.me);
});
test('챌린지: 만점까지 남은 체지방', () => {
  const c = M.newChallenge('2026-01-05'); c.body = { startFat: 17.2, endFat: 15, startMuscle: null, endMuscle: null };
  let r = M.scoreChallenge(c, []); assert.deepEqual([r.fatRaw, r.fatLeft, r.parts.fat], [2.2, 0.8, 2.2]);
  c.body.endFat = 13.2; r = M.scoreChallenge(c, []); assert.deepEqual([r.fatRaw, r.fatLeft, r.parts.fat], [4, 0, 3]);
});
test('새 목록(병행 운동·일일 체크)도 병합되고, 옛 백업도 읽힌다', () => {
  const a = M.normalize({ app: 'f45log', version: 1, cross: [{ id: 'c', date: '2026-12-01', kind: 'zzz' }], daily: [{ id: 'day-2026-12-01', date: '2026-12-01', done: ['x', 3], updatedAt: '1' }] }).data, b = M.normalize({ app: 'f45log', version: 1 }).data;
  b.daily = [{ id: 'day-2026-12-01', date: '2026-12-01', done: ['x', 'y'], updatedAt: '2' }];
  assert.equal(a.cross[0].kind, 'other'); assert.deepEqual(a.daily[0].done, ['x']); assert.deepEqual(M.merge(a, b).daily[0].done, ['x', 'y']); assert.equal(M.merge(b, a).cross.length, 1); assert.deepEqual(b.profile.routines, []);
});
test('PEAK500: 티어 경계·완주 시간·셔틀 분리', () => {
  const full = (v, remain) => ({ stations: { bike: v, devils: v, ski: v, shuttle: v, row: v }, remain });
  assert.deepEqual([299, 300, 399, 400, 449, 450, 499, 500].map(total => M.peakScore({ total }).tier), ['Competitor', 'Intermediate', 'Intermediate', 'Advanced', 'Advanced', 'Pro', 'Pro', 'Elite']);
  assert.deepEqual(M.peakScore(full(100, 200)), { points: 500, full: true, remain: 200, tier: 'Elite' }); assert.equal(M.peakScore(full(99, 200)).remain, 0); // 못 채우면 시간은 점수가 아니다
  assert.ok(M.peakCompare(M.peakScore(full(100, 200)), M.peakScore(full(100, 90))) > 0); assert.equal(M.peakNext(M.peakScore({ total: 342 })).left, 58); assert.equal(M.peakNext(M.peakScore({ total: 500 })), null);
  assert.deepEqual([M.shuttleSplit(62), M.shuttleSplit(15), M.shuttleSplit(100)], [{ runs: 20, thrusters: 42 }, { runs: 15, thrusters: 0 }, { runs: 20, thrusters: 80 }]);
  assert.equal(M.peakTotal({ stations: { bike: 100, devils: 78, ski: 91, shuttle: 70, row: 100 } }), 439); // 공식 예시
});
test('PEAK500: 옛 이름에서 부문을 읽고, 부문·규격별로 묶는다', () => {
  assert.deepEqual(['Men Open Single (Classic)', "Men's Double Beginner", 'Mixed Double', 'Women Pairs Open', '우리끼리'].map(name => M.peakKey({ name })), ['men-single|classic', 'men-pair|open', 'mixed-pair|', 'women-pair|open', '이름|우리끼리']);
  const g = M.peakGroups([{ name: 'Men Open Single (Classic)', total: 342, date: '2026-12-29', dateUnknown: true }, { cat: 'men-single', level: 'classic', total: 360, date: '2026-10-01' }, { cat: 'men-single', level: 'classic', total: 350, date: '2026-11-01' }, { cat: 'men-single', level: 'classic', plan: true, total: 400, date: '2027-03-01' }, { cat: 'men-single', level: 'open', total: 390, date: '2026-01-01' }]);
  assert.equal(g.length, 2); assert.deepEqual([g[0].results.map(r => r.total), g[0].best.total, g[0].plan.total, g[0].label], [[350, 360, 342], 360, 400, '남자 싱글 · Classic']);
  assert.equal(M.peakWeak({ stations: { ski: 66, row: 71 } }), null); assert.deepEqual(M.peakWeak({ stations: { bike: 80, devils: 68, ski: 62, shuttle: 62, row: 70 } }), { names: ['스키 에르그', '셔틀 + 쓰러스터'], left: 38 });
  assert.match(M.peakSpec('mixed-pair', 'open'), /남 9kg×2 · 15kg, 여 4kg×2 · 10kg/);
});
test('PEAK500 작전: 에르그 공식과 목표 배분', () => {
  assert.ok(Math.abs(M.ergWatts(81) - 195.3) < 0.1); assert.ok(Math.abs(M.ergCal(M.ergWatts(70)) - 70) < 1e-9); assert.equal(M.mmss(Math.round(M.ergSplit(81))), '2:01');
  const sum = g => Object.values(g).reduce((a, b) => a + b, 0), pair = { bike: 100, devils: 68, ski: 81, shuttle: 65, row: 81 }, one = { bike: 80, devils: 68, ski: 62, shuttle: 62, row: 70 };
  for (const [st, target] of [[pair, 400], [one, 371], [one, 400], [one, 500], [{ bike: 10, devils: 5, ski: 20, shuttle: 12, row: 20 }, 100]]) { const r = M.peakStrategy(st, target); assert.equal(sum(r.goals), target); for (const k in st) assert.ok(r.goals[k] >= st[k] && r.goals[k] <= 100, k); }
  assert.ok(M.peakStrategy(pair, 400).faster < 0.04); assert.ok(M.peakStrategy(one, 400).faster > 0.1);
});
