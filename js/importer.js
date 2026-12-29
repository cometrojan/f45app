// 엑셀에서 복사한 표나 CSV를 출석 기록으로 바꾼다.
import { isDate, isTime, plannedType } from './model.js';
const HEAD = { date: ['date', '날짜', '일자'], time: ['time', '시간'], program: ['program', '프로그램', 'class', '수업', 'event_name'], type: ['type', '유형', '종류'], coach: ['coach', 'coaches', 'trainer', '코치', '강사'], note: ['comments', 'comment', 'note', '메모', '비고'] };
const TYPE = { 근력: 'strength', 저항성: 'strength', strength: 'strength', resistance: 'strength', 유산소: 'cardio', 카디오: 'cardio', cardio: 'cardio', 복합: 'hybrid', 하이브리드: 'hybrid', hybrid: 'hybrid' };

export function parseDate(v) {
  const m = /^\s*(\d{4})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})/.exec(v || '');
  if (!m) return '';
  const k = `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  return isDate(k) ? k : '';
}
export function parseTime(v) {
  const m = /(오전|오후|am|pm)?\s*(\d{1,2}):(\d{2})(?::\d{2})?\s*(am|pm)?/i.exec(v || '');
  if (!m) return '';
  const ap = (m[1] || m[4] || '').toLowerCase(); let hr = Number(m[2]);
  if ((ap === '오후' || ap === 'pm') && hr < 12) hr += 12;
  if ((ap === '오전' || ap === 'am') && hr === 12) hr = 0;
  const t = `${String(hr).padStart(2, '0')}:${m[3]}`;
  return isTime(t) ? t : '';
}
function split(line, sep) {
  if (sep === '\t') return line.split('\t');
  const out = []; let cur = '', q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) { if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
    else if (c === '"') q = true; else if (c === sep) { out.push(cur); cur = ''; } else cur += c;
  }
  return [...out, cur];
}
export function parseTable(text, stamp) {
  const lines = text.replace(/^\ufeff/, '').split(/\r?\n/).filter(l => l.trim());
  if (!lines.length) return { rows: [], bad: 0 };
  const sep = lines.some(l => l.includes('\t')) ? '\t' : ',';
  let col = { date: 0, time: 1, program: 2, type: 3, note: 4, coach: 5 }, start = 0;
  for (let i = 0; i < Math.min(3, lines.length); i++) {
    const cells = split(lines[i], sep).map(c => c.trim().toLowerCase());
    if (!cells.some(c => HEAD.date.includes(c))) continue;
    col = Object.fromEntries(Object.entries(HEAD).map(([k, names]) => [k, cells.findIndex(c => names.includes(c))])); start = i + 1; break;
  }
  const rows = [], seen = new Map(); let bad = 0;
  for (const l of lines.slice(start)) {
    const c = split(l, sep), g = k => (c[col[k]] || '').trim(), date = parseDate(g('date'));
    if (!date) { bad++; continue; }
    const time = parseTime(g('time')), type = TYPE[g('type').toLowerCase()], base = `csv-${date}-${time || g('program').toLowerCase()}`;
    const n = (seen.get(base) || 0) + 1; seen.set(base, n);
    rows.push({ id: n > 1 ? `${base}-${n}` : base, date, time, program: g('program').replace(/\?$/, ''), type: type || plannedType(date), typeSource: type ? 'record' : 'weekday', note: g('note'), coach: g('coach'), source: 'csv', updatedAt: stamp });
  }
  return { rows, bad };
}
export function toCSV(sessions, types) {
  const q = v => { let t = String(v ?? ''); if (/^[=+\-@\t]/.test(t)) t = `'${t}`; return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; }; // 수식 실행 방지
  return '\ufeff' + [['Date', 'Time', 'Program', 'Type', 'Comments', 'Coach'], ...sessions.map(x => [x.date, x.time, x.program, types[x.type], x.note, x.coach])].map(r => r.map(q).join(',')).join('\r\n');
}
