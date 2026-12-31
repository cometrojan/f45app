import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { CAT_ICON, FLAGS, MOVES, MOVE_CATS, findMoves } from '../js/moves.js';
import { PROGRAMS, programIcon } from '../js/programs.js';

const ids = f => [...readFileSync(new URL(`../assets/${f}`, import.meta.url), 'utf8').matchAll(/<symbol[^>]*\bid="([^"]+)"/g)].map(m => m[1]);

test('그림 파일: 주석 안의 --는 SVG 전체를 못 읽게 만든다', () => {
  const dir = new URL('../assets/', import.meta.url);
  for (const f of readdirSync(dir).filter(x => x.endsWith('.svg'))) for (const [, c] of readFileSync(new URL(f, dir), 'utf8').matchAll(/<!--([\s\S]*?)-->/g)) assert.ok(!c.includes('--') && !c.endsWith('-'), `${f}:${c}`);
});
test('프로그램 아이콘: 목록과 그림이 하나씩 짝이 맞고, 색을 직접 쓰지 않는다', () => {
  assert.deepEqual(ids('programs.svg').sort(), PROGRAMS.map(p => `p-${p}`).sort());
  const svg = readFileSync(new URL('../assets/programs.svg', import.meta.url), 'utf8');
  assert.deepEqual([...svg.matchAll(/(?:fill|stroke)="([^"]+)"/g)].map(m => m[1]).filter(v => !['none', 'currentColor'].includes(v)), []); assert.doesNotMatch(svg, /<(text|image|script|style|foreignObject)\b|\son\w+=|href=/);
});
test('공식 로고: 비공개 저장소에서 받은 그림만 쓰고, 그림이 아닌 값은 버리고, 표기가 달라도 찾는다', async () => {
  const box = new Map(); globalThis.localStorage = { getItem: k => box.get(k) ?? null, setItem: (k, v) => box.set(k, v), removeItem: k => box.delete(k) };
  const L = await import('../js/logos.js'), img = 'data:image/webp;base64,AAAA';
  L.load(); assert.equal(L.logoFor('Titans'), '');
  L.save('1', { titans: img, afterglow: img, specialopshollywood: img, zeus: 'https://evil.example/x.png', major6: 'data:image/svg+xml;base64,AAAA', apollo: 'data:text/html;base64,AAAA', 'a b': img });
  for (const n of ['Titans', 'Afterglow', 'After Glow', 'Special Ops', 'TITANS(@포토클래스)']) assert.equal(L.logoFor(n), img, n);
  for (const n of ['Zeus', 'Major6', 'Apollo', '', undefined, 'constructor']) assert.equal(L.logoFor(n), '', String(n));
  L.load(); assert.equal(L.version(), '1'); assert.equal(L.logoFor('Titans'), img); L.clear(); assert.equal(L.logoFor('Titans'), ''); assert.equal(box.size, 0);
  globalThis.localStorage.setItem = () => { throw new Error('가득 참'); }; L.save('2', { titans: img }); assert.equal(L.logoFor('Titans'), img); delete globalThis.localStorage;
});
test('프로그램 이름: 표기가 달라도 찾고, 모르는 이름은 유형 아이콘', () => {
  for (const [n, id] of [['Titans', 'titans'], ['T-10', 't10'], ['Afterglow', 'after-glow'], ["Devil's Peak", 'devils-peak'], ['PEAK 500', 'peak500'], ['Special Ops', 'special-ops-hollywood'], ['Two Fold(@포토클래스)', 'two-fold'], ['CROSSFIRE', 'crossfire'], ['22', '22']]) assert.equal(programIcon(n, 'cardio'), `assets/programs.svg#p-${id}`, n);
  const base = new Set(ids('icons.svg')); for (const t of ['strength', 'cardio', 'hybrid', undefined]) for (const n of ['처음 보는 수업', '', undefined]) { const u = programIcon(n, t); assert.match(u, /^assets\/icons\.svg#/); assert.ok(base.has(u.split('#')[1]), u); }
  for (const i of Object.values(CAT_ICON)) assert.ok(base.has(`i-${i}`), i);
});
test('동작 사전: 빠진 칸과 겹치는 이름이 없고 검색이 된다', () => {
  assert.ok(MOVES.length >= 100); assert.equal(new Set(MOVES.map(m => m.en)).size, MOVES.length); assert.equal(new Set(MOVES.map(m => m.ko)).size, MOVES.length);
  for (const m of MOVES) { for (const k of ['en', 'ko', 'how', 'tip', 'easy']) assert.ok(m[k]?.trim(), `${m.en} ${k}`); assert.ok(m.gear.length, m.en); assert.ok(MOVE_CATS[m.cat]); for (const f of m.flags) assert.ok(FLAGS[f], `${m.en} ${f}`); for (const e of m.events) assert.ok(['PEAK500', 'HYROX'].includes(e), `${m.en} ${e}`); assert.match(m.en, /^[\x20-\x7e]+$/); }
  assert.equal(findMoves('thruster')[0].en, 'Thruster'); assert.equal(findMoves('스쿼트점프')[0].en, 'Squat Jump'); assert.equal(findMoves('push up')[0].en, 'Push-Up'); assert.equal(findMoves('devil')[0].en, 'Devils Press');
  const of = e => MOVES.filter(m => m.events.includes(e)).map(m => m.en).sort(); // 대회 종목은 앱의 종목 정의(model.js)와 같아야 한다
  assert.deepEqual(of('PEAK500'), ['BikeErg', 'Devils Press', 'Forward Lunge', 'RowErg', 'Shuttle Run', 'SkiErg', 'Thruster']); assert.deepEqual(findMoves('PEAK500').map(m => m.en).sort(), of('PEAK500'));
  assert.deepEqual(of('HYROX'), ['Burpee Broad Jump', "Farmer's Carry", 'RowErg', 'SkiErg', 'Sled Pull', 'Sled Push', 'Walking Lunge', 'Wall Ball']);
  assert.equal(findMoves('', 'core').length, MOVES.filter(m => m.cat === 'core').length); assert.equal(findMoves('없는동작').length, 0);
});
