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
