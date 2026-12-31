// 공식 로고 그림은 F45의 상표라 이 저장소(공개)에 넣지 않는다. 내 캡처에서 잘라 비공개 기록 저장소의 logos.json에 두고, 로그인한 기기에만 받아 온다.
import { programKey } from './programs.js';
const KEY = 'f45log.logos', OK = /^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/;
let saved = { sha: '', map: {} };

const clean = m => Object.fromEntries(Object.entries(m && typeof m === 'object' ? m : {}).filter(([k, v]) => /^[a-z0-9]+$/.test(k) && typeof v === 'string' && v.length < 60000 && OK.test(v)));
export function load() { try { const s = JSON.parse(localStorage.getItem(KEY)); saved = { sha: String(s?.sha || ''), map: clean(s?.map) }; } catch { saved = { sha: '', map: {} }; } }
export const version = () => saved.sha;
/** 저장 공간이 모자라면 이번에만 쓰고 넘어간다. 로고 때문에 기록 저장이 막히면 안 된다. */
export function save(sha, map) {
  saved = { sha, map: clean(map) };
  try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { localStorage.removeItem(KEY); }
}
export function clear() { saved = { sha: '', map: {} }; localStorage.removeItem(KEY); }
export const logoFor = name => { const k = programKey(name); return Object.hasOwn(saved.map, k) ? saved.map[k] : ''; };
