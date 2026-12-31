// 프로그램 이름 → 아이콘. 그림은 assets/programs.svg의 #p-<이름>이고, 공식 로고가 아니라 이 앱에서 새로 그린 것이다.
export const PROGRAMS = ('titans wingman maximus pinnacle phoenix two-fold fifty-fifty fusion zeus duo hammer romans red-diamond iceberg lonestar panthers tokyo-disco major6 apollo mkatz strength angry-birds medusa grip wyvern goat liberty the-piston all-star pegasus ' +
  'foxtrot triple-double mont-blanc docklands athletica marathon varsity 22 bears pipeline abacus quarterbacks mvp checkmate triple-threat loyals seoul-rush forty-five after-glow enduro threshold ' +
  'vegas t10 the-nines crossfire riddler drift noho apex desert-heat miami-nights redline high-rise socal west-hollywood spartan fwd down-under double-down hollywood joker empire heroes-hollywood devils-peak special-ops-hollywood track renegades century-trials battle-cancer peak500 f45-games-day').split(' ');
const key = s => s.toLowerCase().replace(/\(.*/, '').replace(/[^a-z0-9]/g, ''), byKey = new Map(PROGRAMS.map(p => [key(p), p]));
byKey.set('specialops', 'special-ops-hollywood').set('nines', 'the-nines').set('piston', 'the-piston');
const FALLBACK = { strength: 'dumbbell', cardio: 'run', hybrid: 'bolt' };

/** 표기가 달라도 같은 프로그램이면 같은 값. */
export const programKey = name => key(byKey.get(key(name || '')) || name || '');
/** 띄어쓰기·대소문자·하이픈과 '(포토클래스)' 같은 꼬리말은 무시한다. 모르는 이름이면 유형 아이콘을 준다. */
export function programIcon(name, type) {
  const p = byKey.get(key(name || ''));
  return p ? `assets/programs.svg#p-${p}` : `assets/icons.svg#i-${FALLBACK[type] || 'dumbbell'}`;
}
