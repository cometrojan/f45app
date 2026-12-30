import * as M from '../model.js';
import * as store from '../store.js';
import { hbars, heat, legend, monthBars, shareBar } from '../charts.js';
import { h, chips, empty, prog, section, stat } from '../ui.js';
import { gapNotice } from './home.js';
import { typeFor } from './session.js';

export const title = '통계';
const st = { range: 'all', table: false };

export function render(_, redraw) {
  const d = store.get(), today = M.toKey(new Date()), all = d.sessions.filter(s => s.date <= today);
  if (!all.length) return empty('기록이 쌓이면 통계를 보여드립니다.');
  const years = [...new Set(all.map(s => s.date.slice(0, 4)))].sort().reverse();
  const list = st.range === 'all' ? all : all.filter(s => s.date.startsWith(st.range));
  const first = list[0], last = list[list.length - 1], span = first ? Math.max(1, Math.ceil((M.diffDays(first.date, last.date) + 1) / 7)) : 1;
  const nMonth = first ? (Number(last.date.slice(0, 4)) - Number(first.date.slice(0, 4))) * 12 + Number(last.date.slice(5, 7)) - Number(first.date.slice(5, 7)) + 1 : 1;
  const rows = first ? M.monthly(list, nMonth, last.date) : [];
  const types = M.TYPE_KEYS.map(t => [t, list.filter(s => s.type === t).length]);
  const est = list.filter(s => s.typeSource === 'weekday' || s.typeSource === 'program').length;
  const slots = [['8시 전', 0, 8], ['8~11시', 8, 11], ['11~14시', 11, 14], ['14~18시', 14, 18], ['18시 이후', 18, 24]];
  const timed = list.filter(s => s.time), byslot = slots.map(([k, a, b]) => [k, timed.filter(s => { const x = Number(s.time.slice(0, 2)); return x >= a && x < b; }).length]);
  const coached = list.filter(s => s.coach);
  const dows = M.DOW.map((k, i) => [k, list.filter(s => M.dowIndex(s.date) === i).length]);
  const end = last?.date || today, hs = M.addDays(M.weekStart(end), -52 * 7), map = M.byDate(all);
  const cells = Array.from({ length: M.diffDays(hs, end) + 1 }, (_, i) => { const date = M.addDays(hs, i); return { date, n: map.get(date)?.length || 0 }; });
  const card = (...k) => h('div', { class: 'card' }, k);

  return [
    chips([['all', '전체'], ...years.map(y => [y, `${y}년`])], st.range, v => { st.range = v; redraw(); }),
    gapNotice(d, today),
    h('div', { class: 'grid-2' }, card(stat(list.length, '회', '상세 기록')), card(stat((list.length / span).toFixed(1), '회', '주당 평균')), card(stat(M.byDate(list).size, '일', '운동한 날')), card(stat(M.doubles(list), '일', '하루 2회 이상'))),
    section('월별 출석', h('button', { type: 'button', class: 'linkbtn', 'aria-pressed': String(st.table), onclick: () => { st.table = !st.table; redraw(); } }, st.table ? '차트로 보기' : '표로 보기'),
      card(st.table ? h('table', { class: 'table' }, h('thead', {}, h('tr', {}, ['월', ...Object.values(M.TYPES), '합계'].map(t => h('th', { scope: 'col' }, t)))), h('tbody', {}, [...rows].reverse().map(r => h('tr', {}, h('td', {}, r.key.replace('-', '.')), M.TYPE_KEYS.map(t => h('td', {}, String(r[t]))), h('td', {}, h('b', {}, String(r.total))))))) : [legend(), monthBars(rows)])),
    section('유형 비율', null, card(shareBar(types, list.length), h('div', { class: 'legend' }, types.map(([t, n]) => h('span', { class: 'legend__item' }, h('span', { class: 'dot', 'data-type': t }), `${M.TYPES[t]} ${n}회`))), est > 0 && h('p', { class: 'hint' }, `${est}회는 유형이 비어 있어 같은 프로그램이나 요일 편성으로 추정했습니다.`))),
    section('시간대', null, card(hbars(byslot), timed.length < list.length && h('p', { class: 'hint' }, `시간이 없는 ${list.length - timed.length}회 제외`))),
    section('요일', null, card(hbars(dows))),
    section('많이 한 프로그램', null, card(hbars(M.countBy(list, s => s.program).slice(0, 10), k => prog(k, typeFor(list, k, today), true)))),
    coached.length > 0 && section('함께한 코치', null, card(hbars(M.countCoaches(coached).slice(0, 10)), coached.length < list.length && h('p', { class: 'hint' }, `코치가 적힌 ${coached.length}회 기준. 둘이 진행한 수업은 두 명 모두 셉니다.`))),
    section('1년 히트맵', h('span', {}, `${end.slice(2).replaceAll('-', '.')}까지`), card(heat(cells), h('div', { class: 'legend' }, [['0', '없음'], ['1', '1회'], ['2', '2회'], ['3', '3회 이상']].map(([l, t]) => h('span', { class: 'legend__item' }, h('span', { class: 'heat__cell', 'data-level': l }), t))))),
  ];
}
