// 화면과 무관한 순수 로직. 날짜는 전부 'YYYY-MM-DD' 로컬 문자열로 다룬다.
export const TYPES = { strength: '근력', cardio: '유산소', hybrid: '하이브리드' };
export const TYPE_KEYS = Object.keys(TYPES);
export const DOW = ['월', '화', '수', '목', '금', '토', '일'];
// F45가 공지한 요일별 유형(월~일). 해마다 바뀌므로 시작한 날짜와 함께 둔다. 같은 프로그램도 때에 따라 유형이 달라서 이름이 아니라 날짜로 정한다.
const C = 'cardio', S = 'strength', H = 'hybrid';
const DOW_TYPE = [['2027-01-04', [H, S, H, S, H, H, S]], ['2026-01-05', [H, S, C, S, H, H, S]], ['', [C, S, C, S, H, H, S]]];
const DAY = 86400000;
const pad = n => String(n).padStart(2, '0');

export const toDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const toKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return toKey(d); };
export const dowIndex = s => (toDate(s).getDay() + 6) % 7; // 월=0
export const weekStart = s => addDays(s, -dowIndex(s));
export const diffDays = (a, b) => Math.round((toDate(b) - toDate(a)) / DAY);
export const plannedType = s => DOW_TYPE.find(([from]) => s >= from)[1][dowIndex(s)];
export const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && toKey(toDate(s)) === s;
export const isTime = s => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);

export function emptyData() {
  return {
    app: 'f45log', version: 1,
    profile: { name: '', studio: '', baseline: null, weeklyCap: 5, recoveryHours: 24, shoes: {}, cautions: [], goals: {}, goalEvent: null, roadmap: [], routines: [], runTarget: {}, bodyWeight: null, partner: '', updatedAt: '' },
    sessions: [], strength: [], inbody: [], peak: [], challenges: [], cross: [], daily: [], deleted: {},
  };
}
export const LISTS = ['sessions', 'strength', 'inbody', 'peak', 'challenges', 'cross', 'daily'];

/** 외부에서 온 JSON을 검증해 안전한 형태로 만든다. 못 쓰는 항목은 버리고 개수를 센다. */
export function normalize(raw) {
  if (!raw || typeof raw !== 'object' || raw.app !== 'f45log') throw new Error('이 앱의 백업 파일이 아닙니다.');
  if (raw.version > 1) throw new Error('더 새로운 버전의 앱에서 만든 파일입니다. 앱을 새로고침해 주세요.');
  const out = emptyData();
  let dropped = 0;
  if (raw.profile && typeof raw.profile === 'object') out.profile = { ...out.profile, ...raw.profile };
  if (raw.deleted && typeof raw.deleted === 'object') out.deleted = { ...raw.deleted };
  for (const k of LISTS) {
    for (const r of Array.isArray(raw[k]) ? raw[k] : []) {
      const dateOk = k === 'challenges' ? isDate(r?.start || '') : isDate(r?.date || '');
      if (!r || typeof r.id !== 'string' || !dateOk) { dropped++; continue; }
      const x = { ...r, updatedAt: r.updatedAt || '' };
      if (k === 'sessions') {
        if (!TYPES[x.type]) { x.type = plannedType(x.date); x.typeSource = 'weekday'; }
        if (!isTime(x.time || '')) x.time = '';
        x.program = String(x.program ?? '');
        x.coach = coachesOf(x).join(', ');
      }
      if (k === 'cross' && !KINDS[x.kind]) x.kind = 'other';
      if (k === 'daily') x.done = Array.isArray(x.done) ? x.done.filter(i => typeof i === 'string') : [];
      out[k].push(x);
    }
  }
  out.sessions = sortSessions(out.sessions);
  return { data: out, dropped };
}

/** 두 기기의 데이터를 합친다. 같은 id는 updatedAt이 늦은 쪽, 삭제는 삭제 시각이 더 늦을 때만 이긴다. */
export function merge(a, b) {
  const out = emptyData();
  out.profile = (b.profile?.updatedAt || '') > (a.profile?.updatedAt || '') ? b.profile : a.profile;
  for (const src of [a.deleted, b.deleted]) for (const [id, t] of Object.entries(src || {})) if (t > (out.deleted[id] || '')) out.deleted[id] = t;
  for (const k of LISTS) {
    const m = new Map();
    for (const r of [...(a[k] || []), ...(b[k] || [])]) {
      const p = m.get(r.id);
      if (!p || r.updatedAt > p.updatedAt) m.set(r.id, r);
    }
    out[k] = [...m.values()].filter(r => !(out.deleted[r.id] >= r.updatedAt && out.deleted[r.id]));
  }
  out.sessions = sortSessions(out.sessions);
  return out;
}

const skey = s => `${s.date} ${s.time || '99:99'} ${s.id}`;
export const sortSessions = list => [...list].sort((x, y) => (skey(x) < skey(y) ? -1 : 1));

/** Glofox 등 외부 출석을 합친다. 날짜+시간이 같은 수기 기록이 있으면 새로 만들지 않고 연결만 한다. */
/** 한 수업에 코치가 둘일 수 있어 쉼표로 나눠 적는다. */
export const coachesOf = s => [...new Set(String(s.coach ?? '').split(/[,/&]/).map(t => t.trim()).filter(Boolean))];
export function countCoaches(list) {
  const m = new Map(); for (const s of list) for (const c of coachesOf(s)) m.set(c, (m.get(c) || 0) + 1);
  return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

export function mergeExternal(data, incoming) {
  const byId = new Set(data.sessions.map(s => s.id));
  const slot = new Map(data.sessions.filter(s => s.time).map(s => [`${s.date} ${s.time}`, s]));
  let added = 0, linked = 0, skipped = 0;
  const sessions = [...data.sessions];
  // 시간이 빈 기록은 날짜+프로그램으로 짝을 찾는다. 하루 두 번 같은 프로그램일 수 있어 한 건은 한 번만 짝짓는다.
  const ids = new Set(incoming.map(s => s.id)), key = s => `${s.date} ${(s.program || '').trim().toLowerCase()}`, untimed = new Map();
  for (const s of data.sessions) if (!s.time && !ids.has(s.id) && !ids.has(s.externalId)) untimed.set(key(s), [...(untimed.get(key(s)) || []), s]);
  for (const s of incoming) {
    if (byId.has(s.id) || data.deleted[s.id] || sessions.some(x => x.externalId === s.id)) { skipped++; continue; }
    const same = (s.time && slot.get(`${s.date} ${s.time}`)) || untimed.get(key(s))?.shift();
    if (same) {
      const i = sessions.findIndex(x => x.id === same.id);
      sessions[i] = { ...same, externalId: s.id, time: same.time || s.time, program: same.program || s.program, coach: same.coach || s.coach || '', updatedAt: s.updatedAt };
      linked++;
    } else { sessions.push(s); byId.add(s.id); added++; }
  }
  return { data: { ...data, sessions: sortSessions(sessions) }, added, linked, skipped };
}

// ── 집계 ──────────────────────────────────────────────
/** 공식 누적을 확인한 뒤의 기록인지. 확인한 시각까지 알면 같은 날 뒤 수업도 포함한다. */
export const afterBaseline = (s, b) => s.date > b.date || (s.date === b.date && !!b.time && s.time > b.time);
/** 누적 출석. 기준값(날짜까지의 공식 누적)이 있으면 그 뒤 기록만 더한다. */
export function totalCount(data) {
  const b = data.profile.baseline;
  if (!b || !isDate(b.date || '')) return data.sessions.length;
  return b.count + data.sessions.filter(s => afterBaseline(s, b)).length;
}
export function byDate(sessions) {
  const m = new Map();
  for (const s of sessions) m.has(s.date) ? m.get(s.date).push(s) : m.set(s.date, [s]);
  return m;
}
export function weekSummary(sessions, day) {
  const start = weekStart(day), map = byDate(sessions);
  const days = DOW.map((name, i) => { const date = addDays(start, i); return { name, date, items: map.get(date) || [] }; });
  return { start, days, count: days.reduce((n, d) => n + d.items.length, 0), activeDays: days.filter(d => d.items.length).length };
}
/** 연속 주: 주 min회 이상 채운 주가 몇 주 이어졌는지. 진행 중인 이번 주는 아직 못 채웠어도 끊지 않는다. */
export function weekStreak(sessions, today, min = 3) {
  const c = new Map();
  for (const s of sessions) { const w = weekStart(s.date); c.set(w, (c.get(w) || 0) + 1); }
  let w = weekStart(today), n = 0;
  if ((c.get(w) || 0) < min) w = addDays(w, -7);
  while ((c.get(w) || 0) >= min) { n++; w = addDays(w, -7); }
  return n;
}
/** 마지막 세션 시작부터 필요한 회복 시간까지 남은 ms. 시간 미기록이면 판단하지 않는다. */
export function recovery(sessions, now, hours = 24) {
  const past = sortSessions(sessions).filter(s => s.time && at(s) <= now);
  const last = past[past.length - 1];
  if (!last) return null;
  const readyAt = new Date(at(last).getTime() + hours * 3600000);
  return { last, readyAt, left: Math.max(0, readyAt - now), ready: readyAt <= now };
}
export function at(s) { const d = toDate(s.date); const [h, m] = (s.time || '00:00').split(':').map(Number); d.setHours(h, m); return d; }
/** 새 기록과 가장 가까운 앞·뒤 세션 간격이 회복 기준보다 짧으면 알려준다. */
export function gapWarning(sessions, cand, hours = 24) {
  if (!cand.time) return null;
  let best = null;
  for (const s of sessions) {
    if (s.id === cand.id || !s.time) continue;
    const gap = Math.abs(at(cand) - at(s)) / 3600000;
    if (gap < hours && (!best || gap < best.gap)) best = { gap, session: s };
  }
  return best;
}
export function monthly(sessions, months, endKey) {
  const out = [];
  const e = toDate(endKey);
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(e.getFullYear(), e.getMonth() - i, 1);
    out.push({ key: `${d.getFullYear()}-${pad(d.getMonth() + 1)}`, strength: 0, cardio: 0, hybrid: 0, total: 0 });
  }
  const ix = new Map(out.map(o => [o.key, o]));
  for (const s of sessions) { const o = ix.get(s.date.slice(0, 7)); if (o) { o[s.type]++; o.total++; } }
  return out;
}
export function countBy(sessions, fn) {
  const m = new Map();
  for (const s of sessions) { const k = fn(s); if (k) m.set(k, (m.get(k) || 0) + 1); }
  return [...m].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
}
export const doubles = sessions => [...byDate(sessions).values()].filter(v => v.length > 1).length;

// ── 챌린지 ────────────────────────────────────────────
export function newChallenge(start, days = 45) {
  return {
    id: uid('ch'), name: 'F45 Challenge', start, days,
    rules: { weeklyCap: 5, onePerDay: true, missionPoint: 1, dietPoint: 1, overPenalty: 1, specialPoint: 1, fatCap: 3, fatPointPerPct: 1, musclePointPerKg: 1 },
    log: {}, specials: [], counters: [], body: { startFat: null, endFat: null, startMuscle: null, endMuscle: null }, updatedAt: '',
  };
}
export const challengeEnd = c => addDays(c.start, c.days - 1);
const r1 = n => Math.round(n * 10) / 10;
export function scoreChallenge(c, sessions) {
  const R = c.rules, end = challengeEnd(c), map = byDate(sessions), weeks = [];
  for (let i = 0; i * 7 < c.days; i++) {
    const from = addDays(c.start, i * 7), len = Math.min(7, c.days - i * 7);
    let n = 0;
    for (let d = 0; d < len; d++) { const k = map.get(addDays(from, d))?.length || 0; n += R.onePerDay ? Math.min(1, k) : k; }
    const cap = Math.min(R.weeklyCap, len);
    weeks.push({ from, to: addDays(from, len - 1), count: n, cap, points: Math.min(n, cap) });
  }
  const log = Object.entries(c.log).filter(([d]) => d >= c.start && d <= end).map(([, v]) => v);
  const sum = f => log.reduce((n, v) => n + f(v), 0);
  const b = c.body, has = (x, y) => Number.isFinite(x) && Number.isFinite(y);
  const fatDrop = has(b.startFat, b.endFat) ? b.startFat - b.endFat : 0;
  const muscleUp = has(b.startMuscle, b.endMuscle) ? b.endMuscle - b.startMuscle : 0;
  const parts = {
    attendance: weeks.reduce((n, w) => n + w.points, 0),
    mission: sum(v => (v.mission && !v.rest ? R.missionPoint : 0)),
    diet: sum(v => (v.diet ? R.dietPoint : 0) - (v.over ? R.overPenalty : 0)),
    alcohol: sum(v => -Math.min(2, Math.max(0, v.alcohol || 0))) || 0,
    special: c.specials.length * R.specialPoint,
    fat: r1(Math.min(R.fatCap, Math.max(0, fatDrop * R.fatPointPerPct))),
    muscle: r1(Math.max(0, muscleUp * R.musclePointPerKg)),
  };
  const fatRaw = Math.max(0, fatDrop * R.fatPointPerPct);
  return { weeks, parts, fatRaw: r1(fatRaw), fatLeft: R.fatPointPerPct > 0 ? Math.max(0, r1((R.fatCap - fatRaw) / R.fatPointPerPct)) : 0, maxAttendance: weeks.reduce((n, w) => n + w.cap, 0), total: r1(Object.values(parts).reduce((a, x) => a + x, 0)), fatCapped: fatDrop * R.fatPointPerPct > R.fatCap };
}
export function counterStatus(counter, today, endKey) {
  const done = counter.entries.reduce((n, e) => n + e.n, 0), left = Math.max(0, counter.target - done);
  const daysLeft = Math.max(0, diffDays(today, endKey) + 1);
  return { done, left, ratio: counter.target ? Math.min(1, done / counter.target) : 0, perDay: left && daysLeft ? Math.ceil(left / daysLeft) : 0, daysLeft };
}

// ── 퍼포먼스 ──────────────────────────────────────────
export const PEAK_STATIONS = [['bike', '바이크 에르그', 'cal'], ['devils', '데빌스 + 런지', 'reps'], ['ski', '스키 에르그', 'cal'], ['shuttle', '셔틀 + 쓰러스터', '점'], ['row', '로잉 에르그', 'cal']];
/** 스테이션 일부만 남은 과거 기록은 total을 직접 적어 둔다. */
export const peakTotal = p => p.total ?? PEAK_STATIONS.reduce((n, [k]) => n + (Number(p.stations?.[k]) || 0), 0);
export const PEAK_CATS = { 'men-single': '남자 싱글', 'men-pair': '남자 더블', 'women-single': '여자 싱글', 'women-pair': '여자 더블', 'mixed-pair': '혼성 더블' };
/** 공식 티어(f45training.com/peak-500): [시작 점수, 이름] */
export const PEAK_TIERS = [[0, 'Competitor'], [300, 'Intermediate'], [400, 'Advanced'], [450, 'Pro'], [500, 'Elite']];
/** 스테이션마다 100이 끝. 다섯 개 모두 100이면 500 + 남은 시간으로 겨룬다. */
export function peakScore(p) {
  const points = peakTotal(p), full = PEAK_STATIONS.every(([k]) => p.stations?.[k] === 100);
  return { points, full, remain: full ? p.remain || 0 : 0, tier: PEAK_TIERS.filter(([n]) => points >= n).pop()[1] };
}
export const peakCompare = (a, b) => a.points - b.points || a.remain - b.remain;
export function peakNext(x) { const t = PEAK_TIERS.find(([n]) => n > x.points); return t ? { at: t[0], tier: t[1], left: t[0] - x.points } : null; }
/** 다섯 스테이션을 모두 아는 기록에서만 약한 곳을 말한다. 동점이면 모두 알려 준다. */
export function peakWeak(p) {
  if (!PEAK_STATIONS.every(([k]) => p.stations?.[k] != null)) return null;
  const low = Math.min(...PEAK_STATIONS.map(([k]) => p.stations[k])); return low < 100 ? { names: PEAK_STATIONS.filter(([k]) => p.stations[k] === low).map(x => x[1]), left: 100 - low } : null;
}
/** 셔틀 20회를 마쳐야 쓰러스터를 셀 수 있으므로 합계만으로 둘을 나눌 수 있다. */
export const shuttleSplit = v => ({ runs: Math.min(20, v), thrusters: Math.max(0, v - 20) });
/** Concept2 공식: 시간당 칼로리 = 와트 × 4 × 0.8604 + 300. 한 스테이션이 5분이라 12로 나눈다. */
export const ergWatts = cal => (cal * 12 - 300) / 3.4416, ergCal = w => (w * 3.4416 + 300) / 12, ergSplit = cal => 500 * Math.cbrt(2.8 / ergWatts(cal));
/** 동작 하나에 드는 시간(초) 추정. shuttle은 20회 전체. 목표를 나눌 때만 쓴다. */
export const PEAK_EST = { press: 5.5, lunge: 2, shuttle: 90 };
/** 모든 종목을 같은 비율(faster)로 빠르게 했을 때 target에 닿는 가장 작은 비율과 그때의 점수. 한 종목에 몰지 않아 가장 덜 무리한 배분이다. */
export function peakStrategy(st, target) {
  const { press, lunge, shuttle } = PEAK_EST, cost = i => (i % 20 < 8 ? press : lunge), keys = PEAK_STATIONS.map(([k]) => k);
  const at = p => { const g = {};
    for (const k of ['bike', 'ski', 'row']) g[k] = st[k] <= 25 ? st[k] * (1 + p) : ergCal(ergWatts(st[k]) * (1 + p));
    let n = st.devils, left = Array.from({ length: n }, (_, i) => cost(i)).reduce((a, b) => a + b, 0) * p; while (left >= cost(n)) left -= cost(n++); g.devils = n;
    g.shuttle = st.shuttle < 20 ? st.shuttle * (1 + p) : 20 + (st.shuttle - 20) * (300 * (1 + p) - shuttle) / (300 - shuttle);
    return Object.fromEntries(keys.map(k => [k, Math.min(100, Math.floor(g[k] + 1e-9))])); };
  for (let i = 0; i <= 2000; i++) { const goals = at(i / 1000); let over = keys.reduce((n, k) => n + goals[k], 0) - target; if (over < 0) continue;
    for (const k of ['ski', 'row', 'bike', 'shuttle', 'devils']) while (over > 0 && goals[k] > st[k]) { goals[k]--; over--; } // 반올림으로 넘친 점수는 돌려준다
    return { faster: i / 1000, goals }; }
  return null;
}
/** 부문·규격. 예전 기록은 자유 입력 이름에서 읽어 낸다. */
export function peakDivision(p) {
  if (PEAK_CATS[p.cat]) return { cat: p.cat, level: p.level || '' };
  const n = String(p.name || '').toLowerCase(), who = /mixed|혼성/.test(n) ? 'mixed' : /wom[ae]n|female|여자/.test(n) ? 'women' : /\bm[ae]n|\bmale|남자/.test(n) ? 'men' : '', size = who === 'mixed' || /double|pair|더블/.test(n) ? 'pair' : /single|individual|싱글/.test(n) ? 'single' : '';
  return { cat: who && size ? `${who}-${size}` : null, level: /classic/.test(n) ? 'classic' : /open|beginner/.test(n) ? 'open' : '' };
}
export function peakLabel(p) { const d = peakDivision(p); return d.cat ? PEAK_CATS[d.cat] + ({ open: ' · Open', classic: ' · Classic' }[d.level] || '') : p.name || '부문 미상'; }
export const peakKey = p => { const d = peakDivision(p); return d.cat ? `${d.cat}|${d.level}` : `이름|${p.name || ''}`; };
const byRecent = (a, b) => !!a.dateUnknown - !!b.dateUnknown || (a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
export const peakLatest = list => list.filter(p => !p.plan).sort(byRecent)[0];
/** 무게가 다르면 점수를 견줄 수 없어 부문·규격별로 묶는다. 최근에 한 부문이 먼저. */
export function peakGroups(list) {
  const m = new Map();
  for (const p of [...list].sort(byRecent)) { const k = peakKey(p); if (!m.has(k)) m.set(k, { key: k, label: peakLabel(p), results: [], plans: [] }); m.get(k)[p.plan ? 'plans' : 'results'].push(p); }
  return [...m.values()].map(g => ({ ...g, plan: g.plans[0], best: g.results.reduce((a, b) => (!a || peakCompare(peakScore(b), peakScore(a)) > 0 ? b : a), undefined) }));
}
export function peakSpec(cat, level) {
  const W = { open: { men: '9kg×2 · 15kg', women: '4kg×2 · 10kg' }, classic: { men: '12.5kg×2 · 25kg', women: '8kg×2 · 15kg' } }[level]; if (!W) return '규격을 고르면 무게가 나옵니다';
  const who = cat.split('-')[0]; return `덤벨 · 바벨 무게: ${who === 'mixed' ? `남 ${W.men}, 여 ${W.women}` : W[who]}`;
}
/** [키, 이름, 예시 시간(초), Men's Open 규격] */
export const HYROX = [['ski', '스키 에르그 1,000m', 270, ''], ['push', '슬레드 푸시 50m', 150, '152kg'], ['pull', '슬레드 풀 50m', 240, '103kg'], ['burpee', '버피 브로드 점프 80m', 240, ''], ['row', '로잉 1,000m', 280, ''], ['farmers', '파머스 캐리 200m', 120, '24kg × 2'], ['lunge', '샌드백 런지 100m', 270, '20kg'], ['wall', '월볼 100회', 330, '6kg · 타깃 3.0m']];
/** 더블스: 러닝은 함께 뛰고 스테이션만 나눈다. 분담(내 몫 %)대로 각자 작업 시간을 더한다. */
export function hyroxShare(p) {
  let me = 0, partner = 0;
  for (const [k, , d] of HYROX) { const sec = p.stations?.[k] ?? d, r = (p.split?.[k] ?? 50) / 100; me += sec * r; partner += sec * (1 - r); }
  return { me: Math.round(me), partner: Math.round(partner) };
}
/** 하이록스 예상 완주 시간(초) = 1km×8 러닝 + 스테이션 8개 + 록스존 이동 */
export const hyroxTotal = p => p.run * 8 + HYROX.reduce((n, [k, , d]) => n + (p.stations?.[k] ?? d), 0) + p.roxzone;
export const mmss = s => { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = Math.round(s % 60); return h ? `${h}:${pad(m)}:${pad(x)}` : `${m}:${pad(x)}`; };
export function bestLifts(list) {
  const m = new Map();
  for (const r of list) { const p = m.get(r.lift); if (!p || loadOf(r) > loadOf(p) || (loadOf(r) === loadOf(p) && r.reps > p.reps)) m.set(r.lift, r); }
  return [...m.values()].sort((a, b) => loadOf(b) - loadOf(a));
}
/** 실제로 든 총 무게. 양손 덤벨은 두 개를 더한다. */
export const loadOf = r => r.weight * (r.hands === 2 ? 2 : 1);
/** 체중 대비 비율에 쓸 체중: 최근 인바디가 먼저, 없으면 설정값 */
export function bodyWeight(data) {
  const last = data.inbody.filter(r => r.weight > 0).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  return last ? { kg: last.weight, date: last.date } : data.profile.bodyWeight > 0 ? { kg: data.profile.bodyWeight, date: null } : null;
}
export const bwPct = (r, kg) => Math.round(loadOf(r) / kg * 100);
/** 3-1-1-0 같은 템포를 [단계, 초] 목록으로. 순서: 내리기-멈춤-올리기-멈춤 */
export function tempoPhases(t) {
  const n = t.split('-').map(Number);
  if (n.length !== 4 || n.some(x => !Number.isInteger(x) || x < 0 || x > 20)) return null;
  const p = ['내리기', '아래 멈춤', '올리기', '위 멈춤'].map((k, i) => [k, n[i]]).filter(x => x[1] > 0);
  return p.length ? p : null;
}

// ── 병행 운동 ─────────────────────────────────────────
export const KINDS = { run: ['러닝', 'km'], swim: ['수영', 'm'], yoga: ['요가', ''], other: ['기타', ''] };
/** '17:30' 또는 '17.5'(분)을 초로 */
export function parseDuration(v) {
  const t = String(v || '').trim(), m = /^(?:(\d{1,2}):)?(\d{1,3}):([0-5]\d)$/.exec(t);
  if (m) return Number(m[1] || 0) * 3600 + Number(m[2]) * 60 + Number(m[3]);
  return /^\d+(\.\d+)?$/.test(t) && Number(t) > 0 ? Math.round(Number(t) * 60) : null;
}
/** 러닝 1km당, 수영 100m당 초 */
export const pace = r => (r.seconds > 0 && r.distance > 0 && (r.kind === 'run' || r.kind === 'swim') ? r.seconds / (r.kind === 'run' ? r.distance : r.distance / 100) : null);
export function runWarnings(r, t = {}) {
  if (r.kind !== 'run') return [];
  const out = [];
  if (t.cadenceMin && r.cadence && r.cadence < t.cadenceMin) out.push(`케이던스 ${r.cadence}: 보폭이 커져 발목과 무릎에 부담이 갑니다.${t.cadence ? ` 목표는 ${t.cadence}입니다.` : ''}`);
  if (t.hrHigh && r.hr && r.hr > t.hrHigh) out.push(`평균 심박 ${r.hr}: 회복 조깅 범위(${t.hrLow ? `${t.hrLow}~` : '~'}${t.hrHigh})보다 높습니다.`);
  return out;
}

// ── 홈 보조 ───────────────────────────────────────────
export const ROUTINE_GROUPS = { pre: '운동 전', post: '운동 직후', base: '매일', recovery: '회복' };
/** 45 → 100 → 이후 100회 단위. 마지막 6개만 보여준다. */
export function milestones(total) {
  const list = [45, 100];
  while (list[list.length - 1] <= total || list.length < 6) list.push(list[list.length - 1] + 100);
  const next = list.find(n => n > total);
  return list.filter(n => n <= Math.max(next, 500)).slice(-6).map(n => ({ n, state: n <= total ? 'done' : n === next ? 'next' : 'locked' }));
}
/** 회복 게이지: 기준의 75%(24시간이면 18시간)부터 주의, 다 차면 정상 */
export function recoveryGauge(rec, hours) {
  const ratio = rec.ready ? 1 : 1 - rec.left / (hours * 3600000);
  return { ratio, state: ratio >= 1 ? 'ok' : ratio >= 0.75 ? 'warn' : 'danger' };
}

export function uid(prefix = 'm') { return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`; }
