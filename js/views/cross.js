// 병행 운동(러닝·수영·요가) 기록. F45 출석 횟수에는 넣지 않는다.
import * as M from '../model.js';
import * as store from '../store.js';
import { trend } from '../charts.js';
import { h, btn, confirmSheet, empty, field, fmtDate, icon, input, notice, num, numInput, section, seg, sheet, stat, toast } from '../ui.js';

const ICON = { run: 'run', swim: 'swim', yoga: 'yoga', other: 'bolt' };
const paceText = r => { const p = M.pace(r); return p && `${M.mmss(p)}/${r.kind === 'run' ? 'km' : '100m'}`; };

export function crossView() {
  const d = store.get(), t = d.profile.runTarget, all = [...d.cross].sort((a, b) => (a.date < b.date ? 1 : -1)), today = M.toKey(new Date()), from = M.addDays(today, -27);
  const recent = all.filter(r => r.date >= from && r.date <= today), sum = (k, f) => recent.filter(r => r.kind === k).reduce((n, r) => n + (r[f] || 0), 0);
  const cad = all.filter(r => r.kind === 'run' && r.cadence).reverse().map(r => ({ date: r.date, v: r.cadence }));
  const card = (...k) => h('div', { class: 'card' }, k);
  return [btn('병행 운동 추가', () => editCross(null), 'btn--primary big', 'plus'),
    !all.length ? empty('러닝, 수영, 요가를 남기면 케이던스와 페이스를 봐 드립니다. F45 출석 횟수에는 포함되지 않습니다.') : [
      section('최근 4주', null, h('div', { class: 'grid-2' }, card(stat(Math.round(sum('run', 'distance') * 10) / 10, 'km', '러닝')), card(stat(sum('swim', 'distance').toLocaleString(), 'm', '수영')))),
      cad.length > 1 && section('러닝 케이던스', null, card(trend(cad.slice(-20), { goal: t.cadence, unit: ' spm', label: '러닝 케이던스' }))),
      section('기록', null, h('ul', { class: 'list' }, all.slice(0, 60).map(item)))]];
  function item(r) {
    const [name, unit] = M.KINDS[r.kind], warn = M.runWarnings(r, t).length > 0;
    return h('li', {}, h('button', { type: 'button', class: 'item', onclick: () => editCross(r) }, icon(ICON[r.kind]),
      h('span', { class: 'item__main' }, h('span', { class: 'item__title' }, name, warn && h('span', { class: 'badge badge--est' }, '확인 필요')),
        h('span', { class: 'item__meta' }, h('span', {}, fmtDate(r.date)), r.seconds && h('span', {}, M.mmss(r.seconds)), paceText(r) && h('span', {}, paceText(r)), r.cadence && h('span', {}, `${r.cadence} spm`), r.hr && h('span', {}, `${r.hr} bpm`), r.note && h('span', {}, r.note))),
      unit && r.distance && h('span', { class: 'item__side' }, `${r.distance.toLocaleString()}${unit}`)));
  }
}
function editCross(rec) {
  const { cross, profile } = store.get(), t = profile.runTarget;
  const lastOf = k => [...cross].filter(r => r.kind === k).sort((a, b) => (a.date < b.date ? 1 : -1))[0]?.distance ?? { run: 3, swim: 1000 }[k] ?? null;
  let kind = rec?.kind || 'run';
  const date = input({ type: 'date', value: rec?.date || M.toKey(new Date()) }), dist = numInput(rec ? rec.distance : lastOf(kind), { min: 0, oninput: live }), time = input({ value: rec?.seconds ? M.mmss(rec.seconds) : '', placeholder: '17:30', inputmode: 'text', oninput: live });
  const cadence = numInput(rec?.cadence, { min: 0, max: 300, step: 1, placeholder: t.cadence ? String(t.cadence) : '', oninput: live }), hr = numInput(rec?.hr, { min: 0, max: 250, step: 1, oninput: live }), note = input({ value: rec?.note || '', maxlength: 200 });
  const unit = h('span'), distBox = field(['거리 ', unit], dist), runBox = h('div', { class: 'grid-2' }, field('케이던스 (spm)', cadence), field('평균 심박 (bpm)', hr)), msg = h('div', { class: 'stack', 'aria-live': 'polite' });
  const draft = () => ({ kind, distance: M.KINDS[kind][1] ? num(dist) : null, seconds: M.parseDuration(time.value), cadence: kind === 'run' ? num(cadence) : null, hr: kind === 'run' ? num(hr) : null });
  function live() { const v = draft(), p = paceText(v); msg.replaceChildren(...[p && h('p', { class: 'hint' }, `페이스 ${p}`), ...M.runWarnings(v, t).map(w => notice('warn', icon('shield'), h('span', {}, w)))].filter(Boolean)); }
  function show() { unit.textContent = `(${M.KINDS[kind][1]})`; distBox.hidden = !M.KINDS[kind][1]; runBox.hidden = kind !== 'run'; live(); }
  show();
  sheet(rec ? '병행 운동 편집' : '병행 운동', () => [seg(Object.entries(M.KINDS).map(([k, [n]]) => [k, n]), kind, v => { kind = v; if (!rec) dist.value = lastOf(v) ?? ''; show(); }, '종류'), h('div', { class: 'grid-2' }, field('날짜', date), field('시간 (분:초)', time)), distBox, runBox, msg, field('메모', note)],
    close => [rec && btn('삭제', () => { close(); confirmSheet('기록 삭제', `${fmtDate(rec.date, true)} ${M.KINDS[rec.kind][0]} 기록을 지울까요?`, '삭제', () => store.remove('cross', rec.id)); }, 'btn--danger', 'trash'),
      btn('저장', () => {
        const v = draft();
        if (!M.isDate(date.value)) { toast('날짜를 확인해 주세요'); return; }
        if (time.value.trim() && !v.seconds) { toast('시간은 17:30처럼 적어 주세요'); return; }
        if (!v.seconds && !v.distance) { toast('시간이나 거리를 넣어 주세요'); return; }
        store.put('cross', { ...rec, ...v, id: rec?.id || M.uid('x'), date: date.value, note: note.value.trim() }); close(); toast('저장했습니다');
      }, 'btn--primary', 'check')]);
}
