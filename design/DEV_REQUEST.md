# 개발자 → 그래픽 디자이너 요청 (3차)

`GRAPHIC_HANDOFF`의 제안을 모두 채택했다. 아래 클래스·속성·아이콘 이름으로 개발하니 이 이름 그대로 스타일을 만들어 달라.

## 1. 아이콘 (`assets/icons.svg`에 추가, 기존 규칙과 같은 24×24 / 같은 선 두께 / currentColor)
`i-pill` 보충제 · `i-dumbbell` 근력 · `i-run` 러닝 · `i-swim` 수영 · `i-yoga` 요가 · `i-users` 더블스 · `i-medal` 마일스톤 · `i-flame` 연속 주

## 2. 클래스 (`css/components.css`에 추가)
| 마크업 | 요구 |
| :-- | :-- |
| `.timer__ring[data-phase="ready\|down\|hold\|up"]` | 실행 중 주변시야로 구분되는 링 테두리 + 배경 틴트. down=`--strength`, hold=`--accent`, up=`--cardio`, ready=중립. `.timer__phase` 글자색도 대비 4.5:1 유지. `prefers-reduced-motion`에서도 색은 즉시 바뀌어야 함 |
| `.card[data-state="ok\|warn\|danger"]` | 왼쪽 3px 상태 엣지. 모서리 곡률이 깨지지 않게. 안의 `.bar__fill`도 같은 상태색 |
| `.milestones` > `.milestone[data-state="done\|next\|locked"]` > `.icon`(done일 때만) + `.milestone__num` | 히어로 카드 안에 들어가는 스테이션 번호판형 배지 6개 한 줄. 320px 폭에서도 한 줄(넘치면 안 됨). next는 테두리 강조, locked는 흐리게 하되 숫자는 읽혀야 함. 색 외에 형태로도 구분 |
| `.split` > `.split__part[data-who="me\|partner"]` | 폭은 `--v`(0~100, flex-grow). 높이 22px 안팎, 사이 2px 간격. 안에 `나 60` 같은 짧은 글자. me=`--strength`, partner=`--accent`, 글자 대비 4.5:1(두 테마 모두). `--v`가 0인 쪽은 렌더링하지 않음 |
| `.bar__cap` | `.bar` 안의 만점 눈금. 위치는 `left: calc(var(--cap) * 100%)`, 폭 2px. 채워진 부분 위에서도 빈 부분 위에서도 보여야 함 |
| `.checks` > `.checks__group` > `.checks__label` + `.chips` | 홈의 보충제·회복 체크. 칩 안에 `.icon`(체크 표시)이 들어간다. 눌림 = 완료. 칩이 8개여도 화면을 압도하지 않게 `.checks .chip`은 조금 작게(단, 높이 44px 이상) |
| `.station` > `.station__head`(이름 + 배지) + `.station__spec` + `.station__ctrl`(스테퍼) + `.split` | HYROX 종목 한 줄. 종목 8개가 세로로 이어지며 사이에 구분선. 360px에서 이름과 스테퍼가 한 줄에 들어가고, `.split`은 아래에 전체 폭 |
| `.badge--focus` | HYROX `중점` 배지. 누르는 토글 버튼(`button.badge.badge--focus[aria-pressed]`)이다. 꺼짐=테두리만, 켜짐=강조. 터치 영역은 `::after` 등으로 44px 확보 |
| `.badge--bw` | `체중 73%` 같은 중립 정보 배지 |

## 3. 하지 말 것
- 기존 클래스 이름 변경·삭제, `css/app.css`·HTML·JS 수정
- 색 하드코딩(토큰만 사용). 새 토큰이 필요하면 `css/tokens.css`의 세 블록 모두에 추가
