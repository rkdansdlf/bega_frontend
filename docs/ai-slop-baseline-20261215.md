# AI 생성 느낌 패턴 기준 (2026-12-15)

`npm run uiux:slop:report`가 운영 UI 소스(`src/**/*.tsx|css`, 테스트 제외)에서 패턴 건수를 영역별로 센다.
보고 전용이며 CI를 실패시키지 않는다. 건수는 검토 후보일 뿐 결함 판정이 아니다.

## 기준 (origin/main `5bd267ed0`)

| 패턴 | 건수 | 파일 | 영역별 |
|---|---|---|---|
| 장식용 그라디언트 (`decorative-gradient`) | 35 | 20 | mate-chat 16, other 6, ai-chatbot-coach 4, offseason 3, mypage 3, prediction 2, home 1 |
| 유리 효과(backdrop-blur) (`backdrop-blur`) | 36 | 23 | cheer 12, stadium 6, offseason 5, mate-chat 4, other 3, shell 3, prediction 3 |
| 글로우용 큰 blur (`glow-blur`) | 1 | 1 | offseason 1 |
| hover 이동·확대 (`hover-motion`) | 35 | 21 | cheer 9, stadium 9, shell 6, offseason 4, other 3, prediction 2, mate-chat 1, mypage 1 |
| Sparkles 아이콘 (`sparkles-icon`) | 28 | 15 | mypage 12, offseason 7, ai-chatbot-coach 3, admin 3, other 2, prediction 1 |
| 이모지 (`emoji`) | 179 | 26 | emoji-picker 105, retro 32, mate-chat 19, stadium 6, ai-chatbot-coach 4, shell 4, other 4, offseason 2, admin 1, landing 1, prediction 1 |
| 영문 대문자·넓은 자간 라벨 (`uppercase-tracking`) | 86 | 37 | stadium 34, offseason 25, other 7, admin 5, mate-chat 4, shell 4, ai-chatbot-coach 3, internal-qa 2, cheer 1, home 1 |
| 큰 그림자 (`heavy-shadow`) | 48 | 30 | offseason 9, admin 8, stadium 8, ai-chatbot-coach 6, other 6, mate-chat 4, shell 3, prediction 2, cheer 1, mypage 1 |
| 큰 둥근 모서리 (`oversized-radius`) | 68 | 35 | offseason 33, mate-chat 12, cheer 5, admin 5, ai-chatbot-coach 3, home 3, other 2, shell 2, mypage 2, prediction 1 |
| 주의 끄는 반복 애니메이션 (`attention-motion`) | 2 | 2 | admin 1, ai-chatbot-coach 1 |

- `emoji`의 `emoji-picker` 105건은 이모지 선택기의 기능이라 대상이 아니다. `retro` 32건은 레트로 게임 연출이라 이번 정리에서 제외한다.
- 관리자·디버그 화면의 영문 라벨도 제외한다.

## 진행 순서

| 단계 | 영역 | 상태 |
|---|---|---|
| 0 | 집계 스크립트와 기준 | 완료 |
| 1 | 랜딩·홈 | 이 브랜치 |
| 2 | 응원석·구장 가이드 | 예정 |
| 3 | 같이가요·채팅 | 예정 |
| 4 | AI 챗봇·코치 | 예정 |
| 5 | 마이페이지 | 예정 |
| 6 | 오프시즌 표·상세 영문 라벨 | 예정 |
| 7 | 전체 문구 점검 | 예정 |

## 1단계 변경 (랜딩·홈)

- 영문 라벨을 한국어로 바꾸거나 지웠다: `APP PREVIEW` → `앱 미리보기`, `HOW TO START` → `시작하기`, `OFFSEASON INSIGHT` → `오프시즌 인사이트`, 홈 `Scoreboard`·`Support Panels` 제거, 매치 보드의 `KBO League`·`Postseason`·`Korean Series`·`Upcoming` 제거 (한국어 제목이 이미 같은 뜻을 전한다).
- 홈 보조 패널의 설명 문구 "오늘 경기 확인 후 이어보는 보조 정보"를 지웠다.
- 랜딩 히어로의 `SCROLL` 표시와 그 그라디언트 선을 지웠다.
- 홈 제목 옆 막대의 그라디언트를 단색으로 바꿨다.
- 푸터 저작권 연도를 고정값 2025에서 현재 연도로 바꿨다.
- `RETRO MODE`는 레트로 게임 브랜딩이라 유지했다.
