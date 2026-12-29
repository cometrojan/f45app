# 디자인 브리프 — F45 운동기록 웹앱 (가칭 "F-LOG")

너(Antigravity CLI)는 **그래픽 디자이너**, Claude Code는 **개발자**다. 개발자가 HTML/JS를 만들고, 너는 비주얼 시스템·CSS·SVG를 만든다.

## 제품
- F45를 오래 다닌 회원 1명이 쓰는 모바일 우선(폭 360~430px) PWA. 데스크톱(≥900px)에서도 깨지지 않게.
- 사용 상황: 운동 직전/직후 땀난 손으로 한 손 조작, 체육관 조명. → 큰 터치 영역(최소 44px), 큰 숫자, 높은 대비.
- 한국어 UI. 숫자가 주인공이다 (출석 횟수, 주간 5회, D-day, 점수).

## 화면 (하단 탭 5개 + 설정)
1. **홈**: 누적 출석 큰 숫자, 이번 주 출석(월~일 7칸, 상한 5), 오늘의 세션 유형 + 신발 추천, 24시간 회복 창구 카운트다운, HYROX D-day, 최근 기록 3개
2. **기록**: 월 달력(날짜마다 유형 색 점, 하루 2~3회 더블/트리플 표시, 추정치 표시) + 목록 + 추가/편집 시트
3. **통계**: 월별 막대(유형별 누적), 유형 비율, 시간대 분포, 프로그램 순위, 1년 히트맵
4. **챌린지**: 총점, 항목별 점수 막대, 주차별 출석 칩, 일일 체크(미션/식단/음주), 누적 카운터(예: 스윙 1,500개)
5. **퍼포먼스**: 근력 기록, 3-1-1-0 템포 타이머, 인바디 추이, PEAK 500, HYROX 로드맵

## 세션 유형 3가지 (색으로 구분, 색맹도 구분 가능해야 함. 색만으로 구분하지 않고 라벨/모양 병행)
- `strength` 근력 / `cardio` 유산소 / `hybrid` 복합

## 산출물 (정확히 이 경로로 저장)
1. `design/DESIGN.md` — 콘셉트, 팔레트(hex와 대비비), 타이포, 간격, 모션 원칙. 1~2쪽으로 짧게.
2. `css/tokens.css` — CSS 변수. `:root`(다크가 기본), `@media (prefers-color-scheme: light)`에서 `:root:not([data-theme="dark"])`, 그리고 `:root[data-theme="light"]`.
   필수 변수: `--bg --surface --surface-2 --line --text --text-dim --accent --on-accent --strength --cardio --hybrid --ok --warn --danger --radius --radius-sm --shadow --font-body --font-num --space-1..--space-6 --tap`
3. `css/components.css` — 아래 클래스 계약을 전부 스타일링. 하드코딩 색 금지, 반드시 토큰 사용.
4. `assets/logo.svg`(가로형 워드마크), `assets/icon.svg`(512 정사각, maskable 안전영역 80%)
5. `assets/icons.svg` — `<symbol>` 스프라이트, viewBox 0 0 24 24, stroke=currentColor, 두께 통일. id: `i-home i-calendar i-chart i-trophy i-bolt i-gear i-plus i-minus i-check i-close i-left i-right i-shoe-lift i-shoe-run i-shield i-clock i-cloud i-download i-upload i-trash i-edit i-play i-pause i-flag`
6. `assets/empty.svg` — 기록 없음 상태 일러스트 (240×160, currentColor/토큰 친화)

## 클래스 계약 (이 이름 그대로)
- 레이아웃: `.app` `.topbar` `.topbar__title` `.view` `.tabbar` `.tabbar__item[aria-current="page"]` `.section` `.section__head` `.grid-2`(좁으면 2열 유지) `.row` `.stack` `.spacer`
- 카드: `.card` `.card--hero` `.card__label` `.card__value` `.card__sub`, `.stat` `.stat__num` `.stat__unit` `.stat__label`
- 주간: `.week` > `.week__day[data-count="0|1|2|3"][data-type][data-today]` > `.week__name` `.week__mark`
- 유형: `.type-tag[data-type="strength|cardio|hybrid"]`, `.dot[data-type]`(유형마다 모양이 다름)
- 달력: `.cal` `.cal__head` `.cal__grid` `.cal__dow` `.cal__cell[data-today][data-out][aria-selected]` `.cal__num` `.cal__dots`
- 목록: `.list` `.item` `.item__main` `.item__title` `.item__meta` `.item__side` `.badge` `.badge--est`(추정) `.badge--double`
- 입력: `.btn` `.btn--primary` `.btn--ghost` `.btn--danger` `.btn--icon` `.fab` `.field` `.field__label` `.input` `.seg`(세그먼트) > `.seg__opt[aria-pressed]`, `.switch`, `.stepper` `.stepper__val`
- 시트/알림: `dialog.sheet` `.sheet__head` `.sheet__body` `.sheet__foot`, `.toast`, `.notice` `.notice--warn` `.notice--ok`
- 데이터: `.bar` `.bar__fill`(폭은 `--v` 0~1), `.chart`(SVG 컨테이너) `.chart text` `.legend` `.legend__item`, `.heat` `.heat__cell[data-level="0|1|2|3"]`, `.chips` `.chip[aria-pressed]`
- 타이머: `.timer` `.timer__ring` `.timer__phase` `.timer__count`
- 빈 상태: `.empty`

## 지켜야 할 것
- F45 공식 로고·워드마크를 베끼지 말 것. 독자적인 마크로.
- 흔한 AI풍(보라 그라디언트, 글래스모피즘, 의미 없는 글로우) 금지. 운동 스튜디오의 타이머 보드/스테이션 번호판 같은 물성에서 출발한 뚜렷한 콘셉트.
- 외부 폰트·이미지·CDN 요청 금지(CSP로 막혀 있음). 시스템 폰트 스택 사용. 숫자는 `font-variant-numeric: tabular-nums`.
- 본문 대비 4.5:1 이상, `:focus-visible` 표시, `prefers-reduced-motion` 대응, `env(safe-area-inset-bottom)` 대응.
- HTML/JS 파일은 만들지 말 것. 위 6개 산출물만 작성.
