// 동작 사전: F45 동작의 영어 이름과 하는 방법
import { ABBR, CAT_ICON, FLAGS, MOVES, MOVE_CATS, findMoves } from '../moves.js';
import { h, chips, empty, icon, input, section } from '../ui.js';

const st = { q: '', cat: 'all' };
const row = (label, text) => h('div', { class: 'move__row' }, h('b', {}, label), h('span', {}, text));
const item = m => h('li', {}, h('details', { class: 'move' },
  h('summary', { class: 'move__head' }, h('span', { class: 'move__icon' }, icon(CAT_ICON[m.cat])), h('span', { class: 'move__name' }, h('b', { lang: 'en' }, m.en), h('span', {}, m.ko))),
  h('div', { class: 'move__body' }, row('방법', m.how), row('요령', m.tip), row('쉽게', m.easy),
    h('div', { class: 'move__tags' }, m.gear.map(g => h('span', { class: 'badge' }, g)), m.events.map(e => h('span', { class: 'badge badge--double' }, e)), m.flags.map(f => h('span', { class: 'badge badge--est' }, FLAGS[f]))))));

export function movesView() {
  const cats = h('div'), out = h('div', { class: 'stack', 'aria-live': 'polite' }), list = ms => h('ul', { class: 'list' }, ms.map(item));
  const pick = () => cats.replaceChildren(chips([['all', '전체'], ...Object.entries(MOVE_CATS)], st.cat, v => { st.cat = v; pick(); draw(); }));
  const draw = () => {
    const found = findMoves(st.q, st.cat);
    out.replaceChildren(...(!found.length ? [empty('찾는 동작이 없습니다. 영어나 한국어 이름의 일부만 넣어 보세요.')]
      : st.q.trim() || st.cat !== 'all' ? [section(`${found.length}개`, null, list(found))]
        : Object.entries(MOVE_CATS).map(([k, name]) => { const ms = found.filter(m => m.cat === k); return section(name, h('span', {}, `${ms.length}개`), list(ms)); })));
  };
  pick(); draw();
  return [
    input({ type: 'search', id: 'mq', placeholder: `동작 ${MOVES.length}개에서 찾기 (예: thruster, 런지)`, 'aria-label': '동작 검색', autocomplete: 'off', value: st.q, oninput: e => { st.q = e.target.value; draw(); } }), cats, out,
    section('수업 화면의 줄임말', null, h('div', { class: 'card' }, h('table', { class: 'table abbr' }, h('tbody', {}, ABBR.map(([a, b]) => h('tr', {}, h('th', { scope: 'row', lang: 'en' }, a), h('td', {}, b))))))),
    h('p', { class: 'hint' }, '일반적인 동작 설명입니다. 수업의 실제 구성과 무게는 그날 코치 안내를 따르고, 통증이 있으면 멈추세요.'),
  ];
}
