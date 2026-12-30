import * as M from '../model.js';
import * as store from '../store.js';
import * as gh from '../github.js';
import { loginSheet } from './login.js';
import { h, bar, btn, empty, icon, notice, prog as progTile, section, typeTag, fmtDate } from '../ui.js';
import { sessionItem } from './records.js';
import { editSession, guessProgram, typeFor } from './session.js';
import { importSheet } from './settings.js';

export const title = '오늘';
const left = ms => { const m = Math.ceil(ms / 60000); return m >= 60 ? `${Math.floor(m / 60)}시간 ${m % 60}분` : `${m}분`; };

export function render() {
  const d = store.get(), p = d.profile, now = new Date(), today = M.toKey(now);
  if (!d.sessions.length && !p.baseline) {
    if (gh.config()) return [empty('내 기록을 불러오는 중입니다…', btn('다시 시도', () => document.getElementById('syncBtn').click(), '', 'cloud'))];
    return [empty('내 계정으로 로그인하면 지금까지의 기록이 바로 나옵니다.', btn('로그인', loginSheet, 'btn--primary', 'login'),
      btn('로그인 없이 첫 출석 기록', () => editSession(null, today), '', 'plus'), btn('백업·엑셀 가져오기', () => importSheet(), 'btn--ghost', 'upload'))];
  }
  const total = M.totalCount(d), goal = Math.floor(total / 50) * 50 + 50, wk = M.weekSummary(d.sessions, today);
  const done = d.sessions.filter(s => s.date === today), prog = guessProgram(d.sessions, today), type = done[0]?.type || typeFor(d.sessions, prog, today);
  const rec = M.recovery(d.sessions, now, p.recoveryHours), shoe = p.shoes[type], cautions = p.cautions.filter(c => c.when === 'all' || c.when === type);
  const ev = p.goalEvent, dday = ev && M.diffDays(today, ev.date), streak = M.weekStreak(d.sessions, today);

  const gauge = rec && M.diffDays(rec.last.date, today) <= 14 ? M.recoveryGauge(rec, p.recoveryHours) : null;

  return [
    h('div', { class: 'card card--hero' },
      h('div', { class: 'card__label' }, h('span', {}, '누적 출석'), p.studio && h('span', {}, p.studio)),
      h('div', { class: 'card__value' }, String(total), h('span', { class: 'stat__unit' }, '회')),
      h('div', { class: 'bar', role: 'img', 'aria-label': `${goal}회까지 ${goal - total}회` }, h('div', { class: 'bar__fill', vars: { '--v': String((total % 50) / 50) } })),
      h('div', { class: 'card__sub' }, `${goal}회까지 ${goal - total}회`),
      h('div', { class: 'milestones', role: 'list', 'aria-label': '출석 마일스톤' }, M.milestones(total).map(x => h('span', { class: 'milestone', role: 'listitem', 'data-state': x.state, 'aria-label': `${x.n}회 ${{ done: '달성', next: '다음 목표', locked: '아직' }[x.state]}` }, x.state === 'done' && icon('medal'), h('span', { class: 'milestone__num' }, String(x.n))))),
      streak > 1 && h('div', { class: 'row card__sub' }, icon('flame'), h('span', {}, `주 3회 이상 ${streak}주 연속`))),
    btn(done.length ? '한 번 더 기록' : '오늘 출석 기록', () => editSession(null, today), 'btn--primary big', 'check'),
    section('이번 주', h('span', {}, `${wk.count} / ${p.weeklyCap}회`),
      h('div', { class: 'week' }, wk.days.map(x => h('div', { class: 'week__day', 'data-count': Math.min(3, x.items.length), 'data-type': x.items[0]?.type, 'data-today': x.date === today ? 'true' : null, 'aria-label': `${x.name}요일 ${x.items.length}회` },
        h('span', { class: 'week__name' }, x.name), h('span', { class: 'week__mark' }, x.items.length > 1 ? String(x.items.length) : x.items.length ? '✓' : '')))),
      wk.count > p.weeklyCap && h('p', { class: 'hint' }, `주 ${p.weeklyCap}회를 넘겼습니다. 회복도 훈련입니다.`)),
    section(`오늘 ${M.DOW[M.dowIndex(today)]}요일`, typeTag(type),
      h('div', { class: 'card' },
        h('div', { class: 'row' }, progTile(done[0]?.program || prog, type), h('div', { class: 'grow' }, h('div', { class: 'item__title' }, done.length ? done.map(s => s.program || '프로그램 미기록').join(', ') : prog || '프로그램 미정'), h('div', { class: 'hint' }, done.length ? '오늘 완료' : prog ? '지난주 같은 요일 기준 예상' : '요일 편성 기준 유형입니다'))),
        shoe && h('div', { class: 'row' }, icon(type === 'strength' ? 'shoe-lift' : 'shoe-run'), h('span', {}, h('b', {}, shoe))),
        cautions.length > 0 && h('div', { class: 'row' }, icon('shield'), h('ul', { class: 'steps' }, cautions.map(c => h('li', { class: 'card__sub' }, c.text)))))),
    h('div', { class: 'grid-2' },
      h('div', { class: 'card', 'data-state': gauge?.state }, h('div', { class: 'card__label' }, `회복 ${p.recoveryHours}시간`),
        !gauge ? h('div', { class: 'card__sub' }, '최근 시간 기록이 없습니다')
          : [h('div', { class: 'item__title' }, icon(rec.ready ? 'check' : 'clock'), rec.ready ? '회복 완료' : left(rec.left)), bar(gauge.ratio), h('div', { class: 'card__sub' }, rec.ready ? `마지막 ${fmtDate(rec.last.date)} ${rec.last.time}` : `${fmtDate(M.toKey(rec.readyAt))} ${String(rec.readyAt.getHours()).padStart(2, '0')}:${String(rec.readyAt.getMinutes()).padStart(2, '0')}부터 권장`)]),
      ev && dday >= 0 ? h('a', { class: 'card', href: '#/perf/hyrox' }, h('div', { class: 'card__label' }, icon('flag'), h('span', { class: 'spacer' })), h('div', { class: 'card__value' }, dday ? `D-${dday}` : 'D-DAY'), h('div', { class: 'card__sub' }, ev.name)) : h('a', { class: 'card', href: '#/settings' }, h('div', { class: 'card__label' }, '목표 대회'), h('div', { class: 'card__sub' }, '설정에서 대회를 등록하세요'))),
    gapNotice(d, today),
    checks(d, today),
    section('최근 기록', h('a', { class: 'linkbtn', href: '#/records' }, '전체'), h('ul', { class: 'list' }, d.sessions.filter(s => s.date <= today).slice(-3).reverse().map(s => sessionItem(s, d.sessions)))),
  ];
}
/** 보충제·회복 원탭 체크. 항목은 설정에서 정한다. */
function checks(d, today) {
  const list = d.profile.routines; if (!list.length) return null;
  const id = `day-${today}`, done = new Set(d.daily.find(x => x.id === id)?.done), n = list.filter(r => done.has(r.id)).length;
  const flip = k => { done.has(k) ? done.delete(k) : done.add(k); store.put('daily', { id, date: today, done: [...done] }); };
  return section('오늘 챙길 것', h('span', { 'aria-live': 'polite' }, `${n} / ${list.length}`), h('div', { class: 'card checks' }, Object.entries(M.ROUTINE_GROUPS).map(([g, label]) => {
    const items = list.filter(r => r.group === g);
    return items.length > 0 && h('div', { class: 'checks__group' }, h('div', { class: 'checks__label' }, icon(g === 'recovery' ? 'shield' : 'pill'), label),
      h('div', { class: 'chips' }, items.map(r => h('button', { type: 'button', class: 'chip', id: `rt-${r.id}`, 'aria-pressed': String(done.has(r.id)), onclick: () => flip(r.id) }, done.has(r.id) && icon('check'), r.text))));
  })));
}
/** 공식 누적과 보유 기록의 차이를 숨기지 않고 알린다. */
export function gapNotice(d, today) {
  const b = d.profile.baseline; if (!b) return null;
  const have = d.sessions.filter(s => s.date <= b.date), miss = b.count - have.length;
  if (miss <= 0) return null;
  const last = have[have.length - 1]?.date;
  return notice('', icon('download'), h('div', { class: 'stack' }, h('span', {}, `누적 ${b.count}회 중 ${miss}회는 상세 기록이 없습니다.${last && M.diffDays(last, today) > 7 ? ` ${fmtDate(last, true)} 이후가 비어 있습니다.` : ''}`), h('div', {}, btn('기록 채우기', () => importSheet(), '', 'upload'))));
}
