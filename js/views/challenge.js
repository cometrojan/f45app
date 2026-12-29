import * as M from '../model.js';
import * as store from '../store.js';
import { h, bar, btn, chips, confirmSheet, empty, field, fmtDate, icon, iconBtn, input, notice, num, numInput, section, sheet, stepper, toast, toggle } from '../ui.js';

export const title = '챌린지';
const st = { id: null, day: null };
const save = c => store.put('challenges', c);

export function render(_, redraw) {
  const d = store.get(), today = M.toKey(new Date()), list = [...d.challenges].sort((a, b) => (a.start < b.start ? 1 : -1)), past = d.profile.history || [];
  const history = past.length > 0 && section('지난 성적', null, h('div', { class: 'card' }, past.map(t => h('div', { class: 'row' }, icon('trophy'), h('span', {}, t)))));
  if (!list.length) return [empty('진행 중인 챌린지가 없습니다. 시작일만 정하면 점수를 자동으로 계산합니다.', btn('챌린지 만들기', () => edit(null), 'btn--primary', 'plus')), history];
  const c = list.find(x => x.id === st.id) || list[0], r = M.scoreChallenge(c, d.sessions), end = M.challengeEnd(c), R = c.rules;
  if (!st.day || st.id !== c.id) st.day = today < c.start ? c.start : today > end ? end : today;
  st.id = c.id;
  const day = st.day, log = c.log[day] || {}, setLog = p => save({ ...c, log: { ...c.log, [day]: { ...log, ...p } } });
  const n = M.diffDays(c.start, today) + 1, elapsed = Math.min(c.days, Math.max(0, n));
  const fatScale = Math.max(R.fatCap * 4 / 3, r.fatRaw); // 만점 너머까지 그려야 눈금이 상한선으로 읽힌다
  const line = (label, v, max, extra) => h('div', { class: 'score' }, h('span', {}, label), max ? bar(v / max) : h('span', { class: 'hint' }, extra || ''), h('b', {}, max ? `${v}/${max}` : String(v)));

  return [
    list.length > 1 && chips(list.map(x => [x.id, x.name]), c.id, v => { st.id = v; st.day = null; redraw(); }),
    h('div', { class: 'card card--hero' }, h('div', { class: 'card__label' }, h('span', {}, c.name), h('span', {}, n < 1 ? `${1 - n}일 뒤 시작` : n > c.days ? '종료' : `${n}일차 / ${c.days}일`)),
      h('div', { class: 'card__value' }, String(r.total), h('span', { class: 'stat__unit' }, '점')), bar(elapsed / c.days), h('div', { class: 'card__sub' }, `${fmtDate(c.start)} ~ ${fmtDate(end)}`)),
    section('점수', h('button', { type: 'button', class: 'linkbtn', onclick: () => edit(c) }, '규칙·정보 수정'), h('div', { class: 'card' },
      line('출석', r.parts.attendance, r.maxAttendance), line('미션', r.parts.mission, c.days * R.missionPoint), line('식단', r.parts.diet, null, '초과 감점 포함'), line('음주', r.parts.alcohol, null, '감점'),
      line('스페셜', r.parts.special, null, `${c.specials.length}회 참여`), h('div', { class: 'score' }, h('span', {}, '체지방'), R.fatCap > 0 ? bar(r.fatRaw / fatScale, null, R.fatCap / fatScale) : h('span'), h('b', {}, `${r.parts.fat}/${R.fatCap}`)), line('골격근', r.parts.muscle, null, `1kg당 ${R.musclePointPerKg}점`)),
      R.fatCap > 0 && (r.fatLeft > 0 ? h('p', { class: 'hint' }, `체지방은 ${r.fatLeft}%p 더 줄이면 만점(${R.fatCap}점)입니다. 눈금을 넘긴 감량은 점수가 없으니 그 뒤로는 골격근량에 집중하세요.`) : notice('ok', icon('check'), h('span', {}, `체지방 점수는 만점(${R.fatCap}점)입니다. 남은 기간은 골격근량에 집중하세요.`)))),
    section('주차별 출석', h('span', {}, R.onePerDay ? '하루 1회 인정' : '더블 모두 인정'), h('div', { class: 'weeks' }, r.weeks.map((w, i) => h('div', { class: 'wk', 'data-full': w.points >= w.cap, 'data-now': today >= w.from && today <= w.to }, `${i + 1}주`, h('b', {}, `${w.points}/${w.cap}`), w.count > w.cap ? `실제 ${w.count}` : '\u00a0')))),
    section('일일 체크', null, h('div', { class: 'card' },
      h('div', { class: 'row between' }, iconBtn('left', '전날', () => { if (day > c.start) { st.day = M.addDays(day, -1); redraw(); } }), h('b', {}, `${fmtDate(day)} (${M.DOW[M.dowIndex(day)]})${day === today ? ' · 오늘' : ''}`), iconBtn('right', '다음 날', () => { if (day < end) { st.day = M.addDays(day, 1); redraw(); } })),
      toggle('휴식일', !!log.rest, v => setLog({ rest: v ? 1 : 0 }), '미션 점수에서 제외'), !log.rest && toggle('일일 미션', !!log.mission, v => setLog({ mission: v ? 1 : 0 })),
      toggle('식단 인증', !!log.diet, v => setLog({ diet: v ? 1 : 0 })), toggle('목표 열량 초과', !!log.over, v => setLog({ over: v ? 1 : 0 }), `-${R.overPenalty}점`),
      h('div', { class: 'row between' }, h('span', {}, '음주 감점'), stepper(log.alcohol || 0, { max: 2, label: '음주 감점', fmt: v => (v ? `-${v}` : '0') }, v => setLog({ alcohol: v }))))),
    section('누적 미션', btn('추가', () => addCounter(c), '', 'plus'), c.counters.length ? c.counters.map(k => counterCard(c, k, today, end)) : h('p', { class: 'hint' }, '예: 16kg 케틀벨 스윙 1,500개, 밴드 풀업 500개')),
    section('스페셜 세션', btn('추가', () => addSpecial(c, day), '', 'plus'), c.specials.length ? h('ul', { class: 'list' }, c.specials.map((x, i) => h('li', { class: 'item' }, h('span', { class: 'item__main' }, h('span', { class: 'item__title' }, x.name), h('span', { class: 'item__meta' }, fmtDate(x.date))), iconBtn('trash', `${x.name} 삭제`, () => save({ ...c, specials: c.specials.filter((_, j) => j !== i) }))))) : h('p', { class: 'hint' }, `회당 ${R.specialPoint}점 (등산, 크로스핏, 플라이오메트릭 등)`)),
    section('인바디 시작 → 현재', btn('입력', () => editBody(c), '', 'edit'), h('div', { class: 'grid-2' }, pair('체지방률', c.body.startFat, c.body.endFat, '%'), pair('골격근량', c.body.startMuscle, c.body.endMuscle, 'kg'))),
    history, btn('새 챌린지', () => edit(null), '', 'plus'),
  ];
}
const pair = (label, a, b, u) => h('div', { class: 'card' }, h('div', { class: 'card__label' }, label), h('div', { class: 'item__title' }, `${a ?? '–'} → ${b ?? '–'} ${u}`), a != null && b != null && h('div', { class: 'card__sub' }, `${b - a > 0 ? '+' : ''}${Math.round((b - a) * 10) / 10}${u === '%' ? '%p' : u}`));

function counterCard(c, k, today, end) {
  const s = M.counterStatus(k, today, end), add = n => { if (Number.isFinite(n) && n) save({ ...c, counters: c.counters.map(x => (x.id === k.id ? { ...x, entries: [...x.entries, { date: today, n }] } : x)) }); };
  const own = numInput('', { inputmode: 'numeric', step: 1, placeholder: '직접 입력', 'aria-label': `${k.name} 횟수` });
  return h('div', { class: 'card' }, h('div', { class: 'row' }, h('b', { class: 'grow' }, k.name), k.entries.length > 0 && btn('되돌리기', () => save({ ...c, counters: c.counters.map(x => (x.id === k.id ? { ...x, entries: x.entries.slice(0, -1) } : x)) }), 'btn--ghost'),
    iconBtn('trash', `${k.name} 삭제`, () => confirmSheet('누적 미션 삭제', `${k.name} 기록 ${s.done.toLocaleString()}${k.unit}을 지울까요?`, '삭제', () => save({ ...c, counters: c.counters.filter(x => x.id !== k.id) })))),
    h('div', { class: 'card__value' }, s.done.toLocaleString(), h('span', { class: 'stat__unit' }, `/ ${k.target.toLocaleString()}${k.unit}`)), bar(s.ratio),
    h('div', { class: 'card__sub' }, s.left ? (s.perDay ? `남은 ${s.daysLeft}일 동안 하루 ${s.perDay}${k.unit}` : `${s.left}${k.unit} 남음`) : '목표 달성!'),
    h('div', { class: 'row' }, btn(`+${k.step}`, () => add(k.step), 'btn--primary'), h('div', { class: 'grow' }, own), btn('더하기', () => add(num(own)))));
}
function addCounter(c) {
  const name = input({ placeholder: '16kg 케틀벨 스윙', maxlength: 40 }), target = numInput(1500, { step: 1 }), unit = input({ value: '개', maxlength: 6 }), step = numInput(25, { step: 1 });
  sheet('누적 미션 추가', () => [field('이름', name), h('div', { class: 'grid-2' }, field('목표', target), field('단위', unit)), field('한 번에 더할 수', step, '예: 하루 25회 × 4세트면 25')], close => [btn('추가', () => {
    if (!name.value.trim() || !(num(target) > 0) || !(num(step) > 0)) { toast('이름, 목표, 횟수를 확인해 주세요'); return; }
    save({ ...c, counters: [...c.counters, { id: M.uid('ct'), name: name.value.trim(), target: num(target), unit: unit.value.trim(), step: num(step), entries: [] }] }); close();
  }, 'btn--primary')]);
}
function addSpecial(c, day) {
  const name = input({ placeholder: '등산', maxlength: 40 }), date = input({ type: 'date', value: day, min: c.start, max: M.challengeEnd(c) });
  sheet('스페셜 세션', () => [field('이름', name), field('날짜', date)], close => [btn('추가', () => { if (!name.value.trim() || !M.isDate(date.value)) { toast('이름과 날짜를 확인해 주세요'); return; } save({ ...c, specials: [...c.specials, { name: name.value.trim(), date: date.value }] }); close(); }, 'btn--primary')]);
}
function editBody(c) {
  const b = c.body, f = { startFat: numInput(b.startFat), endFat: numInput(b.endFat), startMuscle: numInput(b.startMuscle), endMuscle: numInput(b.endMuscle) };
  sheet('인바디 전·후', () => [h('div', { class: 'grid-2' }, field('시작 체지방률 (%)', f.startFat), field('현재(종료) 체지방률 (%)', f.endFat), field('시작 골격근량 (kg)', f.startMuscle), field('현재(종료) 골격근량 (kg)', f.endMuscle))], close => [btn('저장', () => { save({ ...c, body: Object.fromEntries(Object.entries(f).map(([k, e]) => [k, num(e)])) }); close(); }, 'btn--primary')]);
}
function edit(c) {
  const base = c || M.newChallenge(M.addDays(M.weekStart(M.toKey(new Date())), 7)), R = { ...base.rules };
  const name = input({ value: base.name, maxlength: 40 }), start = input({ type: 'date', value: base.start }), days = numInput(base.days, { step: 1, min: 7, max: 120 });
  const nums = [['weeklyCap', '주 출석 상한'], ['missionPoint', '미션 (일)'], ['dietPoint', '식단 인증 (일)'], ['overPenalty', '열량 초과 감점'], ['specialPoint', '스페셜 (회)'], ['fatCap', '체지방 만점'], ['fatPointPerPct', '체지방 1%p당'], ['musclePointPerKg', '골격근 1kg당']].map(([k, l]) => [k, l, numInput(R[k])]);
  sheet(c ? '챌린지 수정' : '새 챌린지', () => [field('이름', name), h('div', { class: 'grid-2' }, field('시작일', start), field('기간 (일)', days, '45일 = 6주 + 3일')), toggle('하루 1회만 인정', R.onePerDay, v => { R.onePerDay = v; }, '더블 세션을 1점으로 계산'),
    h('div', { class: 'grid-2' }, nums.map(([, l, e]) => field(l, e))), notice('', icon('shield'), h('span', {}, '더블 인정 여부, 열량 초과 감점, 골격근 배점은 지점 공지와 맞는지 확인하고 고쳐 주세요.'))],
  close => [c && btn('삭제', () => { close(); confirmSheet('챌린지 삭제', `${c.name}의 점수 기록을 모두 지울까요? 출석 기록은 남습니다.`, '삭제', () => { st.id = null; store.remove('challenges', c.id); }); }, 'btn--danger'), btn('저장', () => {
    const bad = nums.some(([, , e]) => !(num(e) >= 0));
    if (!name.value.trim() || !M.isDate(start.value) || !(num(days) >= 7 && num(days) <= 120) || bad) { toast('이름, 시작일, 기간(7~120일), 배점을 확인해 주세요'); return; }
    for (const [k, , e] of nums) R[k] = num(e);
    save({ ...base, name: name.value.trim(), start: start.value, days: Math.round(num(days)), rules: R }); st.id = base.id; st.day = null; close();
  }, 'btn--primary')]);
}
