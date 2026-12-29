// 가상 데이터. 실제 개인 기록을 테스트에 쓰지 않는다.
import { addDays, emptyData, newChallenge, plannedType } from '../js/model.js';

export function fixture() {
  const d = emptyData(), T = ['06:30', '12:00', '17:30', '19:30'], P = ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxy', 'Golf'];
  for (let i = 0; i < 420; i++) { const date = addDays('2025-11-03', i); if (date > '2026-12-27' || i % 7 === 6) continue; for (let k = 0; k < (i % 11 === 0 ? 2 : 1); k++) d.sessions.push({ id: `f${i}-${k}`, date, time: T[(i + k * 2) % 4], program: P[i % 7], type: plannedType(date), typeSource: 'record', note: '', updatedAt: '2026-01-01T00:00:00Z' }); }
  Object.assign(d.profile, { studio: '테스트점', baseline: { count: 424, date: '2026-12-28' }, shoes: { strength: '리프팅화' }, cautions: [{ when: 'strength', text: '<img src=x onerror=alert(1)>' }], goals: { muscle: 30.5 }, goalEvent: { name: '대회', date: '2027-05-13' }, roadmap: [{ from: '2026-12', to: '2027-02', title: '빌드업' }], bodyWeight: 60, partner: '짝꿍', runTarget: { cadence: 180, cadenceMin: 176, hrLow: 124, hrHigh: 144 },
    routines: [['pre', '아미노산'], ['post', '단백질'], ['post', '전해질'], ['base', '비타민'], ['base', '오메가3'], ['recovery', '폼롤러'], ['recovery', '다리 올리기']].map(([group, text], i) => ({ id: `r${i}`, group, text })), updatedAt: '2026-01-01T00:00:00Z' });
  return d;
}

/** 스크린샷용: 모든 화면이 채워진 상태 */
export function richFixture() {
  const d = fixture(), u = { updatedAt: '2026-01-01T00:00:00Z' };
  d.profile.cautions = [{ when: 'strength', text: '웜업에서 어깨 먼저 풀기' }, { when: 'strength', text: '손목 중립 유지' }];
  d.profile.goals = { muscle: 30.5, score: 80 }; d.profile.history = ['지난 챌린지 2등'];
  d.strength = [['벤치프레스', 22.5, 8], ['데드리프트', 70, 5], ['벤치프레스', 20, 10]].map(([lift, weight, reps], i) => ({ id: `l${i}`, lift, weight, reps, sets: 4, rir: 1, tempo: '3-1-1-0', date: `2026-12-${20 - i * 5}`, note: '', ...u }));
  d.inbody = [[62.8, 29.1, 17.2, 77], [62.1, 29.3, 16.1, 78], [61.6, 29.6, 15.2, 79]].map(([weight, muscle, fatPct, score], i) => ({ id: `b${i}`, date: `2026-${10 + i}-01`, weight, muscle, fatPct, score, ...u }));
  d.peak = [{ id: 'p', name: 'Men Open Single (Classic)', date: '2026-11-29', stations: { bike: 80, devils: 68, ski: 62, shuttle: 62, row: 70 }, note: '', ...u }, { id: 'p2', cat: 'men-single', level: 'classic', name: '남자 싱글 · Classic', date: '2026-08-16', stations: { bike: 74, devils: 60, ski: 58, shuttle: 51, row: 66 }, note: '', ...u }, { id: 'p3', cat: 'men-single', level: 'classic', plan: true, name: '남자 싱글 · Classic', date: '2027-03-01', stations: { bike: 88, devils: 80, ski: 74, shuttle: 78, row: 80 }, note: '3월 목표', ...u }, { id: 'p4', name: 'Mixed Double', total: 337, dateUnknown: true, date: '2026-12-01', stations: { ski: 66, row: 71 }, note: '', ...u }];
  const c = { ...newChallenge('2026-11-30'), id: 'c', ...u };
  for (let i = 0; i < 30; i++) c.log[addDays(c.start, i)] = { mission: i % 6 ? 1 : 0, diet: i % 4 ? 1 : 0, over: i % 13 === 5 ? 1 : 0, alcohol: i === 12 ? 2 : 0 };
  c.specials = [{ name: '등산', date: '2026-12-06' }]; c.body = { startFat: 17.2, endFat: 15.2, startMuscle: 29.1, endMuscle: 29.6 };
  c.counters = [{ id: 'k', name: '케틀벨 스윙', target: 1500, unit: '개', step: 25, entries: [{ date: '2026-12-28', n: 975 }] }];
  d.challenges = [c]; d.strength[0].hands = 2; d.profile.goalEvent.detail = 'Open Doubles'; d.profile.hyroxPlan = { focus: ['run', 'push', 'wall'], split: { ski: 60, row: 40, wall: 100 } };
  d.daily = [{ id: 'day-2026-12-29', date: '2026-12-29', done: ['r0', 'r3', 'r5'], ...u }];
  d.sessions.push({ id: 'last', date: '2026-12-28', time: '19:30', program: 'Golf', type: 'cardio', typeSource: 'record', note: '', ...u });
  d.cross = [['2026-12-27', 'swim', 1000, 1500], ['2026-12-22', 'run', 3, 1050, 180, 138], ['2026-12-15', 'run', 3.2, 1130, 174, 149], ['2026-12-08', 'run', 3, 1080, 178, 140], ['2026-12-06', 'yoga', null, 3000]].map(([date, kind, distance, seconds, cadence = null, hr = null], i) => ({ id: `x${i}`, date, kind, distance, seconds, cadence, hr, note: '', ...u }));
  return d;
}
