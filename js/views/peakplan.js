// PEAK500 목표 점수까지 스테이션별로 몇 점을 어떻게 올릴지. 더블의 교대·싱크로 규칙 출처: f45training.com/peak-500
import * as M from '../model.js';
import * as store from '../store.js';
import { h, btn, icon, notice, seg, sheet, toast } from '../ui.js';

const erg = v => `평균 ${Math.round(M.ergWatts(v))}W`, split = v => { const x = Math.round(M.ergSplit(v) * 10); return `${Math.floor(x / 600)}:${String(((x % 600) / 10).toFixed(1)).padStart(4, '0')}/500m`; };
function devilsNow(n) { const r = Math.floor(n / 20), x = n % 20; return `지금 ${n}개는 ${r ? `${r}라운드` : ''}${x ? `${r ? ' + ' : ''}${x < 8 ? `데빌스 ${x}개` : x === 8 ? '데빌스 8개를 막 끝낸 지점' : `데빌스 8개와 런지 ${x - 8}개`}` : ''}입니다. ${x >= 8 ? `다음 ${20 - x}개는 데빌스보다 훨씬 빠른 런지라서 몇 초만 줄여도 점수가 바로 붙습니다.` : `데빌스 ${8 - x}개만 넘기면 빠른 런지 12개가 이어집니다.`}`; }
/** [지금 상태와 목표, 당일 요령, 평소 훈련] */
const GUIDE = {
  bike: (a, b, pair) => [`${erg(a)} → ${erg(b)}. 모니터를 Cal/hr로 두면 ${a * 12} → ${b * 12}입니다.`, pair ? '20~30초마다 교대하고, 바뀔 때 페달이 멈추지 않게 하세요. 댐퍼는 도중에 바꿔도 됩니다.' : '첫 1분은 목표 와트에서 멈추고 고르게 가세요. 뒤에 네 종목이 남아 있습니다.', '목표 와트로 1분, 쉬운 페달 1분을 5번'],
  devils: (a, b, pair) => [`${devilsNow(a)} 한 라운드 평균 ${Math.round(6000 / a)}초를 ${Math.round(6000 / b)}초로 줄이면 됩니다.`, pair ? '둘이 동시에 해야 인정됩니다. 가슴이 닿는 순간, 머리 위로 편 순간, 런지에서 무릎이 닿는 순간을 한 사람이 구령으로 맞추세요. 덤벨은 라운드가 끝날 때만 내려놓습니다.' : '데빌스 8개를 4+4로 나누고, 덤벨을 든 채 바로 런지로 넘어가세요. 쉬는 자리는 런지가 끝난 뒤 한 번으로 정합니다.', '대회 무게로 1분마다 데빌스 4개 + 런지 6개를 10분'],
  ski: (a, b, pair) => [`${erg(a)}(${split(a)}) → ${erg(b)}(${split(b)}).`, pair ? '10~15번 당기고 교대합니다. 짧게 끊을수록 세게 당길 수 있습니다.' : '팔이 아니라 체중으로 눌러 주머니까지 길게 당기고, 처음 30초에 힘을 쓰지 마세요.', '목표 페이스로 250m, 1분 휴식을 6번'],
  shuttle: (a, b, pair) => { const x = M.shuttleSplit(a), y = M.shuttleSplit(b); return [x.runs < 20 ? `셔틀 ${x.runs}회에서 끝났습니다. 20회를 마쳐야 쓰러스터를 셀 수 있습니다.` : `쓰러스터 ${x.thrusters}회 → ${y.thrusters}회. 셔틀을 ${M.PEAK_EST.shuttle}초에 마쳤다면 지금은 한 번에 평균 ${((300 - M.PEAK_EST.shuttle) / Math.max(1, x.thrusters)).toFixed(1)}초입니다. 쉬지 않으면 2.5초 안팎이니 줄일 곳은 바벨을 내려놓고 쉬는 시간입니다.`,
    pair ? '셔틀은 둘이 함께 선을 밟고, 쓰러스터는 위에서 동시에 펴야 합니다. 먼저 지치는 사람에 맞춰 8개씩 끊고, 내려놓으면 10초 안에 같이 다시 잡으세요.' : '셔틀은 90% 속도로 돌고, 쓰러스터는 처음부터 8개씩 끊으세요. 내려놓으면 세 번 숨 쉬고 바로 다시 잡습니다.', '대회 무게 쓰러스터 10개, 20초 휴식을 5번. 셔틀 10회 직후에 하면 더 비슷합니다']; },
  row: (a, b, pair) => [`${erg(a)}(${split(a)}) → ${erg(b)}(${split(b)}).`, pair ? '20초 안팎으로 교대하며 전력으로 당기세요. 발 끈을 미리 느슨하게 맞춰 두면 교대가 빨라집니다.' : '3분까지 목표 페이스를 지키고, 마지막 종목이니 남은 90초에 다 쓰세요.', '목표 페이스로 500m, 90초 휴식을 4번'],
};
export function planSheet(best) {
  const score = M.peakScore(best).points, top = M.peakNext({ points: score }).at, half = top - score > 30 ? score + Math.ceil((top - score) / 2) : null, pair = /pair/.test(M.peakDivision(best).cat || '');
  let target = half || top, plan; const body = h('div', { class: 'stack' });
  const draw = () => {
    plan = M.peakStrategy(best.stations, target); const order = M.PEAK_STATIONS.map(([k, name]) => ({ k, name, a: best.stations[k], b: plan.goals[k] })).sort((x, y) => (y.b - y.a) - (x.b - x.a));
    body.replaceChildren(h('div', { class: 'card' }, h('div', { class: 'card__value' }, `${score} → ${target}`, h('span', { class: 'stat__unit' }, `+${target - score}점`)), h('div', { class: 'card__sub' }, `다섯 종목을 지금보다 약 ${Math.max(1, Math.round(plan.faster * 100))}%씩 빠르게 하면 닿습니다`)),
      ...order.map(({ k, name, a, b }) => { const [now, day, train] = GUIDE[k](a, b, pair); return h('div', { class: 'plan' }, h('div', { class: 'plan__head' }, h('span', {}, name), h('span', { class: 'plan__gain', 'data-full': a === 100 ? '' : null }, a === 100 ? '만점' : b > a ? `${a} → ${b}` : `${a} 유지`)),
        a === 100 ? h('p', { class: 'plan__now' }, '100을 채우면 멈추니, 남은 시간은 다음 종목을 위해 쉬세요.') : [h('p', { class: 'plan__now' }, now), h('div', { class: 'plan__row' }, h('b', {}, '당일'), h('span', {}, day)), h('div', { class: 'plan__row' }, h('b', {}, '훈련'), h('span', {}, train))]); }),
      notice('info', icon('shield'), h('span', {}, '무릎이나 발에 통증이 있으면 셔틀과 쓰러스터 훈련량부터 줄이세요.')),
      h('p', { class: 'hint' }, `와트와 페이스는 Concept2 칼로리 공식으로 계산했습니다. 데빌스와 쓰러스터는 동작 하나에 드는 시간을 가정한 추정입니다(데빌스 ${M.PEAK_EST.press}초, 런지 ${M.PEAK_EST.lunge}초, 셔틀 20회 ${M.PEAK_EST.shuttle}초).`));
  };
  draw();
  sheet(`${top}점 작전`, () => [half && seg([[String(half), `1차 ${half}점`], [String(top), `${top}점`]], String(target), v => { target = Number(v); draw(); }, '목표 점수'), body],
    close => [btn('이 점수를 목표로 저장', () => { const { cat, level } = M.peakDivision(best); store.put('peak', { id: M.uid('p'), cat, level, name: M.peakLabel(best), plan: true, date: M.toKey(new Date()), stations: plan.goals, note: `${score}점에서 세운 작전` }); close(); toast('목표로 저장했습니다. 막대의 눈금으로 보입니다'); }, 'btn--primary', 'check')]);
}
