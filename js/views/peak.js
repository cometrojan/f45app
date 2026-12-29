// F45 PEAK500 결과와 목표. 규칙 출처: member-help.f45.com, f45training.com/peak-500
import * as M from '../model.js';
import * as store from '../store.js';
import { trend } from '../charts.js';
import { planSheet } from './peakplan.js';
import { h, bar, btn, confirmSheet, empty, field, fmtDate, input, notice, num, numInput, icon, section, seg, sheet, toast } from '../ui.js';

const today = () => M.toKey(new Date());
const when = r => (r.dateUnknown ? '날짜 미상' : fmtDate(r.date, true));
const scoreText = x => (x.full ? `500 + ${M.mmss(x.remain)}` : String(x.points));
const diffText = (a, b) => { if (a.full && b.full) return `남은 시간 ${a.remain >= b.remain ? '+' : '-'}${M.mmss(Math.abs(a.remain - b.remain))}`; const d = a.points - b.points; return `${d >= 0 ? '+' : ''}${d}점`; };

export function peakView() {
  const all = store.get().peak, groups = M.peakGroups(all);
  return [btn('PEAK500 결과 기록', () => editPeak(null), 'btn--primary big', 'plus'),
    all.length ? groups.map(group) : empty('PEAK500 결과를 남기면 티어, 약한 스테이션, 지난번과의 차이를 보여 드립니다.')];
}
function group({ label, results, plans, plan, best }) {
  const last = results[0], prev = results[1], top = best && M.peakScore(best), next = top && M.peakNext(top), dated = results.filter(r => !r.dateUnknown).reverse();
  const weak = best && M.peakWeak(best), shown = best || plan;
  return section(label, null, h('div', { class: 'card' },
    h('div', { class: 'card__label' }, h('span', {}, best ? `최고 기록 · ${when(best)}` : `목표 · ${when(plan)}`), top && h('span', { class: 'badge badge--bw' }, top.tier)),
    h('div', { class: 'card__value' }, scoreText(M.peakScore(shown)), h('span', { class: 'stat__unit' }, M.peakScore(shown).full ? '' : '점')),
    next && h('div', { class: 'card__sub' }, `${next.tier}(${next.at}점)까지 ${next.left}점`),
    h('div', { class: 'peaks' }, M.PEAK_STATIONS.filter(([k]) => shown.stations?.[k] != null).map(([k, l]) => h('div', { class: 'score' }, h('span', {}, l), bar(shown.stations[k] / 100, null, best && plan?.stations?.[k] != null ? plan.stations[k] / 100 : null), h('b', {}, String(shown.stations[k]))))),
    best && plan && h('p', { class: 'hint' }, `눈금은 목표(${scoreText(M.peakScore(plan))}점) 위치입니다.`),
    weak && h('p', { class: 'hint' }, `가장 낮은 곳: ${weak.names.join(', ')} (100까지 ${weak.left})`),
    weak && next && M.peakStrategy(best.stations, next.at) && btn(`${next.at}점 작전 보기`, () => planSheet(best), '', 'target')),
  prev && last !== best && !last.dateUnknown && h('p', { class: 'hint' }, `최근 결과 ${scoreText(M.peakScore(last))}점 · 최고 기록 대비 ${diffText(M.peakScore(last), top)}`),
  dated.length > 1 && h('div', { class: 'card' }, trend(dated.map(r => ({ date: r.date, v: M.peakScore(r).points })), { goal: plan ? M.peakScore(plan).points : undefined, unit: '점', label: 'PEAK500 점수' })),
  h('ul', { class: 'list' }, [...results, ...plans].map((r, i) => { const x = M.peakScore(r), before = r.plan ? null : results[i + 1];
    return h('li', {}, h('button', { type: 'button', class: 'item', onclick: () => editPeak(r) }, h('span', { class: 'item__main' }, h('span', { class: 'item__title' }, r.plan ? '목표' : when(r), r === best && results.length > 1 && h('span', { class: 'badge badge--bw' }, '최고')),
      h('span', { class: 'item__meta' }, before && !before.dateUnknown && h('span', {}, `직전보다 ${diffText(x, M.peakScore(before))}`), r.note && h('span', {}, r.note))), h('span', { class: 'item__side' }, `${scoreText(x)}${x.full ? '' : '점'}`))); })));
}
function editPeak(r) {
  const all = store.get().peak, base = r || M.peakLatest(all) || {}, div = M.peakDivision(base), st = r?.stations || {}, split = st.shuttle != null ? M.shuttleSplit(st.shuttle) : null;
  let plan = !!r?.plan, level = div.level || (r ? '' : 'classic');
  const cat = h('select', { class: 'input', onchange: live }, Object.entries(M.PEAK_CATS).map(([k, l]) => h('option', { value: k, selected: k === (div.cat || 'men-single') }, l)));
  const date = input({ type: 'date', value: r?.date || today() }), note = input({ value: r?.note || '', maxlength: 200, placeholder: '파트너, 페이스 등' });
  const n = (v, max) => numInput(v, { min: 0, max, step: 1, oninput: live }), f = { bike: n(st.bike, 100), devils: n(st.devils, 100), ski: n(st.ski, 100), runs: n(split?.runs, 20), thrusters: n(split?.thrusters, 80), row: n(st.row, 100) };
  const total = n(r?.total, 500), totalBox = field('총점만 알 때', total, '스테이션 점수를 다 모르면 총점을 적으세요'), remain = input({ value: r?.remain ? M.mmss(r.remain) : '', placeholder: '3:20', oninput: live }), remainBox = field('남은 시간 합계 (분:초)', remain, '100을 채운 순간의 남은 시간을 스테이션마다 더한 값');
  const sum = h('div', { class: 'card__value' }), info = h('div', { class: 'card__sub' }), spec = h('span', { class: 'hint' }), warn = h('div', { 'aria-live': 'polite' });
  const draft = () => { const v = Object.fromEntries(Object.entries(f).map(([k, e]) => [k, num(e)])), { runs, thrusters, ...rest } = v; if (runs != null || thrusters != null) rest.shuttle = (runs || 0) + (thrusters || 0);
    const stations = Object.fromEntries(M.PEAK_STATIONS.filter(([k]) => rest[k] != null).map(([k]) => [k, rest[k]])), whole = Object.keys(stations).length === 5, done = whole && M.PEAK_STATIONS.every(([k]) => stations[k] === 100);
    return { raw: v, whole, done, rec: { cat: cat.value, level, plan, stations, ...(!whole && num(total) != null && { total: num(total) }), ...(done && { remain: M.parseDuration(remain.value) || 0 }) } }; };
  const problem = d => { const v = d.raw, over = Object.entries({ bike: 100, devils: 100, ski: 100, runs: 20, thrusters: 80, row: 100 }).find(([k, m]) => v[k] != null && (v[k] > m || v[k] < 0 || v[k] % 1));
    if (over) return `${{ bike: '바이크', devils: '데빌스 프레스', ski: '스키', runs: '셔틀', thrusters: '쓰러스터', row: '로잉' }[over[0]]}는 0~${over[1]} 사이 숫자입니다.`;
    if (v.thrusters && (v.runs ?? 0) < 20) return '쓰러스터는 셔틀 20회를 마친 뒤에만 셀 수 있습니다.';
    if (d.rec.total > 500) return '총점은 500을 넘을 수 없습니다.'; return d.done && remain.value.trim() && !M.parseDuration(remain.value) ? '남은 시간은 3:20처럼 적어 주세요.' : ''; };
  function live() { const d = draft(), x = M.peakScore(d.rec), best = M.peakGroups(all.filter(p => p.id !== r?.id)).find(g => g.key === M.peakKey(d.rec))?.best, w = problem(d);
    totalBox.hidden = d.whole; remainBox.hidden = !d.done; spec.textContent = M.peakSpec(cat.value, level); sum.replaceChildren(scoreText(x), h('span', { class: 'stat__unit' }, x.full ? '' : '점'));
    info.textContent = x.points ? `${x.tier}${best && !plan ? ` · 최고 기록보다 ${diffText(x, M.peakScore(best))}` : ''}` : '점수를 넣으면 합계와 티어가 나옵니다'; warn.replaceChildren(...(w ? [notice('warn', icon('shield'), h('span', {}, w))] : [])); }
  live();
  sheet(r ? 'PEAK500 편집' : 'PEAK500 기록', () => [seg([['result', '결과'], ['plan', '목표']], plan ? 'plan' : 'result', v => { plan = v === 'plan'; live(); }, '구분'),
    h('div', { class: 'grid-2' }, field('날짜', date), field('부문', cat)), seg([['open', 'Open'], ['classic', 'Classic']], level, v => { level = v; live(); }, '규격'), spec, h('div', { class: 'card' }, sum, info), warn,
    h('div', { class: 'grid-2' }, field('1. 바이크 (cal)', f.bike), field('2. 데빌스+런지 (reps)', f.devils), field('3. 스키 (cal)', f.ski), field('4. 셔틀 (최대 20)', f.runs), field('4. 쓰러스터 (최대 80)', f.thrusters), field('5. 로잉 (cal)', f.row)),
    totalBox, remainBox, field('메모', note)],
  close => [r && btn('삭제', () => { close(); confirmSheet('기록 삭제', `${when(r)} ${M.peakLabel(r)} 기록을 지울까요?`, '삭제', () => store.remove('peak', r.id)); }, 'btn--danger', 'trash'),
    btn('저장', () => {
      const d = draft(), w = problem(d);
      if (w) { toast(w); return; }
      if (!M.isDate(date.value) || (!Object.keys(d.rec.stations).length && d.rec.total == null)) { toast('날짜와 점수를 확인해 주세요'); return; }
      const best = M.peakGroups(all.filter(p => p.id !== r?.id)).find(g => g.key === M.peakKey(d.rec))?.best, x = M.peakScore(d.rec), pr = !r && !plan && best && M.peakCompare(x, M.peakScore(best)) > 0;
      const { total: _t, remain: _r, ...rest } = r || {}; store.put('peak', { ...rest, ...d.rec, id: r?.id || M.uid('p'), name: M.peakLabel(d.rec), date: date.value, dateUnknown: !!r?.dateUnknown && date.value === r.date, note: note.value.trim() });
      close(); toast(pr ? `신기록! ${scoreText(M.peakScore(best))} → ${scoreText(x)}점` : '저장했습니다');
    }, 'btn--primary', 'check')]);
}
