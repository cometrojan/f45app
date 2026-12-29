import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTable, parseDate, parseTime, toCSV } from '../js/importer.js';
import { TYPES, coachesOf, countCoaches, emptyData, mergeExternal, normalize } from '../js/model.js';
test('엑셀 양식 그대로 붙여넣기', () => {
  const t = 'No\tDate\tDay\tTime\tProgram\tPhase\tType\tComments\n290\t2026.2.25\t수\t18:30\tTRIPLE DOUBLE\t\t유산소\t\n291\t2026-02-26\t목\t오후 5:30\tFifty\t\t\t더블\n합계\t\t\t\t';
  const { rows, bad } = parseTable(t, 's');
  assert.equal(bad, 1);
  assert.deepEqual(rows.map(r => [r.date, r.time, r.program, r.type, r.typeSource, r.note]), [['2026-02-25', '18:30', 'TRIPLE DOUBLE', 'cardio', 'record', ''], ['2026-02-26', '17:30', 'Fifty', 'strength', 'weekday', '더블']]);
  const d = emptyData(), once = mergeExternal(d, rows), twice = mergeExternal(once.data, parseTable(t, 's').rows);
  assert.equal(once.added, 2); assert.equal(twice.added, 0);
});
test('날짜·시간 표기', () => {
  assert.equal(parseDate('2026년 3월 1일'), '2026-03-01'); assert.equal(parseDate('2026.2.30'), ''); assert.equal(parseDate('3/1'), '');
  assert.equal(parseTime('오전 12:00'), '00:00'); assert.equal(parseTime('7:30 PM'), '19:30'); assert.equal(parseTime('25:00'), '');
});
test('CSV 내보내기: 따옴표와 수식 무력화, 다시 읽기', () => {
  const csv = toCSV([{ date: '2026-01-01', time: '10:00', program: '=1+1', type: 'hybrid', note: 'a,"b"' }], TYPES);
  assert.match(csv, /'=1\+1/);
  const { rows } = parseTable(csv, 's'); assert.equal(rows[0].note, 'a,"b"'); assert.equal(rows[0].type, 'hybrid');
});
test('시간이 빈 기록도 다시 가져올 때 중복되지 않는다', () => {
  const S = (id, date, time, program) => ({ id, date, time, program, type: 'cardio', note: '', updatedAt: '1' }), d = emptyData();
  d.sessions = [S('a', '2025-09-13', '', 'NOHO'), S('b', '2025-09-13', '', 'NOHO'), S('c', '2025-07-09', '', ''), S('e', '2025-08-04', '', 'Pipeline')];
  const csv = parseTable(toCSV(d.sessions, TYPES), '2').rows, one = mergeExternal(d, csv); assert.deepEqual([one.added, one.linked, one.data.sessions.length], [0, 4, 4]);
  const two = mergeExternal(one.data, csv); assert.deepEqual([two.added, two.linked, two.data.sessions.length], [0, 0, 4]);
  assert.equal(mergeExternal(emptyData(), csv).added, 4); // 하루 두 번은 두 건 그대로
  const timed = mergeExternal(d, [S('g', '2025-08-04', '19:30', 'pipeline'), S('h', '2025-08-04', '06:30', 'Pipeline')]); assert.deepEqual([timed.linked, timed.added], [1, 1]); assert.equal(timed.data.sessions.find(x => x.id === 'e').time, '19:30');
});
test('코치: 여러 표기 나누기, 횟수, CSV 왕복, 기존 기록에 채우기', () => {
  assert.deepEqual(coachesOf({ coach: ' Ann, Bob / Ann&Cho ' }), ['Ann', 'Bob', 'Cho']); assert.deepEqual(coachesOf({}), []);
  assert.deepEqual(countCoaches([{ coach: 'Ann, Bob' }, { coach: 'Bob' }, {}]), [['Bob', 2], ['Ann', 1]]);
  const s = { id: 'a', date: '2026-01-01', time: '10:00', program: 'X', type: 'hybrid', note: '', coach: 'Ann, Bob', updatedAt: '1' }, { rows } = parseTable(toCSV([s], TYPES), '2'); assert.equal(rows[0].coach, 'Ann, Bob');
  const old = emptyData(); old.sessions = [{ ...s, coach: '' }]; const m = mergeExternal(old, rows); assert.deepEqual([m.added, m.data.sessions[0].coach], [0, 'Ann, Bob']);
  assert.equal(normalize({ ...emptyData(), sessions: [{ ...s, coach: 'Ann /Ann' }] }).data.sessions[0].coach, 'Ann');
});
test('유형은 하이브리드·근력·유산소 셋이고 예전 이름도 읽는다', () => {
  assert.deepEqual(Object.values(TYPES).sort(), ['근력', '유산소', '하이브리드']);
  const { rows } = parseTable('Date\tTime\tProgram\tType\n2026-01-01\t10:00\tA\t복합\n2026-01-02\t10:00\tB\t하이브리드\n2026-01-03\t10:00\tC\tHybrid', 's'); assert.deepEqual(rows.map(r => r.type), ['hybrid', 'hybrid', 'hybrid']);
});
