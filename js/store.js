import { emptyData, merge, normalize, sortSessions } from './model.js';
const KEY = 'f45log.data';
let data = emptyData();
const subs = new Set();

export function load() {
  const raw = localStorage.getItem(KEY);
  if (!raw) return;
  try { data = normalize(JSON.parse(raw)).data; }
  catch (e) { localStorage.setItem(`${KEY}.broken`, raw); throw new Error('저장된 데이터를 읽지 못해 사본을 따로 보관했습니다: ' + e.message); }
}
export const get = () => data;
export const subscribe = fn => { subs.add(fn); return () => subs.delete(fn); };
function commit(next, origin) {
  localStorage.setItem(KEY, JSON.stringify(next)); // 저장이 실패하면 화면 상태도 바꾸지 않는다
  data = next;
  subs.forEach(f => f(origin));
}
/** 기록은 그대로이고 화면만 다시 그려야 할 때. */
export const touch = () => subs.forEach(f => f('remote'));
const now = () => new Date().toISOString();

export function put(list, rec) {
  const r = { ...rec, updatedAt: now() };
  const rest = data[list].filter(x => x.id !== r.id);
  const deleted = { ...data.deleted }; delete deleted[r.id];
  const items = [...rest, r];
  commit({ ...data, deleted, [list]: list === 'sessions' ? sortSessions(items) : items }, 'local');
  return r;
}
export function remove(list, id) {
  commit({ ...data, [list]: data[list].filter(x => x.id !== id), deleted: { ...data.deleted, [id]: now() } }, 'local');
}
export function setProfile(patch) { commit({ ...data, profile: { ...data.profile, ...patch, updatedAt: now() } }, 'local'); }
export function replace(next, origin = 'local') { commit(next, origin); }
export function importBackup(json) {
  const { data: inc, dropped } = normalize(json);
  const before = data.sessions.length, next = merge(data, inc);
  commit(next, 'local');
  return { added: next.sessions.length - before, dropped };
}
export function wipe() { localStorage.removeItem(KEY); data = emptyData(); subs.forEach(f => f('wipe')); }
