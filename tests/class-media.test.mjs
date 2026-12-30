import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { classFolder, findClasses, run } from '../tools/class-media.mjs';

test('수업 폴더 이름: 여러 표기를 읽고 수업이 아닌 폴더는 버린다', () => {
  for (const [n, want] of [['12 9 6 30', '2026-12-09 06:30'], ['8 9 1000', '2026-08-09 10:00'], ['9 19 730', '2026-09-19 07:30'], ['11 1 07 40 요가', '2026-11-01 07:40'], ['늙크크 운동회', null], ['11 29 챌린지', null], ['8 1 챌린지어워즈', null], ['13 1 09 00', null]]) assert.equal(classFolder(n, 2026, 8), want, n);
  assert.equal(classFolder('1 1 900', 2025, 12), '2026-01-01 09:00');
});

test('내가 들은 수업만 복사하고, 다시 돌리면 새 파일만 받으며, 원본은 그대로다', () => {
  const root = mkdtempSync(join(tmpdir(), 'flog-')), source = join(root, 'src'), dest = join(root, 'out'), log = () => {};
  try {
    const put = (dir, name, body) => { mkdirSync(join(source, dir), { recursive: true }); writeFileSync(join(source, dir, name), body); };
    put('26년/12월/12 9 6 30', 'a.HEIC', 'photo'); put('26년/12월/12 9 6 30', 'b.MOV', 'video'); put('26년/12월/12 9 6 30', 'desktop.ini', 'x'); put('26년/12월/12 9 7 30', 'other.HEIC', 'no'); put('26년/11월/11 30 7 30', 'old.HEIC', 'old'); put('5주년 파티', 'p.jpg', 'no');
    const sessions = [{ date: '2026-12-09', time: '06:30', program: 'A/B: "C"' }, { date: '2026-11-30', time: '07:30', program: 'Old' }, { date: '2026-12-10', time: '12:00', program: 'Later' }], cfg = { source, dest, since: '2026-12-01', keepFreeGB: 0 };
    assert.deepEqual([...findClasses(source, cfg.since).keys()].sort(), ['2026-12-09 06:30', '2026-12-09 07:30']);
    const dry = run(cfg, sessions, { dry: true, log }); assert.equal(dry.jobs.length, 2); assert.equal(dry.missing.length, 1); assert.equal(existsSync(dest), false);
    assert.equal(run(cfg, sessions, { log }).done, 2); const to = join(dest, '2026-12', '12-09 0630 AB C'); assert.deepEqual(readdirSync(to).sort(), ['a.HEIC', 'b.MOV']); assert.equal(readFileSync(join(to, 'b.MOV'), 'utf8'), 'video');
    assert.equal(run(cfg, sessions, { log }).done, 0); put('26년/12월/12 9 6 30', 'c.jpg', 'late'); assert.equal(run(cfg, sessions, { log }).done, 1);
    assert.equal(run({ ...cfg, dest: join(root, 'photos'), photosOnly: true }, sessions, { log }).done, 2); assert.equal(run({ ...cfg, dest: join(root, 'full'), keepFreeGB: 1e9 }, sessions, { log }).done, 0);
    assert.equal(readdirSync(join(source, '26년/12월/12 9 6 30')).length, 4);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
