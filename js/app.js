import * as store from './store.js';
import * as gh from './github.js';
import * as logos from './logos.js';
import { hideTip } from './charts.js';
import { h, icon, toast } from './ui.js';
import * as home from './views/home.js';
import * as records from './views/records.js';
import * as stats from './views/stats.js';
import * as challenge from './views/challenge.js';
import * as perf from './views/perf.js';
import * as settings from './views/settings.js';
import { loginFromLink } from './views/login.js';

const views = { home, records, stats, challenge, perf, settings };
const TABS = [['home', 'home', '홈'], ['records', 'calendar', '기록'], ['stats', 'chart', '통계'], ['challenge', 'trophy', '챌린지'], ['perf', 'bolt', '퍼포먼스']];
const $ = id => document.getElementById(id), view = $('view'), syncBtn = $('syncBtn');
let current = '';

const route = () => { const [name, ...args] = location.hash.replace(/^#\/?/, '').split('/'); return views[name] ? [name, args] : ['home', []]; };
function draw() {
  const [name, args] = route(), key = [name, ...args].join('/'), v = views[name], y = scrollY, focus = document.activeElement?.id;
  perf.stopTimer(); hideTip();
  view.replaceChildren(...[v.render(args, draw)].flat(Infinity).filter(Boolean));
  $('title').textContent = v.title; document.title = `${v.title} · F-LOG`;
  for (const a of $('tabbar').children) a.dataset.tab === name ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  name === 'settings' ? $('gearBtn').setAttribute('aria-current', 'page') : $('gearBtn').removeAttribute('aria-current');
  syncBtn.hidden = !gh.config();
  if (key !== current) { scrollTo(0, 0); if (current) view.focus({ preventScroll: true }); current = key; } else { scrollTo(0, y); if (focus) $(focus)?.focus(); }
}
let timer;
async function sync(manual) {
  if (!gh.config()) return;
  clearTimeout(timer); syncBtn.dataset.state = 'busy';
  try { await gh.sync(); syncBtn.dataset.state = 'ok'; if (manual) { toast('동기화했습니다'); draw(); } }
  catch (e) { syncBtn.dataset.state = 'error'; if (manual || e.status === 401) toast(e.message); }
}
$('tabbar').append(...TABS.map(([k, i, t]) => h('a', { class: 'tabbar__item', href: `#/${k}`, 'data-tab': k }, icon(i), t)));
$('gearBtn').append(icon('gear')); syncBtn.append(icon('cloud')); syncBtn.addEventListener('click', () => sync(true));

logos.load();
try { store.load(); } catch (e) { toast(e.message); }
// 다른 기기의 변경이 들어와도 입력 중인 시트·설정이나 돌아가는 타이머를 끊지 않는다. 다음 화면 이동 때 반영된다.
const busy = () => document.querySelector('dialog[open]') || route()[0] === 'settings' || perf.timerOn();
store.subscribe(origin => { if (origin !== 'remote' || !busy()) draw(); if (origin === 'local') { clearTimeout(timer); timer = setTimeout(sync, 4000); } });
addEventListener('hashchange', () => { loginFromLink(); draw(); });
addEventListener('error', e => toast(`오류: ${e.message}`));
addEventListener('unhandledrejection', e => toast(`오류: ${e.reason?.message || e.reason}`));
addEventListener('storage', e => { if (e.key === 'f45log.data') { store.load(); draw(); } }); // 다른 탭에서 고친 내용 반영
document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (route()[0] === 'home' && !document.querySelector('dialog[open]')) draw(); sync(); } });
setInterval(() => { if (!document.hidden && route()[0] === 'home' && !document.querySelector('dialog[open]')) draw(); }, 60000);
loginFromLink(); draw(); sync();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
