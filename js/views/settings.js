import * as M from '../model.js';
import * as store from '../store.js';
import * as gh from '../github.js';
import { parseTable, toCSV } from '../importer.js';
import { h, btn, confirmSheet, download, field, icon, input, notice, num, numInput, section, seg, sheet, toast } from '../ui.js';

export const title = '설정';
const day = () => M.toKey(new Date());

export function render(_, redraw) {
  const d = store.get(), p = d.profile, cfg = gh.config();
  const f = { name: input({ value: p.name, maxlength: 20 }), studio: input({ value: p.studio, maxlength: 30 }), bc: numInput(p.baseline?.count, { step: 1, min: 0 }), bd: input({ type: 'date', value: p.baseline?.date || '' }), cap: numInput(p.weeklyCap, { step: 1, min: 1, max: 14 }), hrs: numInput(p.recoveryHours, { step: 1, min: 1, max: 72 }), en: input({ value: p.goalEvent?.name || '', maxlength: 40 }), ed: input({ type: 'date', value: p.goalEvent?.date || '' }) };
  const shoes = M.TYPE_KEYS.map(t => [t, input({ value: p.shoes[t] || '', maxlength: 40 })]), caut = M.TYPE_KEYS.concat('all').map(t => { const a = h('textarea', { class: 'input', placeholder: '한 줄에 하나씩' }); a.value = p.cautions.filter(c => c.when === t).map(c => c.text).join('\n'); return [t, a]; });
  const lines = (v, ph = '한 줄에 하나씩') => { const a = h('textarea', { class: 'input', placeholder: ph }); a.value = v; return a; };
  const routines = Object.entries(M.ROUTINE_GROUPS).map(([g, l]) => [g, l, lines(p.routines.filter(r => r.group === g).map(r => r.text).join('\n'))]);
  const run = [['cadence', '목표 케이던스 (spm)'], ['cadenceMin', '경고 케이던스 (미만)'], ['hrLow', '회복 심박 하한'], ['hrHigh', '회복 심박 상한']].map(([k, l]) => [k, l, numInput(p.runTarget[k], { step: 1, min: 0 })]);
  const bw = numInput(p.bodyWeight, { min: 0 }), partner = input({ value: p.partner, maxlength: 10 });
  // 문구가 그대로면 같은 id를 써서 지난 체크가 끊기지 않게 한다
  const readRoutines = () => routines.flatMap(([group, , a]) => [...new Set(a.value.split('\n').map(t => t.trim()).filter(Boolean))].map(text => p.routines.find(r => r.group === group && r.text === text) || { id: M.uid('r'), group, text }));
  const goals = [['weight', '체중 (kg)'], ['muscle', '골격근량 (kg)'], ['fatPct', '체지방률 (%)'], ['score', '인바디 점수']].map(([k, l]) => [k, l, numInput(p.goals[k])]);
  const saveProfile = () => {
    if ((f.bc.value && !M.isDate(f.bd.value)) || !(num(f.cap) >= 1) || !(num(f.hrs) >= 1)) { toast('누적 기준일, 주간 목표, 회복 시간을 확인해 주세요'); return; }
    store.setProfile({ name: f.name.value.trim(), studio: f.studio.value.trim(), baseline: f.bc.value ? { count: Math.round(num(f.bc)), date: f.bd.value } : null, weeklyCap: num(f.cap), recoveryHours: num(f.hrs), goalEvent: f.en.value.trim() && M.isDate(f.ed.value) ? { ...p.goalEvent, name: f.en.value.trim(), date: f.ed.value } : null,
      shoes: Object.fromEntries(shoes.map(([k, e]) => [k, e.value.trim()])), cautions: caut.flatMap(([when, a]) => a.value.split('\n').map(t => t.trim()).filter(Boolean).map(text => ({ when, text }))), goals: Object.fromEntries(goals.map(([k, , e]) => [k, num(e)])),
      routines: readRoutines(), runTarget: Object.fromEntries(run.map(([k, , e]) => [k, num(e)])), bodyWeight: num(bw), partner: partner.value.trim() });
    toast('저장했습니다');
  };
  const nG = d.sessions.filter(s => s.source === 'glofox' || s.externalId).length;
  return [
    section('GitHub 동기화', null, h('div', { class: 'card' }, cfg ? [h('div', { class: 'row' }, icon('cloud'), h('b', {}, cfg.repo)), h('div', { class: 'card__sub' }, cfg.lastSync ? `마지막 동기화 ${new Date(cfg.lastSync).toLocaleString('ko-KR')}` : '아직 동기화하지 않았습니다'),
      h('div', { class: 'row' }, btn('지금 동기화', () => document.getElementById('syncBtn').click(), 'btn--primary', 'cloud'), btn('연결 해제', () => { gh.setConfig(null); redraw(); toast('이 기기의 토큰을 지웠습니다'); }, 'btn--ghost'))]
      : [h('p', { class: 'card__sub' }, '비공개 저장소에 기록을 보관하면 휴대폰과 PC에서 함께 쓸 수 있습니다.'), btn('저장소 연결', () => connect(redraw), 'btn--primary', 'cloud')])),
    section('F45 - Korea (new) 연동', null, h('div', { class: 'card' }, h('div', { class: 'row' }, icon(nG ? 'check' : 'clock'), h('b', {}, nG ? `앱 출석 ${nG}건 연동됨` : 'API 키 대기 중')),
      h('p', { class: 'card__sub' }, '이 앱은 Glofox 플랫폼입니다. 공식 API 키는 지점 관리자만 신청할 수 있어 다니는 지점의 발급이 필요합니다. 키를 비공개 저장소에 등록하면 매일 출석을 자동으로 가져옵니다. 그 전에는 아래에서 표를 붙여넣어 채울 수 있습니다.'))),
    section('데이터', null, h('div', { class: 'card' }, h('div', { class: 'card__sub' }, `상세 기록 ${d.sessions.length}회 · 이 기기에 저장됨`), btn('가져오기 (백업·엑셀·CSV)', () => importSheet(), '', 'upload'),
      btn('전체 백업 (JSON)', () => download(`flog-backup-${day()}.json`, JSON.stringify(d, null, 1), 'application/json'), '', 'download'), btn('출석 내보내기 (CSV)', () => download(`flog-sessions-${day()}.csv`, toCSV(d.sessions, M.TYPES), 'text/csv'), '', 'download'))),
    section('화면', null, seg([['auto', '시스템'], ['dark', '어둡게'], ['light', '밝게']], localStorage.getItem('f45log.theme') || 'auto', v => { if (v === 'auto') { localStorage.removeItem('f45log.theme'); delete document.documentElement.dataset.theme; } else { localStorage.setItem('f45log.theme', v); document.documentElement.dataset.theme = v; } }, '테마')),
    section('내 정보', null, h('div', { class: 'card' }, h('div', { class: 'grid-2' }, field('이름', f.name), field('스튜디오', f.studio), field('공식 누적 (회)', f.bc), field('누적 기준일', f.bd), field('주간 목표', f.cap), field('회복 기준 (시간)', f.hrs)), h('p', { class: 'hint' }, '홈의 누적은 공식 누적에 기준일 다음 날부터의 기록을 더한 값입니다.'), field('목표 대회', f.en), h('div', { class: 'grid-2' }, field('대회일', f.ed), field('더블스 파트너', partner)), field('체중 (kg)', bw, '인바디 기록이 없을 때 체중 대비 비율 계산에 씁니다'))),
    section('오늘 챙길 것 (홈 체크)', null, h('div', { class: 'card' }, routines.map(([, l, a]) => field(l, a)))),
    section('러닝 기준', null, h('div', { class: 'card' }, h('div', { class: 'grid-2' }, run.map(([, l, e]) => field(l, e))))),
    section('신발', null, h('div', { class: 'card' }, shoes.map(([t, e]) => field(M.TYPES[t], e)))),
    section('몸 상태 주의 문구', null, h('div', { class: 'card' }, caut.map(([t, e]) => field(t === 'all' ? '항상 표시' : `${M.TYPES[t]}인 날`, e)))),
    section('신체 목표', null, h('div', { class: 'card' }, h('div', { class: 'grid-2' }, goals.map(([, l, e]) => field(l, e))))),
    btn('저장', saveProfile, 'btn--primary big', 'check'),
    btn('이 기기의 데이터 지우기', () => confirmSheet('데이터 지우기', '이 기기에 저장된 기록과 GitHub 토큰을 지웁니다. GitHub에 올린 데이터는 남습니다. 먼저 백업하세요.', '지우기', () => { gh.setConfig(null); store.wipe(); location.hash = '#/home'; }), 'btn--danger', 'trash'),
  ];
}
// GitHub의 공식 미리 채우기 주소. 저장소 선택만은 주소로 정할 수 없어 사용자가 직접 고른다.
const tokenUrl = owner => `https://github.com/settings/personal-access-tokens/new?${new URLSearchParams({ name: 'F-LOG', description: 'F-LOG 운동기록 동기화', ...(owner && { target_name: owner }), expires_in: '366', contents: 'write' })}`;
function connect(redraw) {
  const host = /^([\w-]+)\.github\.io$/.exec(location.hostname)?.[1], link = h('a', { class: 'btn', href: tokenUrl(host), target: '_blank', rel: 'noopener noreferrer' }, icon('cloud'), '토큰 만들기 (새 창)');
  const repo = input({ value: host ? `${host}/f45-data` : '', oninput: e => { link.href = tokenUrl(/^([\w-]+)\//.exec(e.target.value.trim())?.[1]); }, placeholder: '아이디/f45-data', autocapitalize: 'off', autocomplete: 'off', spellcheck: 'false' }), token = input({ type: 'password', placeholder: 'github_pat_…', autocomplete: 'off' }), msg = h('div', { 'aria-live': 'polite' });
  sheet('GitHub 저장소 연결', () => [field('비공개 저장소', repo), h('p', { class: 'hint' }, '새 창에서 Repository access를 Only select repositories로 바꿔 이 저장소 하나만 고른 뒤, 맨 아래 Generate token을 누르고 복사해 오세요. 이름과 권한은 미리 채워집니다.'), link, field('토큰', token, '이 기기에만 저장됩니다. 1년 뒤 만료되면 다시 만들면 됩니다.'), msg], close => [btn('연결', async e => {
    const cfg = { repo: repo.value.trim(), token: token.value.trim() }, b = e.currentTarget;
    if (!/^[\w.-]+\/[\w.-]+$/.test(cfg.repo) || !cfg.token) { msg.replaceChildren(notice('warn', '저장소는 아이디/이름 형식으로, 토큰도 함께 넣어 주세요.')); return; }
    b.disabled = true;
    try { await gh.check(cfg); gh.setConfig(cfg); close(); redraw(); document.getElementById('syncBtn').click(); } catch (x) { msg.replaceChildren(notice('warn', x.message)); b.disabled = false; }
  }, 'btn--primary')]);
}
export function importSheet() {
  const file = input({ type: 'file', accept: '.json,.csv,.tsv,.txt' }), text = h('textarea', { class: 'input pasted', placeholder: 'Date\tTime\tProgram\tType\tComments' }), msg = h('div', { 'aria-live': 'polite' });
  sheet('기록 가져오기', () => [field('파일', file, '이 앱의 백업(JSON) 또는 CSV'), field('또는 엑셀에서 복사해 붙여넣기', text, '머리글(Date, Time, Program…) 줄을 함께 복사하면 열 순서가 달라도 됩니다. 이미 있는 날짜·시간은 중복으로 넣지 않습니다.'), msg], close => [btn('가져오기', async () => {
    try {
      const raw = file.files[0] ? await file.files[0].text() : text.value;
      if (!raw.trim()) throw new Error('파일을 고르거나 표를 붙여넣어 주세요.');
      if (raw.trim().startsWith('{')) { const r = store.importBackup(JSON.parse(raw)); close(); toast(`출석 ${r.added}회를 가져왔습니다${r.dropped ? ` (형식 오류 ${r.dropped}건 제외)` : ''}`); return; }
      const { rows, bad } = parseTable(raw, new Date().toISOString());
      if (!rows.length) throw new Error('날짜를 읽을 수 있는 줄이 없습니다. 날짜는 2026.3.1 또는 2026-03-01 형식이어야 합니다.');
      const r = M.mergeExternal(store.get(), rows); store.replace(r.data); close(); toast(`${r.added}회 추가, ${r.linked + r.skipped}회 중복${bad ? `, ${bad}줄 제외` : ''}`);
    } catch (e) { msg.replaceChildren(notice('warn', e instanceof SyntaxError ? 'JSON 파일이 손상되었습니다.' : e.message)); }
  }, 'btn--primary', 'upload')]);
}
