import test from 'node:test';
import assert from 'node:assert/strict';
import { get } from 'node:http';
import { readRecords, serveMine } from '../tools/local.mjs';

const ask = (url, headers = {}) => new Promise((ok, no) => get(url, { headers }, r => { let b = ''; r.on('data', d => { b += d; }).on('end', () => ok({ code: r.statusCode, body: b, headers: r.headers })); }).on('error', no));
test('로컬 보기: 앱 화면에만 기록을 주고, 다른 사이트의 요청과 비공개 파일은 거절한다', async () => {
  const s = await serveMine(() => '{"sessions":[]}'), port = new URL(s.url).port, rec = `${s.url}local/records.json`;
  try {
    assert.equal((await ask(rec, { 'x-flog': '1', 'sec-fetch-site': 'same-origin' })).body, '{"sessions":[]}');
    assert.equal((await ask(rec)).code, 403); assert.equal((await ask(rec, { 'x-flog': '1', 'sec-fetch-site': 'cross-site' })).code, 403);
    assert.equal((await ask(rec, { 'x-flog': '1', host: `evil.example:${port}` })).code, 403); assert.equal((await ask(s.url, { host: 'evil.example' })).code, 403);
    const home = await ask(s.url); assert.match(home.body, /src="local\/boot\.js"/); assert.doesNotMatch(home.body, /src="js\/app\.js"/); assert.equal(home.headers['access-control-allow-origin'], undefined);
    for (const p of ['private/local.json', 'private/', 'f45.md', '..%2f..%2fx', 'sw.js', 'tools/local.mjs', 'package.json', '%E0%A4%A']) assert.equal((await ask(s.url + p)).code, 404, p);
    assert.equal((await ask(`${s.url}js/app.js`)).code, 200);
    assert.equal((await ask(`${s.url}local/logos.json`, { 'x-flog': '1' })).body, '{}'); assert.equal((await ask(`${s.url}local/logos.json`)).code, 403);
  } finally { s.close(); }
});
test('로컬 보기: 저장소를 못 읽으면 PC의 사본을 쓰고, 사본도 없으면 알린다', () => {
  const fail = () => { throw new Error('오프라인'); };
  assert.equal(readRecords({ data: 'a/b' }, () => 'X'), 'X'); assert.match(readRecords({ data: 'a/b', fallback: 'package.json' }, fail), /playwright-core/); assert.throws(() => readRecords({ data: 'a/b' }, fail), /오프라인/);
});
