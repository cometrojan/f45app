import { TYPES, TYPE_KEYS } from './model.js';
import { h, s, dot } from './ui.js';

let tip;
function showTip(e, nodes) {
  tip ??= document.body.appendChild(h('div', { class: 'tip', role: 'presentation' }));
  tip.replaceChildren(...nodes); tip.hidden = false;
  const r = e.currentTarget.getBoundingClientRect(), w = tip.offsetWidth, x = Math.min(innerWidth - w - 8, Math.max(8, r.left + r.width / 2 - w / 2));
  tip.style.left = `${x}px`; tip.style.top = `${Math.max(8, r.top - tip.offsetHeight - 6)}px`;
}
export const hideTip = () => { if (tip) tip.hidden = true; };
const hover = nodes => ({ onpointerenter: e => showTip(e, nodes()), onfocus: e => showTip(e, nodes()), onpointerleave: hideTip, onblur: hideTip });
addEventListener('scroll', hideTip, { passive: true, capture: true });

const niceMax = v => { for (const m of [4, 8, 12, 20, 32, 40, 60, 80, 100]) if (v <= m) return m; return Math.ceil(v / 50) * 50; };
export const legend = () => h('div', { class: 'legend' }, TYPE_KEYS.map(t => h('span', { class: 'legend__item' }, dot(t), TYPES[t])));

/** 월별 누적 막대. rows: [{key, strength, cardio, hybrid, total}] */
export function monthBars(rows) {
  const W = Math.max(328, rows.length * 21 + 30), H = 170, L = 26, B = 24, T = 14, max = niceMax(Math.max(1, ...rows.map(r => r.total)));
  const step = (W - L) / rows.length, bw = Math.min(24, step - 6), y = v => T + (H - T - B) * (1 - v / max), top = Math.max(...rows.map(r => r.total));
  const g = s('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'group', 'aria-label': '월별 출석 횟수' });
  for (const t of [0, max / 2, max]) g.append(s('line', { class: 'grid', x1: L, x2: W, y1: y(t), y2: y(t) }), s('text', { x: L - 6, y: y(t) + 4, 'text-anchor': 'end' }, String(t)));
  let labeled = false;
  rows.forEach((r, i) => {
    const x = L + i * step + (step - bw) / 2; let acc = 0;
    const parts = TYPE_KEYS.filter(t => r[t]);
    parts.forEach((t, j) => {
      const y0 = y(acc), y1 = y(acc + r[t]) + (j < parts.length - 1 ? 2 : 0), hh = Math.max(1, y0 - y1), rr = j === parts.length - 1 ? Math.min(4, hh) : 0;
      g.append(s('path', { class: `m-${t}`, d: `M${x} ${y0}V${y1 + rr}q0 ${-rr} ${rr} ${-rr}H${x + bw - rr}q${rr} 0 ${rr} ${rr}V${y0}Z` }));
      acc += r[t];
    });
    const [yy, mm] = r.key.split('-').map(Number);
    if ((rows.length <= 14 && !(i === 1 && step < 30)) || mm % 3 === 1 || i === 0) g.append(s('text', { x: x + bw / 2, y: H - 8, 'text-anchor': 'middle' }, mm === 1 || i === 0 ? `${String(yy).slice(2)}.${mm}` : String(mm)));
    if (r.total === top && top && !labeled) { labeled = true; g.append(s('text', { class: 'strong', x: x + bw / 2, y: y(top) - 4, 'text-anchor': 'middle' }, String(top))); }
    g.append(s('rect', { class: 'hit', x: L + i * step, y: T, width: step, height: H - T - B, tabindex: 0, role: 'img', 'aria-label': `${yy}년 ${mm}월 ${r.total}회, ${TYPE_KEYS.map(t => `${TYPES[t]} ${r[t]}`).join(', ')}`,
      ...hover(() => [h('b', {}, `${r.total}회`), ` ${yy}년 ${mm}월`, ...TYPE_KEYS.map(t => h('div', {}, h('span', { class: 'key', 'data-type': t }), h('b', {}, String(r[t])), ` ${TYPES[t]}`))]) }));
  });
  const box = h('div', { class: 'chart' }, g);
  if (W > 328) { g.style.width = `${W}px`; requestAnimationFrame(() => { box.scrollLeft = box.scrollWidth; }); }
  return box;
}
/** 유형 비율: 전체를 나눈 한 줄 */
export function shareBar(rows, total) {
  return h('div', { class: 'share', role: 'group', 'aria-label': '유형 비율' }, rows.filter(r => r[1]).map(([t, n]) => {
    const pct = Math.round(n / total * 100);
    return h('div', { class: 'share__part', 'data-type': t, tabindex: 0, role: 'img', 'aria-label': `${TYPES[t]} ${n}회 ${pct}%`, vars: { '--v': String(n) }, ...hover(() => [h('b', {}, `${n}회`), ` ${TYPES[t]} · ${pct}%`]) }, pct >= 14 ? `${pct}%` : '');
  }));
}
/** lead(이름)을 주면 이름 앞에 작은 아이콘을 붙인다. */
export function hbars(rows, lead) {
  const max = Math.max(1, ...rows.map(r => r[1]));
  return h('div', { class: 'stack' }, rows.map(([k, n]) => h('div', { class: 'hbar', 'data-lead': lead ? '' : null }, lead?.(k), h('span', { class: 'hbar__name', title: k }, k), h('div', { class: 'bar', 'aria-hidden': 'true' }, h('div', { class: 'bar__fill', vars: { '--v': String(n / max) } })), h('span', {}, String(n)))));
}
/** 추이 선. pts: [{date, v}], goal은 점선 기준선 */
export function trend(pts, { goal, unit = '', label }) {
  const W = 328, H = 130, L = 6, R = 46, T = 16, B = 20, vs = pts.map(p => p.v).concat(goal ?? []);
  let lo = Math.min(...vs), hi = Math.max(...vs); const padv = (hi - lo) * 0.15 || 1; lo -= padv; hi += padv;
  const t0 = Date.parse(pts[0].date), t1 = Date.parse(pts[pts.length - 1].date) || 1;
  const x = d => (t1 === t0 ? (W - L - R) / 2 + L : L + 6 + (W - L - R - 6) * (Date.parse(d) - t0) / (t1 - t0)), y = v => T + (H - T - B) * (1 - (v - lo) / (hi - lo));
  const g = s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'group', 'aria-label': `${label} 추이` }, s('line', { class: 'grid', x1: L, x2: W - R, y1: H - B, y2: H - B }));
  if (goal != null) g.append(s('line', { class: 'goal', x1: L, x2: W - R, y1: y(goal), y2: y(goal) }), s('text', { x: L, y: y(goal) - 5 }, `목표 ${goal}`));
  g.append(s('path', { class: 'line', d: pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.date)} ${y(p.v)}`).join('') }));
  for (const p of pts) g.append(s('circle', { class: 'pt', cx: x(p.date), cy: y(p.v), r: 5 }), s('circle', { class: 'hit', cx: x(p.date), cy: y(p.v), r: 14, tabindex: 0, role: 'img', 'aria-label': `${p.date} ${p.v}${unit}`, ...hover(() => [h('b', {}, `${p.v}${unit}`), ` ${p.date}`]) }));
  const last = pts[pts.length - 1];
  g.append(s('text', { class: 'strong', x: x(last.date) + 9, y: y(last.v) + 4 }, String(last.v)), s('text', { x: L, y: H - 5 }, pts[0].date.slice(2).replaceAll('-', '.')));
  if (pts.length > 1) g.append(s('text', { x: W - R, y: H - 5, 'text-anchor': 'end' }, last.date.slice(2).replaceAll('-', '.')));
  return h('div', { class: 'chart' }, g);
}
export function heat(cells) {
  const box = h('div', { class: 'heat', role: 'img', 'aria-label': '최근 1년 출석 히트맵. 같은 값은 월별 표에서 볼 수 있습니다.' }, cells.map(c => h('div', { class: 'heat__cell', 'data-level': Math.min(3, c.n), title: `${c.date} ${c.n}회` })));
  requestAnimationFrame(() => { box.scrollLeft = box.scrollWidth; });
  return box;
}
