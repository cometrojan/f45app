// 지점이 공유한 드라이브 폴더에서 내가 들은 수업의 사진·영상만 PC로 복사한다. 공유 폴더는 읽기만 하고, 이미 받은 파일은 건너뛴다.
// 사용법: node tools/class-media.mjs <설정.json> [--dry]
// 설정: { "source": "공유 폴더", "dest": "저장할 폴더", "data": "owner/repo 또는 data.json 경로", "since": "2026-12-01", "photosOnly": false, "keepFreeGB": 10 }
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, statfsSync, utimesSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const PHOTO = /\.(jpe?g|png|heic|webp)$/i, VIDEO = /\.(mov|mp4|m4v)$/i, pad = n => String(n).padStart(2, '0');

/** '12 9 6 30', '8 9 1000', '9 19 730' 같은 수업 폴더 이름을 날짜와 시각으로 바꾼다. 수업이 아닌 폴더는 null. */
export function classFolder(name, year, month) {
  const m = /^\s*(\d{1,2})[ ._/-]+(\d{1,2})[ ._-]+(\d{1,2})[ :._]?(\d{2})(?!\d)/.exec(name); if (!m) return null;
  const [mo, day, h, mi] = m.slice(1).map(Number); if (mo < 1 || mo > 12 || day < 1 || day > 31 || h < 5 || h > 22 || mi > 59) return null;
  return `${year + (month === 12 && mo === 1 ? 1 : 0)}-${pad(mo)}-${pad(day)} ${pad(h)}:${pad(mi)}`; // 12월 폴더 안의 1월 1일은 다음 해다
}

/** 공유 폴더(연도 → 월 → 수업)에서 since 이후 수업 폴더를 찾아 '날짜 시각' → 경로 목록으로 돌려준다. */
export function findClasses(source, since) {
  const out = new Map(), dirs = p => readdirSync(p, { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name);
  for (const y of dirs(source)) {
    const ym = /^(?:20)?(\d{2})년$/.exec(y); if (!ym) continue; const year = 2000 + Number(ym[1]);
    for (const m of dirs(join(source, y))) {
      const mm = /(\d{1,2})월$/.exec(m); if (!mm || `${year}-${pad(Number(mm[1]) + 1)}` < since.slice(0, 7)) continue; // 월말 수업이 다음 달 폴더에, 다음 달 1일이 이번 달 폴더에 있기도 하다
      for (const c of dirs(join(source, y, m))) { const k = classFolder(c, year, Number(mm[1])); if (k && k.slice(0, 10) >= since) out.set(k, [...(out.get(k) || []), join(source, y, m, c)]); }
    }
  }
  return out;
}

const safe = s => s.replace(/[<>:"/\\|?*\x00-\x1f]/g, '').replace(/[. ]+$/, '').trim();
/** 복사할 파일 목록. 크기가 같은 파일이 이미 있으면 뺀다. */
export function plan(classes, sessions, cfg) {
  const jobs = [], missing = [];
  for (const s of sessions) {
    if (s.date < cfg.since || !s.time) continue; const from = classes.get(`${s.date} ${s.time}`); if (!from) { missing.push(s); continue; }
    const to = join(cfg.dest, s.date.slice(0, 7), safe(`${s.date.slice(5)} ${s.time.replace(':', '')} ${s.program}`));
    for (const dir of from) for (const f of readdirSync(dir)) { if (!PHOTO.test(f) && (cfg.photosOnly || !VIDEO.test(f))) continue; const src = join(dir, f), st = statSync(src), dst = join(to, f); if (st.size && !(existsSync(dst) && statSync(dst).size === st.size)) jobs.push({ src, dst, to, size: st.size, atime: st.atime, mtime: st.mtime }); }
  }
  return { jobs, missing };
}

export function run(cfg, sessions, { dry = false, log = console.log } = {}) {
  const { jobs, missing } = plan(findClasses(cfg.source, cfg.since), sessions, cfg), gb = n => (n / 1e9).toFixed(2); let done = 0, bytes = 0, failed = 0;
  log(`받을 파일 ${jobs.length}개, ${gb(jobs.reduce((a, j) => a + j.size, 0))}GB${missing.length ? ` / 아직 폴더가 없는 수업 ${missing.length}회` : ''}`); if (dry) return { jobs, missing, done, failed };
  for (const j of jobs) {
    mkdirSync(j.to, { recursive: true }); const fs = statfsSync(j.to); if (fs.bavail * fs.bsize - j.size < (cfg.keepFreeGB ?? 10) * 1e9) { log(`디스크 여유가 ${cfg.keepFreeGB ?? 10}GB보다 적어져 멈춥니다`); break; }
    const part = `${j.dst}.part`; // 도중에 끊겨도 반쪽 파일이 완성본으로 남지 않게 한다
    try { copyFileSync(j.src, part); if (statSync(part).size !== j.size) throw new Error('크기가 다름'); utimesSync(part, j.atime, j.mtime); renameSync(part, j.dst); done++; bytes += j.size; } catch (e) { failed++; rmSync(part, { force: true }); log(`실패 ${j.dst}: ${e.message}`); }
  }
  log(`받음 ${done}개, ${gb(bytes)}GB${failed ? `, 실패 ${failed}개(다음에 다시 시도)` : ''}`); return { jobs, missing, done, failed };
}

const load = d => JSON.parse(existsSync(d) ? readFileSync(d, 'utf8') : execFileSync('gh', ['api', `repos/${d}/contents/data.json`, '-H', 'Accept: application/vnd.github.raw'], { encoding: 'utf8', maxBuffer: 64e6, windowsHide: true }));
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const cfg = JSON.parse(readFileSync(process.argv[2], 'utf8')); if (!existsSync(cfg.source)) { console.error('공유 폴더를 찾을 수 없습니다. 구글 드라이브 앱이 켜져 있는지 확인하세요.'); process.exit(1); }
  if (run(cfg, load(cfg.data).sessions, { dry: process.argv.includes('--dry') }).failed) process.exitCode = 1;
}
