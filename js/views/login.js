// 로그인: 내 비공개 저장소의 열쇠(토큰)를 이 기기에 한 번 저장한다. 그 뒤로는 앱을 열면 기록이 바로 나온다.
import * as M from '../model.js';
import * as store from '../store.js';
import * as gh from '../github.js';
import { qrMatrix } from '../qr.js';
import { h, s, btn, field, icon, input, notice, sheet, toast } from '../ui.js';

const REPO = /^[\w.-]+\/[\w.-]+$/;
// GitHub의 공식 미리 채우기 주소. 저장소 선택만은 주소로 정할 수 없어 사용자가 직접 고른다.
const tokenUrl = owner => `https://github.com/settings/personal-access-tokens/new?${new URLSearchParams({ name: 'F-LOG', description: 'F-LOG 운동기록 동기화', ...(owner && { target_name: owner }), expires_in: '366', contents: 'write' })}`;
const host = () => /^([\w-]+)\.github\.io$/.exec(location.hostname)?.[1];

async function login(cfg) {
  await gh.check(cfg); gh.setConfig(cfg);
  await gh.sync(); location.hash = '#/home'; dispatchEvent(new Event('hashchange'));
  toast(`로그인했습니다. 누적 ${M.totalCount(store.get())}회`);
}
const attempt = (cfg, msg, close) => async e => {
  const b = e.currentTarget, c = cfg(); if (!c) return;
  b.disabled = true; msg.replaceChildren(h('p', { class: 'hint' }, '기록을 불러오는 중입니다…'));
  try { await login(c); close(); } catch (x) { msg.replaceChildren(notice('warn', x.message)); b.disabled = false; }
};
export function loginSheet() {
  const link = h('a', { class: 'btn', href: tokenUrl(host()), target: '_blank', rel: 'noopener noreferrer' }, icon('cloud'), '열쇠 만들기 (GitHub 새 창)'), msg = h('div', { 'aria-live': 'polite' });
  const repo = input({ value: host() ? `${host()}/f45-data` : '', oninput: e => { link.href = tokenUrl(/^([\w-]+)\//.exec(e.target.value.trim())?.[1]); }, placeholder: '아이디/f45-data', autocapitalize: 'off', autocomplete: 'username', spellcheck: 'false' }), token = input({ type: 'password', placeholder: 'github_pat_…', autocomplete: 'current-password' });
  sheet('내 계정으로 로그인', () => [h('p', { class: 'hint' }, '이미 로그인한 기기가 있으면 그 기기의 설정에서 "다른 기기 로그인"을 눌러 나온 QR을 이 휴대폰 카메라로 찍으세요. 아래 입력이 필요 없습니다.'),
    field('계정/기록 저장소', repo), field('열쇠 (GitHub 토큰)', token, '이 기기에만 저장됩니다. 처음 한 번만 넣으면 됩니다.'),
    h('details', {}, h('summary', {}, '열쇠가 없다면'), h('p', { class: 'hint' }, '새 창에서 Repository access를 Only select repositories로 바꿔 이 저장소 하나만 고른 뒤, 맨 아래 Generate token을 누르고 복사해 오세요. 이름과 권한은 미리 채워집니다.'), link), msg],
  close => [btn('로그인', attempt(() => {
    const c = { repo: repo.value.trim(), token: token.value.trim() }; if (REPO.test(c.repo) && c.token) return c;
    msg.replaceChildren(notice('warn', '저장소는 아이디/이름 형식으로, 열쇠도 함께 넣어 주세요.')); return null;
  }, msg, close), 'btn--primary', 'login')]);
}
/** QR로 열린 주소(#/login/계정/저장소/열쇠). 남이 보낸 링크로 엉뚱한 저장소에 연결되지 않게 계정을 보여 주고 확인받는다. */
export function loginFromLink() {
  const m = /^#\/login\/([\w.-]+)\/([\w.-]+)\/([\w-]+)$/.exec(location.hash); if (!m) return false;
  history.replaceState(null, '', '#/home'); // 열쇠가 주소창과 방문 기록에 남지 않게 바로 지운다
  const cfg = { repo: `${m[1]}/${m[2]}`, token: m[3] }, n = store.get().sessions.length, now = gh.config(), msg = h('div', { 'aria-live': 'polite' });
  sheet('이 기기에서 로그인', () => [h('p', {}, h('b', {}, cfg.repo), ' 계정의 기록을 이 기기에 불러옵니다.'), h('p', { class: 'hint' }, '본인 계정이 맞을 때만 누르세요.'),
    (n > 0 || (now && now.repo !== cfg.repo)) && notice('warn', icon('shield'), h('span', {}, `이 기기에 있는 출석 ${n}회가 이 계정의 기록과 합쳐집니다.`)), msg], close => [btn('로그인', attempt(() => cfg, msg, close), 'btn--primary', 'login')]);
  return true;
}
export function shareLogin() {
  const cfg = gh.config(), m = qrMatrix(`${location.origin}${location.pathname}#/login/${cfg.repo}/${cfg.token}`), n = m.length;
  const d = m.map((r, y) => r.map((v, x) => (v ? `M${x + 4} ${y + 4}h1v1h-1z` : '')).join('')).join('');
  const qr = s('svg', { class: 'qr', viewBox: `0 0 ${n + 8} ${n + 8}`, role: 'img', 'aria-label': '로그인 QR 코드', 'shape-rendering': 'crispEdges' }, s('rect', { class: 'qr__bg', width: n + 8, height: n + 8 }), s('path', { class: 'qr__fg', d }));
  sheet('다른 기기 로그인', close => { setTimeout(close, 120000); return [h('p', {}, '휴대폰 카메라로 찍고 열리는 주소를 누르세요.'), qr, notice('warn', icon('shield'), h('span', {}, '이 QR에는 내 기록을 열 수 있는 열쇠가 들어 있습니다. 캡처하거나 다른 사람에게 보여 주지 마세요. 2분 뒤 자동으로 닫힙니다.'))]; });
}
