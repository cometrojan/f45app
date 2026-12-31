import { TYPES } from './model.js';
import { programIcon } from './programs.js';
import { logoFor } from './logos.js';
const SVGNS = 'http://www.w3.org/2000/svg';

function build(el, props, kids) {
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'vars') for (const [n, x] of Object.entries(v)) el.style.setProperty(n, x);
    else if (k === 'value') el.value = v;
    else if (k === 'checked') el.checked = true;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(Infinity)) if (c != null && c !== false) el.append(c); // 문자열은 텍스트 노드가 되므로 HTML 주입이 없다
  return el;
}
export const h = (tag, props, ...kids) => build(document.createElement(tag), props, kids);
export const s = (tag, props, ...kids) => build(document.createElementNS(SVGNS, tag), props, kids);

export const icon = name => s('svg', { class: 'icon', viewBox: '0 0 24 24', 'aria-hidden': 'true' }, s('use', { href: `assets/icons.svg#i-${name}` }));
export const dot = type => h('span', { class: 'dot', 'data-type': type, 'aria-hidden': 'true' });
/** 프로그램 아이콘 타일. 이름이 옆에 있으므로 화면 낭독기에는 읽히지 않는다. */
export const prog = (name, type, small) => {
  const src = logoFor(name);
  return h('span', { class: `prog ${small ? 'prog--sm' : ''} ${src ? 'prog--logo' : ''}`, 'data-type': type, 'aria-hidden': 'true' }, src ? h('img', { src, alt: '', draggable: 'false' }) : s('svg', { class: 'icon', viewBox: '0 0 24 24' }, s('use', { href: programIcon(name, type) })));
};
export const typeTag = type => h('span', { class: 'type-tag', 'data-type': type }, TYPES[type]);
export const btn = (label, onclick, cls = '', ic) => h('button', { type: 'button', class: `btn ${cls}`, onclick }, ic && icon(ic), label);
export const iconBtn = (name, label, onclick) => h('button', { type: 'button', class: 'btn btn--icon', 'aria-label': label, onclick }, icon(name));
export const section = (title, side, ...kids) => h('section', { class: 'section' }, h('div', { class: 'section__head' }, h('h2', {}, title), side), kids);
export const stat = (num, unit, label) => h('div', { class: 'stat' }, h('div', {}, h('span', { class: 'stat__num' }, String(num)), unit && h('span', { class: 'stat__unit' }, unit)), h('div', { class: 'stat__label' }, label));
export const empty = (msg, ...kids) => h('div', { class: 'empty' }, s('svg', { viewBox: '0 0 240 160', 'aria-hidden': 'true' }, s('use', { href: 'assets/empty.svg#art' })), h('p', {}, msg), kids);
export const notice = (kind, ...kids) => h('div', { class: `notice ${kind ? 'notice--' + kind : ''}` }, kids);

export function field(label, input, hint) {
  return h('label', { class: 'field' }, h('span', { class: 'field__label' }, label), input, hint && h('span', { class: 'hint' }, hint));
}
export const input = props => h('input', { class: 'input', ...props });
export function numInput(value, props = {}) { return input({ type: 'number', inputmode: 'decimal', step: 'any', value: value ?? '', ...props }); }
export const num = el => (el.value.trim() === '' ? null : Number(el.value));

export function seg(options, value, onpick, label) {
  const wrap = h('div', { class: 'seg', role: 'group', 'aria-label': label });
  for (const [v, text] of options) {
    wrap.append(h('button', { type: 'button', class: 'seg__opt', 'aria-pressed': String(v === value), onclick: e => {
      for (const b of wrap.children) b.setAttribute('aria-pressed', 'false');
      e.currentTarget.setAttribute('aria-pressed', 'true'); onpick(v);
    } }, text));
  }
  return wrap;
}
export const chips = (options, value, onpick) => h('div', { class: 'chips' }, options.map(([v, text]) => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(v === value), onclick: () => onpick(v) }, text)));
export function toggle(label, on, onchange, hint) {
  return h('label', { class: 'row toggle' }, h('span', {}, label, hint && h('span', { class: 'hint' }, hint)), h('span', { class: 'spacer' }),
    h('input', { class: 'switch', type: 'checkbox', role: 'switch', checked: on, onchange: e => onchange(e.target.checked) }));
}
export function stepper(value, { min = 0, max = 999, step = 1, label, fmt = String }, onchange) {
  let v = value;
  const out = h('span', { class: 'stepper__val', 'aria-live': 'polite' }, fmt(v));
  const go = d => { v = Math.min(max, Math.max(min, v + d)); out.textContent = fmt(v); onchange(v); };
  return h('div', { class: 'stepper', role: 'group', 'aria-label': label }, iconBtn('minus', `${label} 줄이기`, () => go(-step)), out, iconBtn('plus', `${label} 늘리기`, () => go(step)));
}
/** cap(0~1)을 주면 그 위치에 만점 눈금을 그린다. */
export function bar(v, type, cap) { return h('div', { class: 'bar', 'aria-hidden': 'true' }, h('div', { class: 'bar__fill', 'data-type': type, vars: { '--v': String(Math.min(1, Math.max(0, v))) } }), cap != null && h('div', { class: 'bar__cap', vars: { '--cap': String(cap) } })); }
/** 둘이 나누는 몫. 0인 쪽은 그리지 않는다. */
export const split = (me, partner) => h('span', { class: 'split' }, me > 0 && h('span', { class: 'split__part', 'data-who': 'me', vars: { '--v': String(me) } }, `나 ${me}`), me < 100 && h('span', { class: 'split__part', 'data-who': 'partner', vars: { '--v': String(100 - me) } }, `${partner} ${100 - me}`));

/** 아래에서 올라오는 시트. body는 (close) => 노드. */
export function sheet(title, body, foot) {
  const dlg = h('dialog', { class: 'sheet', 'aria-label': title });
  const close = () => dlg.close();
  dlg.append(h('div', { class: 'sheet__head' }, h('h2', {}, title), h('span', { class: 'spacer' }), iconBtn('close', '닫기', close)), h('div', { class: 'sheet__body' }, body(close)));
  if (foot) dlg.append(h('div', { class: 'sheet__foot' }, foot(close)));
  dlg.addEventListener('click', e => { if (e.target === dlg) close(); });
  dlg.addEventListener('close', () => dlg.remove());
  document.body.append(dlg); dlg.showModal();
  return dlg;
}
/** 브라우저 confirm 대신 쓰는 확인 시트 */
export function confirmSheet(title, message, okLabel, onok) {
  sheet(title, () => h('p', {}, message), close => [btn('취소', close, 'btn--ghost'), btn(okLabel, () => { close(); onok(); }, 'btn--danger')]);
}
export function toast(msg, action) {
  const t = h('div', { class: 'toast' }, h('span', {}, msg), action && btn(action[0], () => { action[1](); t.remove(); }, 'btn--ghost'));
  document.getElementById('toasts').append(t);
  setTimeout(() => t.remove(), action ? 7000 : 3500);
}
export const fmtDate = (k, year) => { const [y, m, d] = k.split('-').map(Number); return `${year ? y + '년 ' : ''}${m}월 ${d}일`; };
export const fmtDow = i => '월화수목금토일'[i];
export function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = h('a', { href: url, download: name }); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
