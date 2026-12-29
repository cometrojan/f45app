import * as M from '../model.js';
import * as store from '../store.js';
import { trend } from '../charts.js';
import { h, btn, confirmSheet, empty, field, fmtDate, icon, input, num, numInput, section, seg, sheet, split, stat, stepper, toast, toggle } from '../ui.js';

export const title = '퍼포먼스';
const PHASE = { 준비: 'ready', 내리기: 'down', 올리기: 'up' };
const TABS = [['lift', '근력'], ['tempo', '템포'], ['body', '인바디'], ['peak', 'PEAK'], ['hyrox', 'HYROX']];
const when = r => (r.dateUnknown ? '날짜 미상' : fmtDate(r.date, true));
const today = () => M.toKey(new Date());

export function render([tab = 'lift'], redraw) {
  const nav = h('nav', { class: 'seg', 'aria-label': '퍼포먼스 메뉴' }, TABS.map(([k, t]) => h('a', { class: 'seg__opt', href: `#/perf/${k}`, 'aria-pressed': String(k === tab), 'aria-current': k === tab ? 'page' : null }, t)));
  return [nav, ({ lift, tempo, body, peak, hyrox }[tab] || lift)(redraw)];
}
const delBtn = (list, rec, label) => rec && btn('삭제', e => { e.target.closest('dialog').close(); confirmSheet('삭제', `${label} 기록을 지울까요?`, '삭제', () => store.remove(list, rec.id)); }, 'btn--danger');

function lift() {
  const all = [...store.get().strength].sort((a, b) => (a.date < b.date ? 1 : -1)), best = M.bestLifts(all), bw = M.bodyWeight(store.get());
  const row = (r, _, top) => h('li', {}, h('button', { type: 'button', class: 'item', onclick: () => editLift(r) }, h('span', { class: 'item__main' }, h('span', { class: 'item__title' }, r.lift, bw && top === best && h('span', { class: 'badge badge--bw' }, `체중 ${M.bwPct(r, bw.kg)}%`)), h('span', { class: 'item__meta' }, h('span', {}, when(r)), r.sets && h('span', {}, `${r.sets}세트`), r.rir != null && h('span', {}, `RIR ${r.rir}`), r.tempo && h('span', {}, `템포 ${r.tempo}`), r.note)), h('span', { class: 'item__side' }, `${r.weight}kg${r.hands === 2 ? '×2' : ''}${r.reps ? ` · ${r.reps}회` : ''}`)));
  return [btn('근력 기록 추가', () => editLift(null), 'btn--primary big', 'plus'), all.length ? [section('종목별 최고', bw && h('span', {}, `체중 ${bw.kg}kg${bw.date ? '' : ' (설정값)'}`), h('ul', { class: 'list' }, best.map(row))), section('전체 기록', null, h('ul', { class: 'list' }, all.slice(0, 60).map(row)))] : empty('근력 기록이 없습니다.')];
}
function editLift(r) {
  const prev = store.get().strength, v = r || { lift: '', weight: null, reps: null, sets: null, rir: 1, tempo: '3-1-1-0', date: today(), note: '' };
  let hands = v.hands === 2 ? 2 : 1;
  const name = input({ value: v.lift, list: 'lifts', maxlength: 40, placeholder: '덤벨 벤치프레스' }), w = numInput(v.weight, { min: 0 }), reps = numInput(v.reps, { step: 1, min: 0 }), sets = numInput(v.sets, { step: 1, min: 0 }), rir = numInput(v.rir, { step: 1, min: 0, max: 10 }), tp = input({ value: v.tempo || '', placeholder: '3-1-1-0' }), date = input({ type: 'date', value: v.date }), note = input({ value: v.note || '', maxlength: 200 });
  sheet(r ? '근력 기록 편집' : '근력 기록', () => [field('종목', name), h('datalist', { id: 'lifts' }, [...new Set(prev.map(x => x.lift))].map(x => h('option', { value: x }))), h('div', { class: 'grid-2' }, field('무게 (kg)', w), field('횟수', reps), field('세트', sets), field('RIR', rir, '남은 반복 수'), field('템포', tp), field('날짜', date)), toggle('양손 덤벨·케틀벨', hands === 2, x => { hands = x ? 2 : 1; }, '한 개 무게를 적으면 두 개로 계산'), field('메모', note)], close => [delBtn('strength', r, v.lift), btn('저장', () => {
    if (!name.value.trim() || !(num(w) > 0) || !M.isDate(date.value)) { toast('종목, 무게, 날짜를 확인해 주세요'); return; }
    if (tp.value.trim() && !M.tempoPhases(tp.value.trim())) { toast('템포는 3-1-1-0 형식으로 적어 주세요'); return; }
    const top = M.bestLifts(prev).find(x => x.lift === name.value.trim()), load = { weight: num(w), hands }, pr = !r && top && M.loadOf(load) > M.loadOf(top);
    store.put('strength', { ...v, id: r?.id || M.uid('l'), lift: name.value.trim(), ...load, reps: num(reps), sets: num(sets), rir: num(rir), tempo: tp.value.trim(), date: date.value, dateUnknown: !!r?.dateUnknown && date.value === r.date, note: note.value.trim() }); close(); toast(pr ? `신기록! ${M.loadOf(top)} → ${M.loadOf(load)}kg` : '저장했습니다');
  }, 'btn--primary')]);
}

// ── 템포 타이머 ──
const T = { tempo: '3-1-1-0', reps: 8, timer: null, audio: null, lock: null };
export const timerOn = () => !!T.timer;
export function stopTimer() { clearInterval(T.timer); T.timer = null; T.lock?.release().catch(() => {}); T.lock = null; }
function beep(f, ms = 90) { try { T.audio ??= new AudioContext(); const o = T.audio.createOscillator(), g = T.audio.createGain(); o.frequency.value = f; g.gain.value = 0.15; o.connect(g).connect(T.audio.destination); o.start(); o.stop(T.audio.currentTime + ms / 1000); } catch { /* 소리를 못 내도 타이머는 돈다 */ } }
function tempo() {
  const phase = h('div', { class: 'timer__phase' }, '준비'), count = h('div', { class: 'timer__count' }, '0'), info = h('div', { class: 'card__sub' }), ring = h('div', { class: 'timer__ring' }, phase, count);
  const go = btn('시작', () => (T.timer ? halt('정지') : start()), 'btn--primary big', 'play'), tp = input({ value: T.tempo, 'aria-label': '템포', onchange: e => { if (M.tempoPhases(e.target.value.trim())) T.tempo = e.target.value.trim(); else { e.target.value = T.tempo; toast('템포는 3-1-1-0 형식으로 적어 주세요'); } desc(); } });
  const desc = () => { const p = M.tempoPhases(T.tempo), sec = p.reduce((n, x) => n + x[1], 0); info.textContent = `${p.map(([k, n]) => `${k} ${n}초`).join(' · ')} — 1회 ${sec}초, ${T.reps}회 ${sec * T.reps}초`; };
  const setBtn = on => go.replaceChildren(icon(on ? 'pause' : 'play'), on ? '정지' : '시작');
  function halt(msg) { stopTimer(); phase.textContent = msg; ring.removeAttribute('data-run'); ring.removeAttribute('data-phase'); setBtn(false); }
  function start() {
    const ps = M.tempoPhases(T.tempo), steps = [['준비', 3, 0]];
    for (let r = 1; r <= T.reps; r++) for (const [k, n] of ps) steps.push([k, n, r]);
    let i = -1, until = performance.now(), shown = '';
    ring.dataset.run = ''; setBtn(true);
    navigator.wakeLock?.request('screen').then(l => { T.timer ? (T.lock = l) : l.release(); }).catch(() => {});
    const tick = () => {
      const now = performance.now();
      while (now >= until) {
        if (++i >= steps.length) { halt('완료'); count.textContent = String(T.reps); beep(990, 400); navigator.vibrate?.([80, 60, 160]); return; }
        until += steps[i][1] * 1000; ring.dataset.phase = PHASE[steps[i][0]] || 'hold'; phase.textContent = steps[i][2] ? `${steps[i][2]}/${T.reps} ${steps[i][0]}` : steps[i][0]; beep(steps[i][0] === '올리기' ? 880 : 520); if (steps[i][0] === '올리기') navigator.vibrate?.(60); shown = '';
      }
      const left = String(Math.ceil((until - now) / 1000)); if (left !== shown) { count.textContent = left; shown = left; }
    };
    T.timer = setInterval(tick, 50); tick();
  }
  desc();
  return [h('div', { class: 'timer' }, ring, info), go, h('div', { class: 'card' }, field('템포 (내리기-멈춤-올리기-멈춤)', tp), h('div', { class: 'row between' }, h('span', {}, '반복 횟수'), stepper(T.reps, { min: 1, max: 30, label: '반복 횟수' }, v => { T.reps = v; desc(); })))];
}

// ── 인바디 ──
const BODY = [['weight', '체중', 'kg'], ['muscle', '골격근량', 'kg'], ['fatPct', '체지방률', '%'], ['score', '인바디 점수', '점']];
function body() {
  const { inbody, profile: { goals } } = store.get(), all = [...inbody].sort((a, b) => (a.date < b.date ? -1 : 1)), last = all[all.length - 1];
  const targets = BODY.filter(([k]) => goals[k] != null);
  return [btn('인바디 기록 추가', () => editBody(null), 'btn--primary big', 'plus'),
    targets.length > 0 && h('div', { class: 'grid-2' }, targets.map(([k, l, u]) => h('div', { class: 'card' }, stat(goals[k], u, `목표 ${l}`), last?.[k] != null && h('div', { class: 'card__sub' }, `현재 ${last[k]}${u}`)))),
    all.length ? [BODY.map(([k, l, u]) => { const pts = all.filter(r => r[k] != null).map(r => ({ date: r.date, v: r[k] })); return pts.length > 0 && section(l, null, h('div', { class: 'card' }, trend(pts, { goal: goals[k], unit: u, label: l }))); }),
      section('측정 기록', null, h('ul', { class: 'list' }, [...all].reverse().map(r => h('li', {}, h('button', { type: 'button', class: 'item', onclick: () => editBody(r) }, h('span', { class: 'item__main' }, h('span', { class: 'item__title' }, when(r)), h('span', { class: 'item__meta' }, BODY.filter(([k]) => r[k] != null).map(([k, l, u]) => h('span', {}, `${l} ${r[k]}${u}`)))))))))] : empty('인바디 측정값을 넣으면 추이를 그려 드립니다.')];
}
function editBody(r) {
  const f = BODY.map(([k, l, u]) => [k, `${l} (${u})`, numInput(r?.[k], { min: 0 })]), date = input({ type: 'date', value: r?.date || today() });
  sheet('인바디 기록', () => [field('측정일', date), h('div', { class: 'grid-2' }, f.map(([, l, e]) => field(l, e)))], close => [delBtn('inbody', r, '인바디'), btn('저장', () => {
    const v = Object.fromEntries(f.map(([k, , e]) => [k, num(e)])); if (!M.isDate(date.value) || Object.values(v).every(x => x == null)) { toast('측정일과 값을 하나 이상 넣어 주세요'); return; }
    store.put('inbody', { ...r, ...v, id: r?.id || M.uid('b'), date: date.value }); close();
  }, 'btn--primary')]);
}

// ── PEAK 500 ──
function peak() {
  const all = [...store.get().peak].sort((a, b) => M.peakTotal(b) - M.peakTotal(a));
  return [btn('PEAK 500 기록·목표 추가', () => editPeak(null), 'btn--primary big', 'plus'), all.length ? all.map(r => h('div', { class: 'card' },
    h('div', { class: 'card__label' }, h('span', {}, r.name), h('span', {}, r.plan ? '목표' : when(r))), h('div', { class: 'card__value' }, String(M.peakTotal(r)), h('span', { class: 'stat__unit' }, '점')), r.note && h('div', { class: 'card__sub' }, r.note),
    h('table', { class: 'table' }, h('tbody', {}, M.PEAK_STATIONS.filter(([k]) => r.stations?.[k] != null).map(([k, l, u]) => h('tr', {}, h('td', {}, l), h('td', {}, h('b', {}, String(r.stations[k])), ` ${u}`))))), btn('편집', () => editPeak(r), '', 'edit'))) : empty('PEAK 500 기록이 없습니다.')];
}
function editPeak(r) {
  const name = input({ value: r?.name || '', placeholder: 'Men Open Single', maxlength: 40 }), date = input({ type: 'date', value: r?.date || today() }), sum = h('b', { 'aria-live': 'polite' }), note = input({ value: r?.note || '', maxlength: 200 }), f = M.PEAK_STATIONS.map(([k, l, u]) => [k, `${l} (${u})`, numInput(r?.stations?.[k], { min: 0, step: 1, oninput: () => calc() })]);
  let plan = !!r?.plan; const vals = () => Object.fromEntries(f.map(([k, , e]) => [k, num(e)]).filter(x => x[1] != null)), full = () => Object.keys(vals()).length === f.length;
  const cur = () => ({ stations: vals(), ...(!full() && r?.total != null && { total: r.total }) }), calc = () => { sum.textContent = `합계 ${M.peakTotal(cur())}점`; }; calc();
  sheet('PEAK 500', () => [field('부문', name), field('날짜', date), h('div', { class: 'grid-2' }, f.map(([, l, e]) => field(l, e))), sum, h('label', { class: 'row toggle' }, h('span', { class: 'grow' }, '목표로 저장 (시뮬레이션)'), h('input', { class: 'switch', type: 'checkbox', checked: plan, onchange: e => { plan = e.target.checked; } })), field('메모', note)], close => [delBtn('peak', r, r?.name), btn('저장', () => {
    if (!name.value.trim() || !M.isDate(date.value) || !Object.keys(vals()).length) { toast('부문, 날짜, 점수를 확인해 주세요'); return; }
    const { total, ...rest } = r || {}; store.put('peak', { ...rest, ...cur(), id: r?.id || M.uid('p'), name: name.value.trim(), date: date.value, dateUnknown: !!r?.dateUnknown && date.value === r.date, plan, note: note.value.trim() }); close();
  }, 'btn--primary')]);
}

// ── HYROX ──
const FOCUS_RUN = ['run', '1km 러닝 ×8', null, '총 8km, 둘이 함께'];
function hyrox() {
  const p = store.get().profile, ev = p.goalEvent, now = today(), ym = now.slice(0, 7), dd = ev && M.diffDays(now, ev.date), who = p.partner || '파트너';
  const plan = { run: 330, roxzone: 360, ...p.hyroxPlan, stations: { ...p.hyroxPlan?.stations }, split: { ...p.hyroxPlan?.split }, focus: p.hyroxPlan?.focus || [] }, doubles = (plan.mode || (/doubles|더블/i.test(ev?.detail || '') ? 'doubles' : 'single')) === 'doubles';
  const total = h('div', { class: 'card__value', 'aria-live': 'polite' }), share = h('div', { class: 'card__sub' });
  const calc = () => { total.textContent = M.mmss(M.hyroxTotal(plan)); const x = M.hyroxShare(plan); share.textContent = `스테이션 작업 시간 나 ${M.mmss(x.me)} · ${who} ${M.mmss(x.partner)}`; };
  const keep = () => store.setProfile({ hyroxPlan: { ...plan } }), later = () => { calc(); clearTimeout(hyrox.t); hyrox.t = setTimeout(keep, 700); }; calc();
  const focusBtn = (k, l) => h('button', { type: 'button', class: 'badge badge--focus', id: `fx-${k}`, 'aria-pressed': String(plan.focus.includes(k)), 'aria-label': `${l} 중점 종목`, onclick: () => { clearTimeout(hyrox.t); plan.focus = plan.focus.includes(k) ? plan.focus.filter(x => x !== k) : [...plan.focus, k]; keep(); } }, '중점');
  const row = ([k, l, , spec], v, set) => h('div', { class: 'station' }, h('div', { class: 'station__head' }, h('b', {}, l), focusBtn(k, l)), spec && k !== 'run' || (doubles && k === 'run') ? h('div', { class: 'station__spec' }, spec) : null, h('div', { class: 'station__ctrl' }, stepper(v, { min: 30, max: 1200, step: 5, label: l, fmt: M.mmss }, x => { set(x); later(); })),
    doubles && k !== 'run' && h('button', { type: 'button', class: 'splitbtn', id: `sp-${k}`, 'aria-label': `${l} 분담 나 ${plan.split[k] ?? 50}, ${who} ${100 - (plan.split[k] ?? 50)}. 바꾸기`, onclick: () => pickSplit(l, plan.split[k] ?? 50, who, x => { clearTimeout(hyrox.t); plan.split = { ...plan.split, [k]: x }; keep(); }) }, split(plan.split[k] ?? 50, who)));
  return [
    ev && h('div', { class: 'card card--hero' }, h('div', { class: 'card__label' }, h('span', {}, ev.name), icon('flag')), h('div', { class: 'card__value' }, dd > 0 ? `D-${dd}` : dd === 0 ? 'D-DAY' : '종료'), h('div', { class: 'card__sub' }, `${fmtDate(ev.date, true)}${ev.detail ? ` · ${ev.detail}` : ''}`)),
    p.roadmap.length > 0 && section('로드맵', null, h('ol', { class: 'steps' }, p.roadmap.map(r => h('li', { 'data-state': ym > r.to ? 'done' : ym >= r.from ? 'now' : 'next' }, h('b', {}, r.title), h('div', { class: 'hint' }, `${r.from.replace('-', '.')}${r.to === r.from ? '' : ` ~ ${r.to.replace('-', '.')}`}${ym >= r.from && ym <= r.to ? ' · 지금' : ''}`))))),
    section('완주 시간 시뮬레이터', null, seg([['single', '싱글'], ['doubles', '더블스']], doubles ? 'doubles' : 'single', v => { clearTimeout(hyrox.t); plan.mode = v; keep(); }, '부문'),
      h('div', { class: 'card' }, h('div', { class: 'card__label' }, h('span', {}, '예상 완주'), doubles && icon('users')), total, doubles && share, h('div', { class: 'card__sub' }, "초기값은 계산용 예시이고, 무게는 Men's Open 규격입니다. 실제 기록으로 바꿔 쓰세요.")),
      h('div', { class: 'card' }, row(FOCUS_RUN, plan.run, v => { plan.run = v; }), M.HYROX.map(x => row(x, plan.stations[x[0]] ?? x[2], v => { plan.stations = { ...plan.stations, [x[0]]: v }; })),
        h('div', { class: 'station' }, h('div', { class: 'station__head' }, h('b', {}, '록스존 이동 합계')), h('div', { class: 'station__ctrl' }, stepper(plan.roxzone, { min: 0, max: 1800, step: 10, label: '록스존 이동 합계', fmt: M.mmss }, v => { plan.roxzone = v; later(); }))))),
  ];
}
function pickSplit(label, me, who, onpick) {
  const view = h('div', { class: 'splitbtn' }), draw = () => view.replaceChildren(split(me, who)); draw();
  const step = () => stepper(me, { min: 0, max: 100, step: 10, label: '내 몫', fmt: v => `${v}%` }, v => { me = v; draw(); }), box = h('div', { class: 'row between' }, h('span', {}, '내 몫'), step());
  sheet(`${label} 분담`, () => [view, seg([[50, '50:50'], [60, '60:40'], [40, '40:60']], me, v => { me = v; draw(); box.lastChild.replaceWith(step()); }, '자주 쓰는 비율'), box], close => [btn('적용', () => { close(); onpick(me); }, 'btn--primary', 'check')]);
}
