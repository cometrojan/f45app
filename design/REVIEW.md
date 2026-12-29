# F-LOG 2차 디자인 리뷰 & 색각 개선안 (REVIEW.md)

대상 스크린샷: `shots/dark-{home,records,stats,challenge,settings,sheet,tempo,body,peak,hyrox}.png`, `shots/light-{home,records,stats,challenge,sheet}.png`

---

## 1. 색각 검증기 대응 — 세션 유형 팔레트 개편

### 원인 요약
- **라이트 테마**: 기존 `--cardio(#c43c0e)`와 `--hybrid(#8a6100)`는 모두 적록색각(제1·제2색맹)에서 동일한 **중간 밝기 황갈색(+b\*) 축**으로 겹쳐 ΔE 3.6으로 사실상 구분 불가했다.
- **다크 테마**: 기존 `--hybrid(#f5c842)`는 OKLCH 밝기 `L=0.85`로 혼자 튀며, 단순히 황색 밝기만 `≤ 0.78`로 낮추면 `--cardio(#ff7a45)`와 제2색맹(Deuteranopia) 축에서 다시 충돌한다(ΔE ≈ 5.3).
- **해법**: Okabe-Ito 3원색 원리에 따라 **파랑(`-b*`) · 버밀리온/골드(`+b*`) · 마젠타/퍼플(중립 회색~어두운 슬레이트)** 세 축으로 분리해, 라이트/다크 모두 일반 시각(ΔE ≥ 15)과 적록색각(ΔE ≥ 8)을 여유 있게 통과하도록 재설계했다.

> 아래 ΔE 수치는 OKLab 유클리드 거리×100 기준(적록색각은 제1·제2색맹 중 최솟값)이며, 모든 색은 `--ok`/`--warn`/`--danger` 상태색과 색상환·채도상 분리된다.

### 1.1 라이트 테마 후보 (`--strength: #0f5ec4` 유지, 기준 대비 `#ffffff` ≥ 4.5:1)

| 구분 | `--strength` | `--cardio` | `--hybrid` | OKLCH L / C (S·C·H) | 흰 배경 대비 (S·C·H) | 일반 ΔE 최소 | 적록색각 ΔE 최소 | 파생색 (`-soft` / `-line`) & 특징 |
| :--- | :--- | :--- | :--- | :--- | :--- | :---: | :---: | :--- |
| **1안 (적용)** | `#0f5ec4` | **`#b83d0a`** (버밀리온 오렌지) | **`#9a247e`** (플럼 마젠타) | L `0.50 / 0.53 / 0.48`<br>C `0.18 / 0.17 / 0.18` | `6.1 / 5.7 / 7.2 : 1` | **17.8** (C-H) | **13.0** (S-H) | `cardio`: `rgba(184,61,10, 0.10 / 0.35)`<br>`hybrid`: `rgba(154,36,126, 0.10 / 0.35)`<br>다크 1안과 1:1 의미 통일, 태그 배경 위에서도 대비 ≥ 4.9:1 |
| **2안 (예비)** | `#0f5ec4` | **`#ad2072`** (베리 마젠타) | **`#7e7100`** (올리브 골드) | L `0.50 / 0.51 / 0.54`<br>C `0.18 / 0.19 / 0.11` | `6.1 / 6.5 / 4.9 : 1` | **25.5** (C-H) | **12.8** (C-H) | `cardio`: `rgba(173,32,114, 0.10 / 0.35)`<br>`hybrid`: `rgba(126,113,0, 0.11 / 0.36)`<br>복합의 골드 계열 유지 + 일반 시각 3쌍 모두 ΔE ≥ 25 |
| **3안 (예비)** | `#0f5ec4` | **`#c43c0e`** (기존 유지) | **`#8b298c`** (로열 퍼플) | L `0.50 / 0.55 / 0.47`<br>C `0.18 / 0.18 / 0.18` | `6.1 / 5.3 / 7.5 : 1` | **20.2** (S-H) | **9.7** (S-H) | `cardio`: `rgba(196,60,14, 0.10 / 0.35)`<br>`hybrid`: `rgba(139,41,140, 0.10 / 0.35)`<br>기존 유산소 유지, `--danger(#c81e32)`와 마젠타 분리 최대화 |

### 1.2 다크 테마 `--hybrid` 후보 (`--strength: #5aa9ff`, `--cardio: #ff7a45` 유지, L ≤ 0.78)

| 구분 | `--hybrid` | OKLCH L / C | `--surface(#14181e)` 대비 | 일반 ΔE (vs S / vs C) | 적록색각 ΔE 최소 (vs S / vs C) | 파생색 (`-soft` / `-line`) |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| **1안 (적용)** | **`#d868b0`** (오키드 마젠타) | `0.67 / 0.16` | `5.5 : 1` | `22.7 / 17.4` | **`11.9 / 17.4`** | `rgba(216, 104, 176, 0.16 / 0.45)` |
| **2안 (예비)** | **`#df73ba`** (라이트 오키드) | `0.70 / 0.16` | `6.2 : 1` | `21.7 / 16.8` | **`11.3 / 16.8`** | `rgba(223, 115, 186, 0.16 / 0.45)` |
| **3안 (예비)** | **`#d970bf`** (비비드 오키드) | `0.69 / 0.16` | `5.9 : 1` | `21.2 / 18.2` | **`10.2 / 17.6`** | `rgba(217, 112, 191, 0.16 / 0.45)` |

- 1안은 `css/tokens.css`의 `:root`, `@media (prefers-color-scheme: light)`, `:root[data-theme="light"]` 세 블록 모두에 반영 완료했다.

---

## 2. 스크린샷 UI 리뷰 — `css/components.css` 직접 수정 내역

*(개발자 수정 중인 3건 — 링크 카드 밑줄, 섹션 제목 옆 링크 여백, 시간대 라벨 잘림 — 은 제외하고 정리함)*

1. **퍼포먼스 상단 세그먼트 탭 밑줄 제거 (`dark-tempo/body/peak/hyrox`)**: `.seg__opt`가 `<a>`로 렌더링되어 5개 탭 전체에 브라우저 기본 밑줄이 노출되었다. `text-decoration: none`, `white-space: nowrap`, `[aria-current="page"]` 활성 스타일 지원 및 5탭 폭 맞춤(`font-size: 0.8125rem; padding: 0 6px`) 적용.
2. **히어로 카드 상단 모서리 꺾임 수정 (`home`, `challenge`, `hyrox`)**: `.card--hero`의 `border-top: 3px`가 `border-radius: 14px`와 만나 좌우 상단 모서리가 뾰족하게 잘리는 현상이 있었다. `overflow: hidden` + `::before` 3px 상단 바 방식으로 교체해 균일한 곡률을 유지.
3. **섹션 제목 우측 버튼 위계 정리 (`challenge`)**: `누적 미션 [+ 추가]`, `인바디 전·후 [입력]` 버튼이 48px 기본 `.btn` 크기로 13px 섹션 제목을 압도했다. `.section__head .btn`을 `min-height: 40px; font-size: 0.8125rem; border-color: var(--line)`로 축소해 위계를 맞춤.
4. **알림 박스 내 보조 버튼 대비 개선 (`stats`, `home`)**: `.notice`와 내부 `[기록 채우기]` 버튼 배경이 모두 `--surface-2`로 겹쳐 버튼이 묻혔다. `.notice .btn` 배경을 `--surface`로 올리고 아이콘 색상을 상태별로 정리.
5. **스테퍼 이중 테두리 완화 및 폭 최적화 (`challenge`, `tempo`, `hyrox`)**: `.stepper` 내부 `-`/`+` 버튼이 `--surface-2` + `--line-strong`으로 외곽과 이중 박스를 만들고 폭을 과도하게 차지해 HYROX 종목명이 2줄로 밀렸다. 내부 `.btn--icon`을 `44px` + `--surface` 배경 + `--line` 테두리로 정리하고 `.stepper__val` 최소 폭을 `58px`로 조정.
6. **카드 호흡·단위 간격·시트 닫기·탭바 인디케이터 마감**:
   - `.card` 기본 간격을 `var(--space-3)`(12px)으로 확대(`.stat`는 4px 유지), `.stat__unit` 좌측 여백 `4px`로 확대.
   - `.tabbar__item[aria-current="page"]::before`를 `top: calc(-1 * var(--space-1))`로 올려 탭바 상단 경계선에 밀착.
   - `.sheet__head .btn--icon` 닫기 버튼을 고스트 스타일로 경량화, `.chip` 비선택 테두리를 `--line`으로 완화.
   - `.cal__cell` 세로 중앙 정렬(`29` 오늘 셀 여백 불균형 해소), `.cal .legend` 상단 구분선 추가, `.view:has(.fab)` 하단 여백 추가로 마지막 항목이 FAB에 가리지 않도록 보완.
   - `.timer` 하단 설명 텍스트 중앙 정렬 및 `text-wrap: balance` 적용(`dark-tempo`의 `8 / 회 40초` 줄바꿈 어색함 해소).

---

## 3. 개발자 요청 (`css/app.css` 및 SVG)

### 3.1 월별 출석 막대 차트 왼쪽 막대/라벨 잘림 (`dark-stats`, `light-stats` — SVG)
- **증상**: `월별 출석` 차트 맨 왼쪽 막대가 절반 잘리고 X축 첫 라벨이 `: 26.1`처럼 잘려 보이며, 상단 `30` 라벨이 막대 꼭대기와 맞닿는다.
- **요청**: SVG `viewBox` 좌측 여백(padding-left)을 최소 `12~16px` 확보하거나 표시 월 수를 `viewBox` 폭에 맞추고, Y축 최댓값(`30`) 라벨 위에 `6~8px` 상단 여백을 추가해 주세요.

### 3.2 챌린지 `주차별 출석` 5+2 비대칭 줄바꿈 & 좌우 패딩 (`dark-challenge`, `light-challenge`)
- **증상**: 7주가 5개 + 2개로 줄바꿈되어 2행 우측이 크게 비고, `.wk` 좌우 패딩이 `0`이라 `실제 6` 텍스트가 좁은 폭에서 테두리에 가깝다.
- **요청 (`css/app.css`)**:
```css
.weeks {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--space-2);
}
.wk {
  padding: var(--space-2) var(--space-1);
}
```

### 3.3 카드 안 표 마지막 행 하단선 제거 (`dark-peak`)
- **증상**: PEAK 카드의 마지막 종목(`로잉 에르그`) 아래에도 `border-bottom`이 남아 바로 아래 `[편집]` 버튼과 선이 겹쳐 보인다.
- **요청 (`css/app.css`)**:
```css
.table tbody tr:last-child td {
  border-bottom: 0;
}
```

### 3.4 설정 화면 진입 시 상단 톱니 아이콘 활성 표시 (`dark-settings`)
- **증상**: 설정 화면에서도 우측 상단 톱니 아이콘이 비활성(`--text-dim`) 색으로 유지된다.
- **요청 (`css/app.css`)**:
```css
.topbar .btn--icon[aria-current="page"] {
  color: var(--accent);
}
```
