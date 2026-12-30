# 개발자 → 그래픽 디자이너 요청 (5차, 반영 완료)

출석 기록에 프로그램 아이콘을 붙이고, 동작 사전 화면을 새로 만든다.

## 1. 프로그램 아이콘 (`assets/programs.svg`, 새 파일)
- symbol id는 `p-<이름>`. 이름 목록은 `js/programs.js`의 `PROGRAMS` 80개와 하나씩 짝이 맞아야 한다.
- 24×24 / 선 두께 2 / round / currentColor. 22px과 16px에서도 구분되게 단순하게.
- 프로그램 이름의 뜻을 살린 독자적인 그림으로. F45 공식 로고·워드마크·다른 회사의 상표를 베끼지 말 것. `<text>` 금지.

## 2. 분류 아이콘 (`assets/icons.svg`에 추가)
`i-book`, `i-squat`, `i-push`, `i-pull`, `i-core`, `i-fullbody`, `i-heart`

## 3. 클래스 (`css/components.css` 끝에 추가)
`.prog[data-type]`, `.prog--sm`, `details.move > summary.move__head(.move__icon + .move__name) + .move__body`, `.move__row`, `.move__tags`

## 4. 하지 말 것
- 기존 클래스·아이콘 변경이나 삭제, `css/app.css`·HTML·JS 수정, 색 하드코딩
