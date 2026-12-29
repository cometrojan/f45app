# F-LOG

F45 출석, 챌린지, 근력·인바디·PEAK 500·HYROX 준비를 한곳에 기록하는 개인용 웹앱(PWA)입니다. F45와 관련 없는 비공식 앱입니다.

- 빌드 과정 없는 HTML/CSS/JS. GitHub Pages가 저장소를 그대로 서비스합니다.
- **이 저장소에는 개인 기록이 없습니다.** 기록은 기기 안에 저장되고, 원하면 본인의 비공개 저장소(`data.json`)와 동기화합니다.
- 디자인: Antigravity CLI (`design/DESIGN.md`) · 개발: Claude Code

## 개발

```
npm install
npm start          # http://127.0.0.1:4545
npm test           # 로직·가져오기·Glofox 모듈
npm run test:e2e   # 실제 Chrome으로 화면 검사
```

엑셀 변환: `python tools/convert_excel.py 기록.xlsx private/seed.json private/profile.json`

F45 앱 화면 녹화·캡처 읽기(윈도우): `python tools/read_captures.py 녹화.mp4 private/rows.json` — 문자 인식은 PC 안에서만 합니다.

## 여러 기기에서 쓰기

1. GitHub에 **비공개** 저장소를 만듭니다(예: `f45-data`).
2. [Fine-grained 토큰](https://github.com/settings/personal-access-tokens/new)을 그 저장소 하나, `Contents: Read and write` 권한으로 만듭니다.
3. 앱 첫 화면의 로그인에 저장소와 토큰을 넣습니다. 공개 저장소는 앱이 거절합니다. 다른 기기는 설정 → 다른 기기 로그인의 QR을 찍으면 됩니다.

## F45 - Korea (new) 앱 연동

이 앱은 Glofox(ABC Fitness) 플랫폼입니다. `sync/glofox.mjs`는 공식 [API 문서](https://api-portal.glofox.com/api-portal/#/glofox/api-reference)의 `GET /2.0/bookings`로 본인의 출석만 읽습니다.

- API 키는 지점의 superadmin만 신청할 수 있습니다. 회원 로그인 토큰을 API 호출에 쓰는 것은 공식 문서가 금지하므로 지원하지 않습니다.
- 키를 받으면 `templates/f45-data/`의 워크플로를 비공개 저장소에 넣고 secrets 4개(`GLOFOX_BRANCH_ID`, `GLOFOX_API_KEY`, `GLOFOX_API_TOKEN`, `GLOFOX_USER_ID`)를 등록합니다.
- 문서 형식을 흉내 낸 서버로만 시험했습니다. 실제 키로는 아직 확인하지 못했습니다.
