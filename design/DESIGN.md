# F-LOG 디자인 시스템 (DESIGN.md)

## 1. 디자인 콘셉트 — Studio Timing Board & Station Plate

**F-LOG**는 오래 다닌 회원이 땀난 손으로 운동 직전·직후 3초 안에 확인하고 기록하는 **기능성 트레이닝 전용 계기판**이다.

- **물성과 참조**: 체육관 고무 바닥(Turf)의 무광 다크 베이스, 파우더 코팅 강철 스테이션 번호판의 단단한 면 분할, 벽면 디지털 타이머 보드의 고대비 볼트(Volt) 숫자에서 출발한다.
- **불필요한 장식 배제**: 보라색 그라디언트, 글래스모피즘, 의미 없는 네온 글로우를 쓰지 않는다. 모든 색과 경계선은 정보 위계와 터치 영역을 명확히 하기 위해서만 존재한다.
- **숫자가 주인공**: 누적 출석, 주간 5회 게이지, 24시간 회복 카운트다운, HYROX D-day, 챌린지 점수가 화면의 첫 시선을 잡도록 크기·굵기·고정폭 숫자(`tabular-nums`)를 최우선으로 설계한다.
- **색맹 안전 & 다중 부호화**: `근력(strength)` / `유산소(cardio)` / `하이브리드(hybrid)`은 색뿐 아니라 **전용 기하 도형(■ 사각 / ● 원 / ◆ 마름모)과 한글 라벨**을 항상 병행한다.

---

## 2. 컬러 팔레트 & 대비비 (WCAG 2.1 AA/AAA)

다크 모드가 기본이며, 주간·야외 시인성을 위해 고대비 라이트 모드(`prefers-color-scheme: light` 및 `[data-theme="light"]`)를 함께 제공한다. 모든 본문·라벨·유형 색상은 배경 및 카드 표면 대비 **4.5:1 이상**을 충족한다.

### 2.1 베이스 & 액센트

| 토큰 | 다크 (기본) | 라이트 | 용도 | 대비비 (vs `--surface`) |
| :--- | :--- | :--- | :--- | :--- |
| `--bg` | `#0B0D10` | `#F2F4F7` | 앱 기본 바닥 (Turf / Concrete) | — |
| `--surface` | `#14181E` | `#FFFFFF` | 카드·플레이트 표면 | — |
| `--surface-2` | `#1D232B` | `#E7EAEF` | 입력창·보조 웰·트랙 배경 | — |
| `--line` | `#2D3643` | `#CDD3DC` | 1px 가공선·구분선 | — |
| `--text` | `#F2F5F8` | `#10141A` | 주 본문·대형 숫자 | 다크 **16.3:1** / 라이트 **18.5:1** |
| `--text-dim` | `#9BA7B6` | `#4B5563` | 보조 메타·라벨 | 다크 **7.3:1** / 라이트 **7.6:1** |
| `--accent` | `#D4FF33` | `#12161C` | 핵심 CTA·활성 탭·타이머 강조 | 다크 **15.4:1** / 라이트 **18.0:1** |
| `--on-accent` | `#0B0D10` | `#D4FF33` | `--accent` 위 텍스트·아이콘 | 다크 **16.8:1** / 라이트 **15.7:1** |

> 라이트 모드에서도 `--accent` 버튼 위에 시그니처 볼트(`#D4FF33`)를 `--on-accent`로 유지해 브랜드 연속성과 **15.7:1** 초고대비를 동시에 확보한다.

### 2.2 세션 유형 3종 (Okabe-Ito 계열 + 도형 병행)

| 토큰 | 유형 | 전용 도형 | 다크 Hex (대비비) | 라이트 Hex (대비비) |
| :--- | :--- | :--- | :--- | :--- |
| `--strength` | 근력 | ■ 사각 (2px 각) | `#4d9ff7` | `#0f5ec4` |
| `--cardio` | 유산소 | ● 원형 | `#f26d38` | `#b83d0a` |
| `--hybrid` | 하이브리드 | ◆ 마름모 | `#da6bb3` | `#9a247e` |

> 2차 리뷰에서 색각 검증을 거쳐 확정했다(적록색각 ΔE ≥ 10, 태그 글자 대비 4.5:1 이상). 후보와 근거는 `REVIEW.md`.

### 2.3 상태 컬러

| 토큰 | 의미 | 다크 Hex (대비비) | 라이트 Hex (대비비) |
| :--- | :--- | :--- | :--- |
| `--ok` | 완료·회복 정상·목표 달성 | `#36D399` (**9.3:1**) | `#0B7A53` (**5.4:1**) |
| `--warn` | 주의·회복 창구 임박·추정치 | `#FFB020` (**9.7:1**) | `#9E5800` (**5.5:1**) |
| `--danger` | 삭제·경고·과부하 | `#FF5C6C` (**5.9:1**) | `#C81E32` (**5.7:1**) |

---

## 3. 타이포그래피

외부 폰트·CDN 없이 오프라인·CSP 환경에서 즉시 렌더링되는 시스템 폰트 스택을 사용한다.

- **본문 (`--font-body`)**: `"Pretendard Variable", "Apple SD Gothic Neo", "Malgun Gothic", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`
- **숫자·타이머 (`--font-num`)**: `ui-monospace, "SF Mono", "JetBrains Mono", "Roboto Mono", "Menlo", "Consolas", monospace`와 `font-variant-numeric: tabular-nums` 조합으로 자리 바뀜(jitter)을 원천 차단한다.

| 역할 | 크기 / 행간 | 굵기 / 자간 | 적용 요소 |
| :--- | :--- | :--- | :--- |
| Hero 숫자 | `2.75rem` (44px) / `1.0` | `800` / `-0.03em` | `.card--hero .card__value`, `.timer__count` |
| Stat 숫자 | `1.75rem` (28px) / `1.1` | `800` / `-0.02em` | `.stat__num`, `.card__value` |
| 화면/섹션 제목 | `1.125rem` (18px) / `1.25` | `700` / `-0.015em` | `.topbar__title`, `.sheet__head` |
| 본문 / 항목 | `0.9375rem` (15px) / `1.45` | `500`–`600` / `0` | `.item__title`, `.input`, `.btn` |
| 메타 / 캡션 | `0.75rem` (12px) / `1.35` | `600` / `0.02em` | `.card__label`, `.item__meta`, `.cal__dow` |

---

## 4. 간격 · 레이아웃 · 터치 영역

- **4px 기반 간격 스케일**: `--space-1: 4px`, `--space-2: 8px`, `--space-3: 12px`, `--space-4: 16px`, `--space-5: 20px`, `--space-6: 24px`.
- **터치 타깃 (`--tap: 48px`)**: 땀난 손 한 손 조작을 전제로 모든 버튼·탭·스위치·칩·세그먼트·스테퍼의 최소 터치 높이를 44~48px 이상으로 보장한다.
- **모서리 반경**: 카드·시트 `--radius: 14px`, 버튼·입력·칩 `--radius-sm: 8px`. 과도하게 둥근 장난감 느낌을 피하고 정밀 기기 인상을 유지한다.
- **모바일 우선 & 데스크톱 안전**: 360~430px 기준으로 `.grid-2`는 좁은 화면에서도 2열을 유지하며, ≥900px에서는 최대 폭 `680px` 중앙 컬럼과 안전한 바텀시트→센터 모달 전환으로 깨짐 없이 확장한다.
- **안전 영역 & 포커스**: `env(safe-area-inset-top / bottom)`을 상단바·하단 탭바·FAB·시트에 반영하고, 모든 조작 요소에 2px 오프셋 `:focus-visible` 링을 표시한다.

---

## 5. 모션 원칙

- **즉각적이고 기계적인 스냅(Snappy Mechanical)**: 체육관 스톱워치 버튼처럼 탄성·바운스 없이 짧고 정확하게 반응한다.
  - 눌림/상태 전환: `120ms cubic-bezier(0.2, 0, 0, 1)` (`transform: scale(0.97)`)
  - 시트 열림·게이지 채움: `200ms cubic-bezier(0.2, 0, 0, 1)`
- **저모션 존중**: `@media (prefers-reduced-motion: reduce)` 환경에서는 모든 전환·애니메이션·변형을 즉시 완료(`0.01ms`)로 축소한다.

---

## 6. 확장 컴포넌트 & 아이콘

- **아이콘 확장 (`assets/icons.svg`, 24×24, `stroke-width="2"`, `currentColor`)**:
  - 보충제·활동·더블스·마일스톤 (8종): `i-pill`, `i-dumbbell`, `i-run`, `i-swim`, `i-yoga`, `i-users`, `i-medal`, `i-flame`
  - 인증·코치·작전 (5종): `i-login`, `i-logout`, `i-qr`, `i-whistle`, `i-target`
  - 동작 사전·분류 (7종): `i-book`, `i-squat`, `i-push`, `i-pull`, `i-core`, `i-fullbody`, `i-heart`
- **프로그램 아이콘 스프라이트 (`assets/programs.svg`)**: 81종 F45 프로그램 전용 기하 심볼(`#p-<slug>`). 공식 로고를 복제하지 않고 24×24 / `stroke-width="2"` / `currentColor` 단색 선 아이콘으로 통일하며, `.prog` 타일(`40×40`, `--sm: 28×28`)의 `data-type` 토큰 컬러로 근력·유산소·하이브리드를 구분한다.
- **타이머 위상 링 (`.timer__ring[data-phase]`)**: `down`(`--strength`), `hold`(`--accent`), `up`(`--cardio`), `ready`(중립) 테두리·이중 링·틴트로 주변시야 식별을 돕고, `.timer__phase` 대비 4.5:1 이상과 저모션 즉시 색 전환을 유지한다.
- **상태 엣지 카드 (`.card[data-state="ok|warn|danger"]`)**: `::after` + `overflow: hidden`으로 모서리 곡률을 유지한 좌측 3px 상태 바를 표시하고 내부 `.bar__fill` 색을 동기화한다.
- **마일스톤 번호판 (`.milestones` / `.milestone`)**: 6열 고정 그리드로 320px에서도 1줄을 유지하며, `done`(솔리드 채움+아이콘) / `next`(2px 강조 테두리+상단 바) / `locked`(점선 테두리+중립 투명)로 색과 형태를 동시 부호화한다.
- **더블스 분배 바 (`.split`) & 만점 눈금 (`.bar__cap`)**: `.split__part`는 `--v` 비율(`flex-grow`)과 `me`(`--strength`/`--bg`)·`partner`(`--accent`/`--on-accent`) 고대비 조합을 쓰며, `.bar__cap`은 `--text` 코어 + `--bg` 1px 아웃라인으로 빈 트랙·채움 바 모두에서 시인성을 확보한다.
- **체크 칩 (`.checks`) · HYROX 종목 (`.station`) · 배지 (`.badge--focus`, `.badge--bw`)**: `.checks .chip`은 44px 터치 높이를 유지하면서 `--ok-soft` 완료 톤으로 8개 밀집 시 피로를 줄인다. `.station`은 2열 그리드로 360px에서 이름·스테퍼를 한 줄에 배치하고 `.split`을 하단 전체 폭으로 둔다. `.badge--focus`는 `::after`로 44×44px 터치 영역을 확보한다.
- **PEAK500 작전 카드 (`.plan`)**: `.card`와 동일한 표면·테두리를 쓰고 `.plan__gain` 고정폭 볼트 수치(`data-full` 시 중립 배지 전환)와 `3.25rem` 고정 꼬리표 열(`.plan__row`)로 360px 두 줄 줄바꿈에도 설명 좌측 정렬을 유지한다.
- **동작 사전 아코디언 (`details.move`)**: `summary.move__head`(최소 높이 56px, 우측 CSS 셰브론 회전) + `3rem` 고정 라벨 열(`.move__row`: 방법·요령·쉽게) + `.move__tags`(도구·종목·주의 배지) 구조.
- **프로그램 타일 (`.prog`, `assets/programs.svg`)**: 프로그램마다 알려진 상징을 소재로 새로 그린 독자 아이콘(24×24, 선 두께 2, `currentColor`). 40px 타일에 22px 그림, 순위 목록은 `.prog--sm`(28px/16px). 색은 유형(`data-type`)만 나타내고 프로그램 구분은 그림이 맡는다. F45 공식 로고를 베끼지 않는다.
- **동작 사전 (`details.move`)**: 영어 이름을 굵게, 한국어 이름을 보조로 두고 펼치면 `.move__row`(방법/요령/쉽게)와 `.move__tags`(도구·종목·주의)가 나온다. 분류 아이콘은 `i-squat`, `i-push`, `i-pull`, `i-core`, `i-fullbody`, `i-heart`.
