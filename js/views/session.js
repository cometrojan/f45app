// 출석 추가·편집 시트. 여러 화면에서 함께 쓴다.
import * as M from '../model.js';
import * as store from '../store.js';
import { h, btn, chips, confirmSheet, field, fmtDate, icon, input, notice, prog, seg, sheet, toast } from '../ui.js';

const STUDIO_TIMES = ['06:30', '07:30', '09:00', '10:00', '11:00', '12:00', '17:30', '18:30', '19:30', '20:30'];
const mins = t => { const [a, b] = t.split(':').map(Number); return a * 60 + b; };
/** 자주 간 시간대를 우선하되, 기록이 적으면 기본 시간표를 쓴다. */
function timeOptions(sessions) {
  const top = M.countBy(sessions, s => s.time).filter(x => x[1] > 1).slice(0, 10).map(x => x[0]);
  return (top.length >= 5 ? top : STUDIO_TIMES).slice().sort();
}
export function guessProgram(sessions, date) {
  const from = M.addDays(date, -28), d = M.dowIndex(date);
  return [...sessions].reverse().find(s => s.date < date && s.date >= from && M.dowIndex(s.date) === d && s.program)?.program || '';
}
export function typeFor(sessions, program, date) {
  const same = program && sessions.filter(s => s.program.toLowerCase() === program.toLowerCase());
  return same?.length ? M.countBy(same, s => s.type)[0][0] : M.plannedType(date);
}

export function editSession(rec, today = M.toKey(new Date())) {
  const { sessions, profile } = store.get(), isNew = !rec?.id, date0 = rec?.date || today;
  const now = new Date(), nowMin = now.getHours() * 60 + now.getMinutes(), times = timeOptions(sessions);
  const slot = isNew && date0 === today ? times.filter(t => mins(t) <= nowMin + 20).pop() || times[0] : '';
  const f = { program: '', note: '', coach: '', time: slot, ...rec, date: date0 };
  if (isNew && !f.program) f.program = guessProgram(sessions, f.date);
  let type = rec?.type || typeFor(sessions, f.program, f.date), typeTouched = !isNew;

  const warn = h('div', { 'aria-live': 'polite' }), typeBox = h('div'), chipBox = h('div'), tile = h('span', { class: 'progline__tile' });
  const date = input({ type: 'date', value: f.date, required: true, onchange: () => { autoType(); check(); } });
  const time = input({ type: 'time', value: f.time, onchange: () => { drawChips(); check(); } });
  const program = input({ value: f.program, list: 'programs', maxlength: 60, autocomplete: 'off', placeholder: '예: Titans', oninput: autoType });
  const note = h('textarea', { class: 'input', maxlength: 500, placeholder: '무게, 컨디션, 파트너…' }); note.value = f.note;
  // 자주 만나는 코치는 눌러서 넣고 뺀다. 최근 1년 기록에서 고른다.
  const recent = M.countCoaches(sessions.filter(s => s.date >= M.addDays(today, -365))).slice(0, 10).map(x => x[0]), coachBox = h('div', { class: 'chips' });
  const coach = input({ value: f.coach || '', maxlength: 80, autocomplete: 'off', placeholder: '두 명이면 쉼표로', oninput: () => drawCoach() });
  function drawCoach() { const on = M.coachesOf({ coach: coach.value }); coachBox.replaceChildren(...recent.map(c => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(on.includes(c)), onclick: () => { coach.value = (on.includes(c) ? on.filter(x => x !== c) : [...on, c]).join(', '); drawCoach(); } }, c))); }
  drawCoach();
  const drawTile = () => tile.replaceChildren(prog(program.value, type));
  const drawType = () => { typeBox.replaceChildren(seg(Object.entries(M.TYPES), type, v => { type = v; typeTouched = true; drawTile(); }, '유형')); drawTile(); };
  const drawChips = () => chipBox.replaceChildren(chips(times.map(t => [t, t]), time.value, v => { time.value = v; drawChips(); check(); }));
  function autoType() { if (!typeTouched && M.isDate(date.value)) { type = typeFor(sessions, program.value.trim(), date.value); drawType(); } else drawTile(); }
  function check() {
    const g = M.isDate(date.value) && M.gapWarning(sessions, { id: rec?.id, date: date.value, time: time.value }, profile.recoveryHours);
    warn.replaceChildren(...(g ? [notice('warn', icon('clock'), h('span', {}, `${fmtDate(g.session.date)} ${g.session.time} 세션과 ${Math.round(g.gap * 10) / 10}시간 간격입니다. 회복 기준은 ${profile.recoveryHours}시간입니다.`))] : []));
  }
  drawType(); drawChips(); check();

  sheet(isNew ? '출석 기록' : '기록 편집', () => [
    h('div', { class: 'grid-2' }, field('날짜', date), field('시간', time)), chipBox, warn,
    h('div', { class: 'progline' }, tile, field('프로그램', program)), h('datalist', { id: 'programs' }, M.countBy(sessions, s => s.program).slice(0, 80).map(([v]) => h('option', { value: v }))),
    h('div', { class: 'field' }, h('span', { class: 'field__label' }, '유형'), typeBox), field('코치', coach), recent.length > 0 && coachBox, field('메모', note),
  ], close => [
    !isNew && btn('삭제', () => { close(); confirmSheet('기록 삭제', `${fmtDate(rec.date, true)} ${rec.time} ${rec.program} 기록을 지울까요?`, '삭제', () => { store.remove('sessions', rec.id); toast('삭제했습니다', ['되돌리기', () => store.put('sessions', rec)]); }); }, 'btn--danger', 'trash'),
    btn('저장', () => {
      if (!M.isDate(date.value)) { toast('날짜를 확인해 주세요'); return; }
      store.put('sessions', { source: 'manual', phase: '', ...rec, id: rec?.id || M.uid('s'), date: date.value, time: time.value, program: program.value.trim(), type, typeSource: typeTouched ? 'record' : 'program', dateEstimated: false, timeEstimated: !!rec?.timeEstimated && date.value === rec.date && time.value === rec.time, programUnsure: false, coach: M.coachesOf({ coach: coach.value }).join(', '), note: note.value.trim() });
      close(); toast(isNew ? `출석 완료! 누적 ${M.totalCount(store.get())}회` : '저장했습니다');
    }, 'btn--primary', 'check'),
  ]);
}
