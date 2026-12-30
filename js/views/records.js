import * as M from '../model.js';
import * as store from '../store.js';
import { h, btn, chips, dot, empty, icon, iconBtn, input, prog, section, typeTag, fmtDate } from '../ui.js';
import { crossView } from './cross.js';
import { movesView } from './moves.js';
import { peakView } from './peak.js';
import { editSession } from './session.js';

export const title = '기록';
const st = { month: null, day: null, type: 'all', q: '', limit: 40 };

export function sessionItem(s, all, showDate = true) {
  const same = all.filter(x => x.date === s.date).length;
  return h('li', {}, h('button', { type: 'button', class: 'item', onclick: () => editSession(s) }, prog(s.program, s.type),
    h('span', { class: 'item__main' },
      h('span', { class: 'item__title' }, s.program || '프로그램 미기록', s.programUnsure && h('span', { class: 'badge badge--est' }, '이름 불확실'), same > 1 && h('span', { class: 'badge badge--double' }, same > 2 ? '트리플' : '더블')),
      h('span', { class: 'item__meta' }, showDate && `${fmtDate(s.date, s.date.slice(0, 4) !== String(new Date().getFullYear()))} ${M.DOW[M.dowIndex(s.date)]}`, h('span', {}, s.time || '시간 미기록'), s.dateEstimated && h('span', { class: 'badge badge--est' }, '날짜 추정'), s.timeEstimated && h('span', { class: 'badge badge--est' }, '시간 추정'), s.coach && h('span', { class: 'coach' }, icon('whistle'), `코치 ${s.coach}`), s.note && h('span', {}, s.note))),
    h('span', { class: 'item__side' }, typeTag(s.type))));
}

const subnav = cur => h('nav', { class: 'seg', 'aria-label': '기록 종류' }, [['', 'F45 출석'], ['cross', '병행 운동'], ['peak', 'PEAK500'], ['moves', '동작 사전']].map(([k, t]) => h('a', { class: 'seg__opt', href: `#/records${k && '/' + k}`, 'aria-current': k === cur ? 'page' : null }, t)));

export function render([sub = ''], redraw) {
  if (sub === 'cross') return [subnav('cross'), crossView()];
  if (sub === 'peak') return [subnav('peak'), peakView()];
  if (sub === 'moves') return [subnav('moves'), movesView()];
  const { sessions } = store.get(), today = M.toKey(new Date());
  const upto = sessions.filter(s => s.date <= today), last = upto[upto.length - 1]?.date || today;
  st.month ??= (M.diffDays(last, today) > 40 ? last : today).slice(0, 7);
  const map = M.byDate(sessions), first = `${st.month}-01`, start = M.weekStart(first);
  const [y, m] = st.month.split('-').map(Number), lastDay = M.toKey(new Date(y, m, 0)), weeks = Math.ceil((M.diffDays(start, lastDay) + 1) / 7);
  const move = n => { const d = new Date(y, m - 1 + n, 1); st.month = M.toKey(d).slice(0, 7); st.day = null; redraw(); };
  const inMonth = sessions.filter(s => s.date.startsWith(st.month));
  const q = st.q.trim().toLowerCase();
  const list = st.day ? map.get(st.day) || [] : (q || st.type !== 'all' ? sessions : inMonth).filter(s => (st.type === 'all' || s.type === st.type) && (!q || `${s.program} ${s.note} ${s.coach}`.toLowerCase().includes(q))).reverse();

  const results = h('div', { class: 'stack' });
  const cells = Array.from({ length: weeks * 7 }, (_, i) => {
    const k = M.addDays(start, i), it = map.get(k) || [];
    return h('button', { type: 'button', class: 'cal__cell', 'data-out': k.slice(0, 7) !== st.month ? 'true' : null, 'data-today': k === today ? 'true' : null, 'aria-selected': k === st.day ? 'true' : null, 'aria-label': `${fmtDate(k)} ${it.length ? it.map(s => `${M.TYPES[s.type]} ${s.program}`).join(', ') : '기록 없음'}`, onclick: () => { st.day = st.day === k ? null : k; if (k.slice(0, 7) !== st.month) st.month = k.slice(0, 7); redraw(); } },
      h('span', { class: 'cal__num' }, String(Number(k.slice(8)))), h('span', { class: 'cal__dots' }, it.slice(0, 3).map(s => dot(s.type))));
  });
  results.append(list.length ? h('ul', { class: 'list' }, list.slice(0, st.limit).map(s => sessionItem(s, sessions, !st.day))) : empty(st.day ? '이 날은 기록이 없습니다.' : '조건에 맞는 기록이 없습니다.', st.day && btn('이 날 출석 추가', () => editSession({ date: st.day }), '', 'plus')));
  if (list.length > st.limit) results.append(btn(`더 보기 (${list.length - st.limit})`, () => { st.limit += 60; redraw(); }));

  return [
    subnav(''),
    h('div', { class: 'cal' }, h('div', { class: 'cal__head' }, iconBtn('left', '이전 달', () => move(-1)), h('span', { 'aria-live': 'polite' }, `${y}년 ${m}월 · ${inMonth.length}회`), iconBtn('right', '다음 달', () => move(1))),
      h('div', { class: 'cal__grid' }, M.DOW.map(d => h('span', { class: 'cal__dow' }, d)), cells),
      h('div', { class: 'legend' }, M.TYPE_KEYS.map(t => h('span', { class: 'legend__item' }, dot(t), M.TYPES[t])))),
    section(st.day ? fmtDate(st.day, true) : q || st.type !== 'all' ? `검색 결과 ${list.length}건` : `${m}월 목록`, st.day && h('button', { type: 'button', class: 'linkbtn', onclick: () => { st.day = null; redraw(); } }, '날짜 선택 해제'),
      !st.day && [input({ type: 'search', id: 'q', placeholder: '프로그램·코치·메모 검색 (전체 기간)', 'aria-label': '검색', value: st.q, onchange: e => { st.q = e.target.value; st.limit = 40; redraw(); } }), chips([['all', '전체'], ...Object.entries(M.TYPES)], st.type, v => { st.type = v; st.limit = 40; redraw(); })],
      results),
    h('button', { type: 'button', class: 'fab', 'aria-label': '출석 추가', onclick: () => editSession(st.day ? { date: st.day } : null) }, icon('plus')),
  ];
}
