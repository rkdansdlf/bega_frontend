# 디자인 정합성 누락 분석과 새 기준 (2026-12-15)

Cypress 통과 건수가 2천 건을 넘는데도, 몇 번만 클릭하면 보이는 디자인 결함이 남아 있었다. 이 문서는 그 결함이 왜 검사를 통과했는지(목표 0), 무엇을 기준으로 바꿨는지(목표 1), 새 기준을 어떻게 믿을 수 있는지(목표 2), 무엇을 고쳤는지(목표 3)를 기록한다.

## 1. 기존 검사가 실제로 확인하던 것

| 관찰 | 근거 | 의미 |
| --- | --- | --- |
| `it` 블록 909개가 2천 건 이상 실행됨 | 예: `admin-users-states-design.cy.ts`는 role 2 × 폭 3 × 글자 크기 2 × 테마 2 = 24회 | 같은 판정을 조건만 바꿔 반복한다. 실행 건수는 늘지만 검사 범위는 그대로다. |
| `cy.screenshot` 502곳, 이미지 비교 0곳 | `matchImage`·스냅샷 비교 없음. 비주얼 감사 리포트의 기본 분류는 `pending visual review` | 찍기만 하고 기준 이미지와 비교하지 않는다. |
| 판정은 박스 기하 위주 | `findings`: overflow, 44px, 부모 기준 잘림, 포커스 순서, pill과 박스의 left/width 차이 | 박스는 맞아도 박스 안의 **내용**(글자 위치, 색)은 검사하지 않는다. |
| 단위 테스트 일부가 소스 문자열 검사 | `src/**/*.test.*` 중 47개 파일이 `readFile(new URL('./X.tsx'))`로 class 문자열을 정규식 비교 | 렌더링 결과가 아니라 코드에 특정 문자열이 있는지를 확인한다. |
| 겹침 허용 표식 | 하단 탭바에 `data-vqa-content-overlay="allowed"` | 탭바가 내용을 가리는 상황이 일괄 허용된다. |
| CI가 실제로 돌리는 스펙은 일부 | 워크플로와 preset이 지정하는 Cypress 스펙은 246개 중 약 22개(약 9%). `navbar-responsive.cy.ts`도 어떤 워크플로에서도 실행되지 않았다 | 통과 건수 대부분은 로컬 실행 결과이고, PR을 막는 게이트가 아니다. |
| 항상 빨간 게이트 | `npm run uiux:policy:check`가 main에서 이미 62건으로 실패하고, CI `frontend-unit` 잡도 실패 중 | 늘 실패하는 게이트는 아무 결함도 막지 못한다. |

## 2. 놓친 결함과 원인 분류

| ID | 화면 / 재현 | 결함 | 왜 통과했나 |
| --- | --- | --- | --- |
| E-1 | 데스크톱(1280) 상단 메뉴 아무 탭이나 클릭 | 메뉴 글자가 40px pill 안에서 8px 위로 붙어 있음. 링크에 고정 높이만 있고 flex 정렬이 없었음 (`PublicNavbar.tsx`, `Navbar.tsx`) | **판정 기준 없음**: `navbar-responsive.cy.ts`는 pill과 링크 박스의 left/width 차이만 비교하고, 글자가 박스 중앙에 있는지는 보지 않았다. |
| E-2 | 모바일(390) DM 대화에서 내 메시지 | 삭제 버튼이 화면 밖으로 밀려 보이지 않고, 문서가 가로로 16px 스크롤됨. 래퍼의 `relative`가 빠진 뒤 `absolute -right-4 -top-4`가 바깥 기준으로 배치됨 (`dm/DirectMessageRuntime.tsx`) | **상태 미도달 + 판정 기준 없음**: 기존 overflow 검사는 경로 일부와 고정 데이터만 다뤘고, "조작 가능한 컨트롤이 화면이나 잘림 영역 밖으로 나갔는가"를 판정하지 않았다. |
| E-3 | 로그인 후 모든 화면 우하단 | 챗봇 버튼이 Tailwind `green-900`/`green-800`(브랜드 토큰 아님)을 쓰고, hover 색이 기본 색과 같음 (`ChatBotFloatingButton.tsx`) | **판정 기준 없음**: 정적 드리프트 검사는 원시 hex만 보고, Tailwind 기본 팔레트 클래스는 보지 않는다. 단위 테스트는 소스 문자열만 확인했다. |
| E-4 | 없는 주소, 잘못된 구장 주소(`/stadium/jamsil`) | 404 화면의 주 버튼과 아이콘이 `emerald-600`. 오류 경계(`ErrorBoundary`)와 오류 신고 패널도 같은 문제 | E-3과 같다. |

## 3. 새 기준 (`scripts/lib/design-integrity-probe.mjs`)

박스가 아니라 사람이 보는 결과를 판정한다. 모든 규칙은 실제 브라우저에서 계산된 값으로 판단한다.

| 규칙 | 판정 |
| --- | --- |
| `label-centering` | 경계가 있는 컨트롤의 한 줄 라벨이 보이는 박스(border box)의 세로 중앙에서 3px 이내에 있는가 |
| `control-escape` | 조작 가능한 컨트롤이 뷰포트 밖으로 나가거나, `overflow: hidden/clip` 조상에 1/3 이상 잘리지 않았는가. 의도된 가로 스크롤 영역은 제외 |
| `document-overflow` | 문서가 가로로 스크롤되지 않는가. 원인 요소를 함께 보고 |
| `chrome-occlusion` | 고정/스티키 크롬(헤더, 하단 탭바, 플로팅 버튼)에 가려진 컨트롤이 **어떤 스크롤 위치에서도 드러나지 않는** 경우만 결함. 모달과 그 배경 뒤는 제외 |
| `brand-palette` | 초록 계열로 채운 컨트롤이 `index.css`의 브랜드 토큰 값(`--primary`, `--action-primary-*`, `--brand-primary-*`)을 쓰는가. 토큰은 요소가 속한 테마 범위(라이트, 중첩 `.dark`)에서 계산 |
| `overlay-leak` | 오버레이를 닫은 뒤 스크롤 잠금과 전체 화면 레이어가 남지 않는가 |

실행기(`scripts/design-integrity-audit.mjs`)는 경로 39개 × 폭 1280/390 × 라이트/다크에 더해, **클릭 여정**(상단 메뉴 4회 클릭, 모바일 메뉴 열고 닫기, DM 대화 진입)을 실제로 수행하면서 매 단계마다 판정한다.

예외는 `contracts/design-integrity-exceptions-v1.json`에 사유와 담당 범위를 적어야만 허용된다. 예외가 더 이상 관측되지 않으면 stale로 실패시켜 예외 목록이 썩지 않게 한다. 현재 예외는 2건이다.

- 네이버 로그인 버튼: 외부 브랜드 가이드상 네이버 초록을 써야 함
- 잠실 좌석도: `design-consistency-audit.md`의 구장 좌석도 예외 범위

## 4. 새 기준을 믿을 근거 (`scripts/design-integrity-mutation.integration.mjs`)

통과 건수는 신뢰의 근거가 아니다. 대신 결함을 일부러 넣었을 때 잡히는지를 측정한다.

- 결함 주입 20종(규칙마다 최소 2종): **20/20 검출 (100%)**
- 무해한 변경 5종(다른 브랜드 토큰으로 색 변경, 중앙 정렬을 유지한 채 높이 변경, 스티키 헤더 밑으로 스크롤, 의도된 가로 칩 스크롤, 모달): **오탐 0/5**
- 기준 미달(검출률 < 90% 또는 오탐 ≥ 1)이면 실패한다.

측정 과정에서 검사기 자체의 결함 3건을 고쳤다. 패딩을 뺀 content box 기준이라 비대칭 padding을 못 보던 문제, 크기만으로 모달을 추정하던 문제, 화면 위치로 크롬 고정 방향을 추정하던 문제다. 앞의 둘은 mutation으로 드러났다. 셋째는 첫 실행에서 오탐(스크롤하면 드러나는 요소까지 가려짐으로 판정)으로 드러났고, 고정 방향 추정 대신 실제 스크롤 위치별로 확인하는 방식으로 바꿨다.

양방향 확인도 했다.

- 수정 전 소스: 게이트 실패. E-1 ~ E-4가 모두 검출됨
- 수정 후 소스: 0 unexpected, 16건은 모두 등록된 예외로 판정되어 통과

## 5. 실행 방법

```bash
npm run design-integrity:test        # 순수 로직 단위 테스트 (브라우저 불필요)
npm run design-integrity:audit       # 개발 서버(기본 127.0.0.1:5180)가 떠 있어야 함
npm run design-integrity:mutation    # 검출률/오탐 측정
```

CI: `.github/workflows/frontend-ui-qa.yml`의 `design-integrity` 잡이 위 세 단계를 실행하고, `navbar-e2e` 잡이 `navbar-responsive.cy.ts`를 실행한다. 수동 실행은 workflow_dispatch의 `suite=design-integrity`로 한다.

## 6. 픽셀 비교 (`scripts/design-snapshots.mjs`)

계산된 값으로 판정하는 규칙이 못 보는 "그림 자체의 변화"는 사람이 승인한 기준 이미지와 픽셀로 비교한다.

- 대상: 클릭 한두 번이면 닿는 화면 10개(`SCREENS`). 홈·메이트·응원석·구장·로그인·마이페이지·DM 대화·404와, 스텁에 데이터가 없어 오류 상태로 고정되는 전력분석실(`prediction-error-desktop-dark`)이다. 데스크톱 1280과 모바일 390, 라이트와 다크를 섞었다.
- 결정성: 고정된 Playwright 이미지(`mcr.microsoft.com/playwright:v1.63.0-noble`) 안에서만 실행한다. 시계는 `2026-07-26 10:00 KST`, 시간대와 로케일은 고정하고, API는 스텁, 외부 요청은 차단, 애니메이션·트랜지션·캐럿은 끈다. 지연 로드되는 청크를 기다리려고 DOM이 1초간 조용해지고 로딩 자리표시가 화면에 없을 때 찍는다.
- 폰트: 앱은 Pretendard를 첫 상호작용 뒤 jsDelivr에서 불러온다. 기존 검사는 외부 요청을 막아 대체 폰트로 렌더링되고 있었다. 스냅샷에서는 같은 버전(npm `pretendard@1.3.9`)을 로컬에서 제공하고, 실제로 로드된 뒤에 찍는다.
- 판정: 채널 차이가 4를 넘는 픽셀이 화면당 25개를 넘으면 실패한다. 같은 이미지에서 두 번 연속 실행하면 모든 화면이 0픽셀 차이였다. 비율 기준(0.2%)과 채널 24로 시작했지만, E-3(green-900과 primary-dark의 채널 차이 16, 56px 버튼으로 화면의 0.17%)이 통과해서 기준을 좁혔다.
- 빨강 확인: E-1(네비 라벨 클래스)과 E-3(챗봇 버튼 색)을 되돌리면 5개 화면이 실패했다(2,930~5,680픽셀). diff 이미지에 네비 라벨과 챗봇 버튼만 빨갛게 표시됐다. 원복 후 다시 0픽셀이다.
- 승인 절차: `npm run design-snapshots:update`는 `contracts/design-snapshots/`에 후보만 쓴다. 기준 이미지는 PR 리뷰에서 PNG 변경을 사람이 보고 승인해야 기준이 된다. CI의 `design-snapshots` 잡은 비교만 하고, 실패하면 `reports/design-snapshots/*.diff.png`를 아티팩트로 올린다.
- 이번에 올린 기준 이미지는 수정(E-1~E-4) 이후 화면이다. 리뷰 시 함께 확인할 점: 모바일 DM 대화 화면은 처음 열었을 때 입력창 아래쪽이 하단 탭바에 가려진다(스크롤하면 드러나므로 `chrome-occlusion` 규칙은 잡지 않는다). 의도한 배치인지 결정이 필요하다.

실행:

```bash
npm run design-snapshots:deps
npx vite --host 127.0.0.1 --port 5180 --strictPort   # VITE_API_BASE_URL=/api VITE_PROXY_TARGET=http://127.0.0.1:9 VITE_ENABLE_CLOUDFLARE_PLUGIN=false
npm run design-snapshots          # 비교 (Docker 필요)
npm run design-snapshots:update   # 의도한 변경일 때 후보 기준 이미지 갱신
```

## 7. 남은 일과 한계

- 조건 조합만 늘리는 Cypress 매트릭스 축소는 하지 않았다. 이 세션 환경에서 Cypress 바이너리를 내려받을 수 없어(download.cypress.io 차단) 줄인 결과를 실행해 검증할 수 없기 때문이다.
- `navbar-responsive.cy.ts`는 이번에 처음 CI에서 돌렸다. 26개 중 2개가 실패했고 둘 다 main에서도 실패한다(`cypress/included:15.18.0`으로 로컬에서 main과 이 브랜치를 같은 조건으로 비교).
  - "motion hooks" 테스트(transition duration 0): 테스트 결함이었다. 테마 공급자가 마운트 때 두 프레임 동안 `*{transition:none!important}`를 넣는데(`useTheme` `disableTransitionsTemporarily`), 테스트가 이 값을 재시도 없이 한 번만 읽어 긴 실행 후반에 그 구간에 걸렸다. 읽기를 재시도(`.should`)로 바꿨다. main 전체 실행 3회 모두 실패, 수정 후 전체 실행 4회 모두 통과. 이 테스트 끝에 넣은 라벨 중앙 단언도 이제 Cypress에서 실제로 실행되어 통과한다.
  - "compact at 200%" 테스트(스크롤 후 캡슐 폭 1180 > 1100): 테스트 결함이었다. 메이트 작성 마법사는 마운트 시 맨 위로 스크롤하는데(`useMateCreateController`), 라우트가 지연 로드라 테스트가 navbar만 기다리고 먼저 스크롤하면 그 스크롤이 되돌려졌다. 스크롤 호출을 기록해 원인을 확인했다. 수정 전 재현 조합 4회 중 2회 실패, main 전체 실행 3회 중 1회 실패. 페이지 마운트를 기다리게 바꾼 뒤 재현 조합 5/5, 전체 실행 3/3 통과.
- CI는 Cypress 스펙 246개 중 약 22개만 실행한다. 통과 수 2천여 건이 화면 범위를 대표하지 않는 이유다.
- `uiux:policy:check`가 main에서 실패하던 62건은 사유와 담당을 적어 기준선에 올려 해결했다. 처음에는 px 값을 "같은 값"의 rem 토큰(`px-[16px]` → `px-4`, `h-[44px]` → `h-11` 등)으로 바꿨는데, 이 치환은 16px 루트 글자에서만 같고 200% 글자에서는 두 배가 된다. 이 치환이 승부예측 코치 카드를 320px/200%에서 109px로 무너뜨렸다(§10-2). px 간격 치환은 모두 되돌려 원래 px 값으로 복구했고, 실제로 같은 값인 `text-13`·`text-24`(px 토큰)와 `min-w-36`(rem → rem)만 남겼다. 복구한 px 값 18건은 "의도된 고정 px" 사유로 기준선에 올렸다.
- 규칙은 한 줄 라벨, 초록 계열 브랜드 색 등 범위를 좁혀 오탐을 막았다. 여러 줄 카드의 정렬이나 중립색 일관성은 아직 판정하지 않는다. 이 공백은 픽셀 비교가 일부 메우지만, 기준 이미지에 없는 화면과 상태는 여전히 보지 못한다.

## 8. 조건 조합(매트릭스) 축소: 탐지로 판단

통과 수 2천여 건의 상당 부분은 같은 단언을 폭·테마·경로 조합으로 복제한 테스트다. 정적으로 세면 246개 스펙에 literal `it()` 909개, 템플릿 `it()` 197개가 있고, 템플릿은 실행 시 조합 수만큼 늘어난다. 조합 하나가 결함을 더 잡는지는 결함을 넣어 보고 판단했다.

대상: `navbar-responsive.cy.ts`의 경계 폭 매트릭스(7개 폭 × 로그인/비로그인 = 14개 테스트, 같은 "캡슐 안에 들어가는가" 단언).

| 넣은 결함 | 화면에서 깨지나 | 잡은 칸 |
|---|---|---|
| 우측 컨트롤 `min-w-[40rem]` | 깨짐 | 1024(2), 1100, 1180, 1279 |
| 인증 컨트롤 `min-w-[30rem]` | 깨짐 | 1279 |
| 모바일 캡슐 좌우 패딩 150px | 깨짐 | 768(2), 820(2), 920(2) |
| 메뉴 간격 `gap-16` | 레이아웃이 흡수(대조군) | 없음 |
| 로고 `lg:min-w-[22rem]` | 레이아웃이 흡수(대조군) | 없음 |

820, 920, 1100, 1180은 768, 1024, 1279가 놓친 결함을 하나도 잡지 않았다. 캡슐 폭이 `min(고정 폭, 100vw - 1rem)`이라 각 레이아웃 구간 안에서 화면 폭이 커질수록 캡슐도 커지고, 따라서 각 구간에서 가장 좁은 폭이 담기 가장 어렵다는 설명과도 맞는다. 구간은 768(모바일 크롬), 1024(뷰포트에 묶인 캡슐), 1279(고정 1180px 캡슐)다. 매트릭스를 3개 폭으로 줄였다(14 → 6개 테스트, 해당 구간 실행 35초 → 18초). 줄인 뒤에도 세 결함을 모두 잡았고 전체 스펙은 18/18 통과했다.

### 8-2. `qa-notice-responsive.cy.ts` (6개 뷰포트 × 2개 테마 × 4개 상태 + 밀집 4 = 52개)

먼저 기준선이 52개 중 24개 실패였다. be044f0(제목 단계 보정)에서 공지 제목이 h3 → h2로 바뀌었는데 이 스펙은 CI에서 돌지 않아 갱신되지 않았다. 선택자를 고쳐 52/52로 만든 뒤 측정했다.

| 넣은 결함 | 잡은 뷰포트 (테마) |
|---|---|
| 페이지네이션 줄바꿈 없음 + `min-w-[24rem]` | 320, 320/200%, 390, 390/200% (양쪽) |
| 헤더 버튼 줄 `min-w-[22rem]` | 320, 320/200%, 390/200% (양쪽) |
| 공지 제목 한 줄 고정 + 잘림 | 320/200% (양쪽) |
| 목록 항목 `dark:min-w-[30rem]` (다크 전용) | 320, 320/200%, 390, 390/200% (다크만) |
| 목록 행 `lg:min-w-[88rem]` (데스크톱 전용) | 1400, 1400/200% (양쪽) |
| 페이지네이션 간격 1 → 1.5 (대조군) | 없음 |

모바일은 320/200%가, 데스크톱은 1400/200%가 다른 뷰포트가 잡은 결함을 모두 잡았다. 테마는 다크 전용 결함을 다크 칸만 잡았으므로 둘 다 남겼다. 상태는 결함마다 잡은 상태가 달라 모두 남겼다. 52 → 18개로 줄였고(실행 1분 → 26초) 줄인 뒤에도 실제 결함 5종을 모두 잡았다. 이 스펙이 CI 밖에서 조용히 깨져 있었으므로 `navbar-e2e` 잡에 함께 넣었다.

### 8-3. 나머지 CI 밖 스펙 8개: 측정 방법과 판단 기준

§10 표의 스펙 8개(`design-responsive-regression`은 §10-1 결정 뒤 §8-11)를 수정 없는 코드에서 통과하게 만든 뒤(§10-4) 같은 방법으로 측정했다. 실행은 호스트의 Vite(`navbar-e2e` 잡과 같은 환경변수)와 `cypress/included:15.18.0`(Electron, `--network host`, `retries=0`)로 했다. 컨테이너에는 Pretendard를 마운트했다(§10-4). 결함은 스펙마다 실제 결함 3종 이상과 대조군 1종(모양만 바꾸고 단언이 잡으면 안 되는 변경)을 넣었다.

- 넣었는데 화면이 바뀌지 않은 결함(CSS 우선순위에 밀리거나 측정 뷰포트 밖)은 "흡수"로 따로 적고, 같은 종류의 결함을 다시 만들었다. 흡수 여부는 대조군 실행과 스크린숏을 비교해 확인했다.
- 잡은 칸이 0인 실제 결함은 화면에서 실제로 깨지는지 확인했다. 깨지는데 통과했다면 그것은 스펙의 누락이므로 단언을 보강했다(screen-type, prediction).
- 칸을 뺄 때의 기준: (1) 측정한 결함 중 그 칸만 잡은 것이 없고, (2) 단언이 넘침·폭 맞춤·도달 가능성처럼 같은 레이아웃 구간에서 가장 좁은 폭이 가장 어려운 종류일 때만 뺐다. 줄바꿈 위치를 보는 단언(독 라벨, 인증 문구의 두 글자 꼬리, Mate 단어 한 줄 유지)은 폭이 달라지면 줄이 바뀌는 위치가 달라지므로 폭을 남겼다. 실제로 인증 문구 결함은 390/200%에서는 잡히고 320/200%에서는 잡히지 않았다.
- 새 중단점을 만드는 결함(`min-[360px]:`, `max-[359px]:`, `@media (min-width: 900px)`)은 측정해서 표에 남겼지만 칸을 남기는 근거로 쓰지 않았다. 어떤 폭 집합이든 그 사이에 중단점을 두는 결함으로 깰 수 있기 때문이다(§8의 navbar 판단과 같은 기준).

결과 요약은 §8-10에 있다.

### 8-4. `mobile-dock-word-wrap.cy.ts` (22 → 12개)

구성: 독 2종(비로그인/로그인) × 경로 2개 × 폭 2개(320, 390) × 테마 2개 = 32px 글자 16개, 16px 글자 한 줄 라벨 4개, 이동 2개.

| 넣은 결함 | 잡은 칸 (22개 기준) |
|---|---|
| 로그인 독 열 수 5 → 4 | 로그인 32px 8칸, 16px 2칸 |
| 로그인 독 항목 `dark:min-w-[6rem]` (다크 전용) | 로그인 32px 다크 4칸, 로그인 이동 |
| 로그인 독 항목 `min-w-[6rem] dark:min-w-0` (라이트 전용) | 로그인 32px 라이트 4칸, 로그인 16px 2칸 |
| 라벨 글자 `max(0.65625rem, 14px)` | 16px 3칸(home, my-page, mate-create) |
| 둘째 낱말 조각의 `whitespace-nowrap` 제거 | 32px 16칸 전부 |
| 비로그인 독 오른쪽 여백 8 → 0 | 비로그인 32px 8칸, 16px 2칸 |
| 비로그인 라벨 `min-[360px]:text-[0.9rem]` (새 중단점) | home·stadium 390px 4칸 |
| 비로그인 라벨 `max-[359px]:text-[0.9rem]` (새 중단점) | home 320px 2칸, home 16px |
| 대조군: 항목 모서리 18 → 2xl | 없음 |
| 흡수: `<wbr>` 제거, 라벨 `whitespace-nowrap` | 없음 (조각 span이 이미 줄을 나눔, 화면 동일) |

`/stadium`과 `/mypage`는 `/home`과 `/mate/create`가 놓친 결함을 하나도 잡지 않았다. 독은 모든 경로에서 같은 컴포넌트다. 두 경로를 매트릭스에서 뺐다(이동 테스트는 여전히 `/mypage`에서 출발해 `/stadium`에 도착한다). 폭과 테마는 각각 그 칸만 잡은 결함이 있고 라벨 줄바꿈을 보는 단언이라 남겼다. 22 → 12개, 실행 44초 → 36초. 줄인 스펙에서 실제 결함 8종을 모두 다시 잡았고 대조군은 0건이었다.

합친 뒤(라벨 `break-keep`, 글자 상한 20px, §12-2·§12-5) 12개 스펙에 다시 넣었다. 화면을 바꾸는 실제 결함 8종을 모두 잡고 대조군은 0건이다. `<wbr>` 제거는 이제 8칸에서 잡힌다. 둘째 조각 `whitespace-nowrap` 제거와 라벨 `[overflow-wrap:anywhere]`는 20px에서 "응원석"·"BEGA"가 한 줄에 들어가 스크린숏이 기준과 픽셀 단위로 같다(흡수).

### 8-5. `cheer-bookmarks-visual-acceptance.cy.ts` (48 → 32개)

구성: 뷰포트 6개(320, 320/200%, 390, 390/200%, 1280, 1280/200%) × 테마 2개 × 상태 4개(빈 목록, 카드, 로딩, 오류).

| 넣은 결함 | 잡은 칸 |
|---|---|
| 목록 열 `min-w-[22rem]` | 320, 320/200%, 390/200% 전 상태·양쪽 테마 (24칸) |
| 빈 목록·오류 CTA `dark:w-[30rem]` (다크 전용) | 다크의 빈 목록·오류: 320, 320/200%, 390, 390/200%, 1280/200% (10칸) |
| 카드 본문 `whitespace-nowrap` | 카드 상태 6개 뷰포트 × 양쪽 테마 (12칸) |
| `xl` 가운데 열 `minmax(40rem, 1fr)` | 1280/200% 전 상태·양쪽 테마 (8칸) |
| 다시 시도 버튼 `min-h-8 py-0.5` | 오류 상태 320, 390, 1280 (16px 글자만, 6칸) |
| 대조군: 빈 목록 아이콘 64 → 56px | 없음 |
| 흡수: 카드 내용 `min-w-[18rem]`, `lg` 그리드, `min-h-8`만, 카드 px→rem 치환 | 없음 (스크린숏 동일 또는 잘림 표시만 다름) |

390과 390/200%는 320과 320/200%가 놓친 결함을 하나도 잡지 않았다. 북마크 화면에는 320~429px 사이 중단점이 없고(`CheerCard.mobile.css`의 429px, 639px뿐), 단언은 넘침·터치 크기·도달 가능성이다. 390 두 뷰포트를 뺐다. 1280과 1280/200%는 서로 다른 결함을 잡아 둘 다 남겼고, 상태 4개와 테마 2개도 각각 그 칸만 잡은 결함이 있어 남겼다. 48 → 32개, 실행 115초 → 92초. 줄인 스펙에서 실제 결함 5종을 모두 다시 잡았고(열 16칸, CTA 6칸, 본문 8칸, `xl` 8칸, 다시 시도 4칸) 대조군은 0건이었다.

합친 뒤: 다른 브랜치가 단언을 보강하고 4칸(16개)으로 더 줄였다(§12-3). 이 절의 결함 5종을 16개 스펙에 다시 넣으면 모두 잡힌다(열 12칸, 본문 4칸, CTA 4칸, `xl` 4칸, 다시 시도 1칸). 대조군은 0건이고 흡수 3종(본문 최소 폭, 데스크톱 그리드, rem 치환)은 그대로 흡수된다. 그래서 16개를 받았다.

### 8-6. `mate-visual.cy.ts` (32 → 30개)

매트릭스: 카드 루프 8개(320/390 × 테마 × 16/32px), 가로 화면 루프 4개(844x390, 932x430 × 테마), 만들기 화면 6개. 나머지 14개는 화면별 단일 캡처다.

| 넣은 결함 | 잡은 칸 |
|---|---|
| 경기장 라벨 다크 글자색 `gray-400` | 카드 루프 다크 4칸 |
| 독 라벨 `whitespace-nowrap` | 만들기 모바일 4칸 |
| 즐겨찾기 `h-11 w-11` (px→rem, b671742와 같은 종류) | 카드 루프 32px 4칸 |
| 즐겨찾기 `min-[360px]:h-8 w-8` (새 중단점) | 카드 루프 390px 4칸 |
| 가로 화면 날짜 필터 세로 여백 0.5 → 1.25rem | 가로 화면 4칸 |
| 가로 화면 날짜 필터 `@media (min-width: 900px)` 여백 (새 중단점) | 932x430 2칸 |
| 대조군: VS 글자 12 → 11 | 없음 |
| 흡수: 날짜·시간 `whitespace-nowrap` 잘림, 세로 화면 날짜 필터 여백 | 없음 (날짜가 이미 한 줄, 가로 화면 규칙이 여백을 덮어씀) |

`Mate.css`의 가로 화면 규칙은 하나(`max-width: 1023px`, `max-height: 430px`)이고 844x390이 그 구간에서 가장 좁고 낮다. 단언은 고정 독과의 간격과 날짜 필터 높이이므로 844x390이 가장 어렵다. 932x430만 잡은 결함은 새 중단점을 만든 것뿐이어서 932x430을 뺐다. 카드 루프는 "단어가 줄을 넘지 않는다"는 줄바꿈 단언이 있어 폭을 남겼다. 32 → 30개, 실행 102초 → 97초. 줄인 스펙에서 900px 중단점 결함을 뺀 실제 결함 5종을 모두 다시 잡았고 대조군은 0건이었다. 줄인 뒤 844x390 간격 단언이 8회 중 3회 무작위로 실패했다. 목록 응답 직후 머리 영역이 자리 잡기 전 위치(36px 아래)를 한 번만 읽었기 때문이다. 실패 스크린숏에서는 탭이 독 위에 있었다. 자리 잡은 뒤에도 독을 피해야 한다는 조건은 그대로 두고 재시도 단언으로 바꿨다(수정 없는 코드 두 번 30/30, 높은 날짜 필터 결함은 여전히 탐지).

### 8-7. `screen-type-regression.cy.ts` (26개 유지, 단언 보강)

매트릭스: 통계 화면 뷰포트 4개(320/32px, 390/32px, 390/16px, 1440/16px) × 상태 2개 × 테마 2개 = 16개. 나머지는 응원 메타데이터 7개와 차단 사용자 3개다.

처음 측정에서 통계 화면에 넣은 결함 4종 중 3종(안내 문구 `min-width: 360px`, 다크 제목 `min-width: 26rem`, 제목 한 줄 고정)이 한 칸도 잡히지 않았다. 스크린숏으로 보면 문구가 카드 밖으로 나가고 MyPage의 `overflow: hidden` 컨테이너가 옆으로 밀려 "나의 기록" 제목 앞부분이 잘렸다. 스펙은 문서 전체의 가로 넘침만 보는데, 넘침이 그 컨테이너 안에서 잘리므로 문서 폭은 그대로였다. 섹션과 상위 컨테이너의 가로 스크롤, 섹션 밖으로 나간 문구를 함께 보도록 단언을 보강했다(수정 없는 코드 26/26).

| 넣은 결함 | 잡은 칸 (보강 후) |
|---|---|
| 안내 문구 `min-width: 360px` | 320/32, 390/32, 390/16의 두 상태·양쪽 테마 (12칸) |
| 빈 상태 제목 `.dark`에서 `min-width: 26rem` (다크 전용) | 같은 뷰포트의 다크 6칸 |
| 제목 `white-space: nowrap` + `1rem` | 32px 글자 8칸 |
| 데스크톱 전용 `@media (min-width: 1024px)` 문구 `min-width: 60rem` | 1440 4칸 |
| 차단 목록 스크롤 영역을 `md:`로만 지정 | 차단 목록 두 폭 |
| 대조군: 빈 상태 아이콘 22 → 20px | 없음 |
| 흡수: 레이아웃 하단 안전 여백 제거 | 없음 (MyPage가 자체 하단 여백을 가짐, 스크린숏 동일) |

뷰포트 4개는 모두 남겼다. 1440은 데스크톱 전용 결함을 혼자 잡았고, `MyPageSeason.css`에 `max-width: 360px` 규칙이 있어 320과 390은 다른 레이아웃 구간이며, 390/16은 글이 짧아 스크롤 여유가 적은 상태에서 안내 문구가 하단 독 위로 올라오는지를 본다. 26개 유지.

### 8-8. `prediction-coach-visual.cy.ts` (30개 유지, 단언 보강)

매트릭스: 라이브 캡처(1280, 390 × 테마 2 × 상태 4 + 대화상자) 20개, 320/200% 글자 재배치(테마 2 × 상태 4 + 대화상자) 10개.

| 넣은 결함 | 잡은 칸 |
|---|---|
| 카드 본문 `dark:min-w-[34rem]` (다크 전용) | 390 다크 카드 4칸, 320/200% 다크 카드 4칸 |
| 카드 본문 `[html:not(.dark)_&]:min-w-[34rem]` (라이트 전용) | 390 라이트 카드 4칸, 320/200% 라이트 카드 4칸 |
| 카드 본문 좌우 여백 `px-10` | 320/200% grounded 2칸 |
| 카드 제목 `whitespace-nowrap` | 320/200% grounded·partial 4칸 |
| 로딩 버튼 문구 `whitespace-nowrap` | 320/200% 로딩 2칸 |
| 대화상자 C1 비교 3열 고정 | 390 대화상자 2칸, 320/200% 대화상자 2칸 |
| 데스크톱 전용 카드 본문 `lg:min-w-[80rem]` | 1280 카드 8칸, 대화상자 1칸 |
| 머리 줄 `flex-nowrap` | 보강 전 0칸, 보강 후 320/200% 카드 8칸 (아래) |
| 대조군: 아이콘 모서리 `rounded-10` → `rounded-lg` | 없음 |
| 흡수: `lg:min-w-[64rem]` | 없음 (데스크톱 카드 폭이 1132px) |

머리 줄 `flex-nowrap`은 320/200%에서 "AI 코치 경기 예측"을 한 줄에 한 글자씩 13줄로 세웠는데 통과했다. 기존 판정은 넘침만 보는데, 글자가 좁은 열에 쌓이면 넘치지 않는다. §10-2의 109px 회귀(라벨이 한 글자씩 세로로 쌓임)도 같은 모양이다. 4글자 이상인 글이 3줄 이상에 걸쳐 모든 줄이 글자 2.5개 폭보다 좁으면 실패하도록 보강했다. 보강한 판정은 수정 없는 코드에서 320/200% 대화상자 두 칸을 실패시켰다. 오탐이 아니라 기존 결함이었다. C1 비교 행의 라벨 열이 4.5rem(144px)으로 커져 값 열이 0px(`grid-template-columns: 111px 0px`)이 되었고, "HH 7승 3패 · SS 6승 4패"가 232px 높이로 한 글자씩 쌓여 있었다. 같은 대화상자의 "상세 리포트" 접기 제목도 5줄로 쌓였고, 대화상자 제목은 "경기 예/측"처럼 낱말 가운데서 끊겼다. 세 곳을 고쳤다(값이 8em보다 좁아지면 라벨 아래로, 제목 최소 폭과 안내 문구 줄바꿈, `break-keep`). 기본 글자와 데스크톱 배치는 같고 예측 단위 테스트 88/88이 통과했다. 고친 코드에서 30/30, 머리 줄 결함은 320/200% 카드 8칸에서 잡혔다.

측정 중 데스크톱 대화상자 칸이 부트스트랩 요청 대기에서 무작위로 시간 초과됐다(5회 중 3회). 스펙이 시계를 멈춘 뒤 100ms만 진행시키는데, 요청을 예약한 앱 타이머가 그보다 늦으면 요청이 나가지 않는다. 요청이 나갈 때까지 250ms씩 진행시키도록 고쳤다(최대 5초, 넘으면 실패).

라이브 390 캡처는 단언으로는 320/200% 재배치 칸이 놓친 결함을 하나도 잡지 않았다. 재배치 칸은 같은 넘침 판정을 더 좁은 폭과 큰 글자에서 하고 글자 맞춤 판정까지 한다. 그래도 라이브 캡처는 기준 아트보드와 나란히 보는 감사 리포트(`predictionCoachVisualAudit:writeReport`)의 입력이라 빼면 리포트에서 20장이 빠진다. 탐지 가치가 아닌 리뷰 산출물 때문에 남겼다. 테마·상태는 각각 그 칸만 잡은 결함이 있다. 30개 유지.

### 8-9. `auth-secondary-pages-visual-acceptance.cy.ts`(20개)와 `logout-revocation.cy.ts`(13개)

인증 보조 화면: 화면 3개 × 모바일·데스크톱 × 테마 2 = 12개, 320/390 문구 재확인 4개, 32px 글자 재확인 4개.

| 넣은 결함 | 잡은 칸 |
|---|---|
| 다크에서 상태 패널 숨김 | 다크 10칸 |
| 모바일에서 계정 복구 일정 패널 숨김 | 계정 복구 모바일 2칸 |
| 설명 문구 `word-break: normal`, 균형 줄바꿈 제거 | 문구 재확인 320 2칸, 32px 재확인 390 2칸 |
| 데스크톱에서 실행 버튼 숨김 | 비밀번호 재설정·계정 복구 데스크톱 4칸 |
| 대조군: 줄 간격 1.65 → 1.6 | 없음 |
| 흡수: 균형 줄바꿈만 제거, 모바일 설명 폭 15.5em, `max-sm:hidden` | 없음 (`keep-all`이라 두 글자 꼬리가 생기지 않음, `.auth-status-panel{display:flex}`가 우선) |

모든 칸 묶음이 그 칸만 잡은 결함이 있거나 줄바꿈 위치 단언이다. 20개 유지.

로그아웃: 진입점 3곳(데스크톱 컨트롤, 모바일 메뉴 패널, 로그인 내비게이션)에서 "로그아웃 완료 전에 이동"하게 바꾸자 각 진입점의 테스트만 실패했다(9, 2, 2칸). 대조군(버튼 여백)은 0건이다. 칸마다 다른 진입점을 보므로 13개 유지.

### 8-10. 결과 요약

| 스펙 | 이전 | 이후 | 실제 결함(흡수 제외) | 줄인 뒤 재탐지 | 대조군 오탐 |
|---|---|---|---|---|---|
| mobile-dock-word-wrap | 22 | 12 | 8 (새 중단점 2) | 8/8 | 0 |
| cheer-bookmarks-visual-acceptance | 48 | 16 (§12-3) | 5 | 5/5 | 0 |
| mate-visual | 32 | 30 | 6 (새 중단점 2) | 5/6 (900px 중단점 결함 제외) | 0 |
| screen-type-regression | 26 | 26 | 5 (보강 전 1) | 유지 | 0 |
| prediction-coach-visual | 30 | 30 | 8 (보강 전 7) | 유지 | 0 |
| auth-secondary-pages-visual-acceptance | 20 | 20 | 4 | 유지 | 0 |
| logout-revocation | 13 | 13 | 3 | 유지 | 0 |
| design-responsive-regression (§8-11) | 38 | 22 | 7 (보강 전 6) | 7/7 | 0 |
| account-recovery-read-design (§13-3) | 12 | 4 | 4 | 4/4 | 0 |
| admin-ai-health-summary-regression (§13-3) | 12 | 4 | 4 | 4/4 | 0 |
| admin-ai-artifacts-design (§13-3) | 12 | 4 | 4 | 4/4 | 0 |
| admin-ai-presets-design (§13-3) | 12 | 4 | 4 | 4/4 | 0 |
| admin-ai-eval-cases-design (§13-3) | 12 | 4 | 4 | 4/4 | 0 |
| admin-ai-read-states-design (§13-3) | 12 | 4 | 4 | 4/4 | 0 |
| admin-report-focus-design (§14-3) | 24 | 4 | 4 | 4/4 | 0 |
| admin-report-reverse-focus-design (§14-3) | 24 | 4 | 4 | 4/4 | 0 |
| admin-report-nested-confirm-design (§14-3) | 24 | 4 | 4 | 4/4 | 0 |
| admin-seat-view-focus-design (§14-3) | 24 | 4 | 4 | 4/4 | 0 |
| admin-community-delete-dialog-design (§14-3) | 24 | 8 | 5 | 5/5 | 0 |
| admin-user-delete-dialog-design (§14-3) | 24 | 4 | 4 | 4/4 | 0 |
| admin-stats-unknown-design (§14-3) | 12 | 4 | 3 | 3/3 | 0 |
| admin-shell-copy-design (§14-3) | 12 | 4 | 3 | 3/3 | 0 |
| admin-game-status-read-design (§15-2) | 12 | 4 | 5 | 5/5 | 0 |
| admin-place-delete-dialog-design (§15-2) | 12 | 4 | 5 | 5/5 | 0 |
| qa-legal-pages-large-text-visual (§15-2) | 24 | 8 | 6 | 6/6 | 0 |
| mate-manage-delete-entry (§15-2) | 8 | 5 | 5 | 5/5 | 0 |
| dm-inbox-visual-acceptance (§15-2) | 16 | 6 | 6 | 6/6 | 0 |
| stadium-state-responsive-visual (§15-2) | 12 | 4 | 5 | 5/5 | 0 |
| mate-selling-capability-design (§15-2) | 12 | 4 | 3 | 3/3 | 0 |
| not-found-short-copy (§16-2) | 16 | 3 | 7 | 7/7 | 0 |
| not-found-short-copy-390 (§16-2) | 4 | 2 | 6 | 6/6 | 0 |
| not-found-short-enter (§16-2) | 12 | 3 | 8 | 8/8 | 0 |
| not-found-short-focused (§16-2) | 12 | 3 | 8 | 8/8 | 0 |
| not-found-short-keyboard (§16-2) | 12 | 3 | 7 | 7/7 | 0 |
| not-found-short-pointer (§16-2) | 12 | 3 | 7 | 7/7 | 0 |
| not-found-short-privacy-enter (§16-2) | 12 | 3 | 9 | 9/9 | 0 |
| not-found-static-synthetic (§16-2) | 12 | 2 | 7 | 7/7 | 0 |
| oauth-email-confirm-copy-regression (§16-2) | 12 | 3 | 8 | 8/8 | 0 |
| oauth-email-confirm-enter-chrome-diagnostic (§16-2) | 12 | 2 | 8 | 8/8 | 0 |
| oauth-email-confirm-enter-design (§16-2) | 12 | 2 | 8 | 8/8 | 0 |
| oauth-email-confirm-keyboard-design (§16-2) | 12 | 2 | 8 | 8/8 | 0 |
| oauth-email-confirm-retry-design (§16-2) | 12 | 2 | 7 | 7/7 | 0 |
| admin-client-errors-states-design (§17-2) | 12 | 3 | 8 | 8/8 | 0 |
| admin-community-states-design (§17-2) | 24 | 4 | 7 | 7/7 | 0 |
| admin-dark-only-theme (§17-2) | 4 | 2 | 3 | 3/3 | 0 |
| admin-menu-keyboard-design (§17-2) | 24 | 3 | 7 | 7/7 | 0 |
| admin-offseason-read-states-design (§17-2) | 12 | 4 | 7 | 7/7 | 0 |
| admin-role-dialog-design (§17-2) | 12 | 3 | 7 | 7/7 | 0 |
| admin-users-states-design (§17-2) | 24 | 3 | 7 | 7/7 | 0 |
| auth-page-visual-acceptance (§18-2) | 24 | 9 | 7 | 7/7 | 0 |
| auth-recovery-large-text-visual (§18-2) | 24 | 6 | 8 | 8/8 | 0 |
| auth-route-acceptance (§18-2) | 10 | 6 | 5 | 5/5 | 0 |
| badge (§18-2) | 4 | 4 | 6 | 6/6 | 0 |
| chaos-auth-session (§18-2) | 4 | 4 | 4 | 4/4 | 0 |
| chaos-backend-errors (§18-2) | 8 | 8 | 4 | 4/4 | 0 |
| cheer-api-outage-fallback (§18-2) | 2 | 2 | 3 | 3/3 | 0 |
| cheer-board (§18-2) | 11 | 11 | 8 | 8/8 | 0 |
| cheer-detail-visual-acceptance (§19-2) | 4 | 2 | 5 | 5/5 | 0 |
| cheer-edit-image-safety (§19-2) | 12 | 3 | 7 | 7/7 | 0 |
| cheer-edit-states-design (§19-2) | 12 | 3 | 9 | 9/9 | 0 |
| cheer-edit-visual-acceptance (§19-2) | 6 | 2 | 3 | 3/3 | 0 |
| cheer-guest-states-design (§19-2) | 12 | 3 | 7 | 7/7 | 0 |
| cheer-mobile-nav (§19-2) | 6 | 6 | 6 | 6/6 | 0 |
| cheer-pagination-end-state (§19-2) | 4 | 4 | 4 | 4/4 | 0 |
| cheer-visual-audit (§19-2) | 8 | 6 | 6 | 6/6 | 0 |
| diary-editor-responsive-visual (§20-2) | 12 | 3 | 9 | 9/9 | 0 |
| diary-emoji-keyboard-design (§20-2) | 4 | 2 | 5 | 5/5 | 0 |
| dm-conversation-large-text-visual (§20-2) | 12 | 4 | 7 | 7/7 | 0 |
| dm-conversation-visual-acceptance (§20-2) | 3 | 3 | 8 | 8/8 | 0 |
| dm-inbox (§20-2) | 6 | 6 | 7 | 7/7 | 0 |
| first-slice-ui (§20-2) | 4 | 4 | 5 | 5/5 | 0 |
| home-compact-cheer-responsive (§20-2) | 8 | 2 | 7 | 7/7 | 0 |
| home-error-ux (§20-2) | 24 | 24 | 7 | 7/7 | 0 |
| home-featured-mates (§21-2) | 1 | 1 | 4 | 4/4 | 0 |
| home-game-card-metadata-design (§21-2) | 12 | 3 | 9 | 9/9 | 0 |
| home-information-priority (§21-2) | 3 | 3 | 5 | 5/5 | 0 |
| home-onboarding-compact (§21-2) | 2 | 2 | 6 | 6/6 | 0 |
| home-secondary-deferred (§21-2) | 1 | 1 | 4 | 4/4 | 0 |
| home-to-prediction (§21-2) | 5 | 5 | 6 | 6/6 | 0 |
| landing-keyboard-calibration (§21-2) | 1 | 1 | 3 | 3/3 | 0 |
| mate-applications-pagination (§21-2) | 1 | 1 | 6 | 6/6 | 0 |
| mate-chat-upload (§22-2) | 1 | 1 | 5 | 5/5 | 0 |
| mate-checkin-qr-host-visual (§22-2) | 12 | 3 | 10 | 10/10 | 0 |
| mate-checkin-responsive-visual (§22-2) | 12 | 3 | 10 | 10/10 | 0 |
| mate-create-states-design (§22-2) | 12 | 3 | 11 | 11/11 | 0 |
| mate-detail-lazy-load (§22-2) | 1 | 1 | 3 | 3/3 | 0 |
| mate-flow-policy (§22-2) | 5 | 5 | 4 | 4/4 | 0 |
| mate-guest-design (§22-2) | 12 | 3 | 10 | 10/10 | 0 |
| mate-mobile-smoke (§22-2) | 5 | 5 | 6 | 6/6 | 0 |
| mate-party-card-responsive-design (§23-2) | 8 | 2 | 9 | 9/9 | 0 |
| mate-qr-refresh (§23-2) | 2 | 2 | 4 | 4/4 | 0 |
| mate-seat-gallery-api-error (§23-2) | 12 | 3 | 10 | 10/10 | 0 |
| mate-seat-gallery-focus-local (§23-2) | 12 | 3 | 11 | 11/11 | 0 |
| mobile-layout-touch-regression (§23-2) | 5 | 5 | 7 | 7/7 | 0 |
| mypage-chatbot-tabs-responsive-visual (§23-2) | 12 | 3 | 11 | 11/11 | 0 |
| mypage-mate-history-states-design (§23-2) | 12 | 3 | 11 | 11/11 | 0 |
| mypage-more-connections (§23-2) | 4 | 4 | 8 | 8/8 | 0 |
| mypage-own-cheer-states-design (§24-2) | 12 | 3 | 10 | 10/10 | 0 |
| mypage-password-entry (§24-2) | 2 | 2 | 4 | 4/4 | 0 |
| mypage-stats-short-viewport (§24-2) | 4 | 2 | 5 | 5/5 | 0 |
| mypage-tab-health (§24-2) | 8 | 8 | 7 | 7/7 | 0 |
| not-found-responsive-visual (§24-2) | 12 | 3 | 8 | 8/8 | 0 |
| notification-responsive-visual (§24-2) | 57 | 15 | 12 | 12/12 | 0 |
| oauth-email-challenge-confirm (§24-2) | 4 | 4 | 5 | 5/5 | 0 |
| password-reset-request-state-visual (§24-2) | 12 | 3 | 11 | 11/11 | 0 |
| prediction-coach-briefing (§25-2) | 22 | 22 | 5 | 5/5 | 0 |
| prediction-date-boundary (§25-2) | 2 | 2 | 4 | 4/4 | 0 |
| prediction-detail-stability (§25-2) | 1 | 1 | 4 | 4/4 | 0 |
| prediction-index-guest-design (§25-2) | 12 | 4 | 12 | 12/12 | 0 |
| prediction-live-inning-score (§25-2) | 6 | 6 | 7 | 7/7 | 0 |
| prediction-match-states-design (§25-2) | 12 | 4 | 12 | 12/12 | 0 |
| prediction-status-recovery (§25-2) | 1 | 1 | 3 | 3/3 | 0 |
| qa-prediction-deeplink-responsive (§25-2) | 8 | 4 | 3 | 3/3 | 0 |
| public-bottom-nav-diagnostic (§26-2) | 8 | 2 | 5 | 5/5 | 0 |
| public-profile-keyboard-visual (§26-2) | 12 | 3 | 7 | 7/7 | 0 |
| public-profile-refetch-design (§26-2) | 12 | 4 | 11 | 11/11 | 0 |
| public-profile-responsive-visual (§26-2) | 84 | 22 | 12 | 12/12 | 0 |
| qa-leaderboard-empty-responsive (§26-2) | 4 | 2 | 6 | 6/6 | 0 |
| qa-legal-pages-responsive (§26-2) | 8 | 4 | 7 | 7/7 | 0 |
| qa-ranking-share-responsive (§26-2) | 8 | 4 | 8 | 8/8 | 0 |
| root-auth-bootstrap-design (§26-2) | 24 | 8 | 10 | 10/10 | 0 |
| offseason-list-findings-capture (§27-2) | 4 | 2 | 5 | 5/5 | 0 |
| p0-ui-qa (§27-2) | 9 | 6 | 5 | 5/5 | 0 |
| page-route-coverage (§27-2) | 9 | 9 | 1 | 1/1 | 0 |
| prediction-schedule-logo-other-responsive (§27-2) | 12 | 4 | 9 | 9/9 | 0 |
| prediction-schedule-logo-responsive (§27-2) | 12 | 1 | 9 | 5/9 (나머지 4종은 other 스펙이 잡음) | 0 |
| signup-helper-measurement (§27-2) | 1 | 1 | 1 | 1/1 | 0 |
| signup-state-responsive-visual (§27-2) | 12 | 4 | 12 | 12/12 | 0 |
| team-logo-fallback-visual (§27-2) | 24 | 3 | 9 | 9/9 | 0 |
| url-capture (§27-2) | 2 | 2 | 2 | 2/2 | 0 |
| stadium-gallery-image-responsive (§28-2) | 12 | 3 | 12 | 12/12 | 0 |
| stadium-seatmap (§28-2) | 5 | 4 | 17 | 17/17 | 0 |
| stadium-seatmap-jamsil (§28-2) | 6 | 6 | 2 | 2/2 | 0 |
| stadium-seatmap-shared (§28-2) | 32 | 26 | 5 | 5/5 | 0 |
| auth-route-visual-capture (§29-2) | 8 | 2 | 3 | 3/3 | 0 |
| block (§29-2) | 5 | 5 | 4 | 4/4 | 0 |
| chaos-timeout-and-network (§29-2) | 7 | 7 | 3 | 3/3 | 0 |
| dm (§29-2) | 6 | 6 | 3 | 3/3 | 0 |
| follow (§29-2) | 4 | 4 | 3 | 3/3 | 0 |
| home-scheduled-tab (§29-2) | 5 | 5 | 3 | 3/3 | 0 |
| login-state-responsive-visual (§29-2) | 12 | 2 | 3 | 3/3 | 0 |
| mate-manage-responsive-visual (§29-2) | 24 | 2 | 3 | 3/3 | 0 |
| mypage (§29-2) | 32 | 32 | 3 | 3/3 | 0 |
| mypage-account-read-design (§29-2) | 16 | 2 | 3 | 3/3 | 0 |
| mypage-keyboard-focus-visibility (§29-2) | 8 | 2 | 3 | 3/3 | 0 |
| oauth-callback-states-design (§29-2) | 12 | 2 | 3 | 3/3 | 0 |
| oauth-mypage-loaded-visual (§29-2) | 4 | 2 | 4 | 4/4 | 0 |
| offseason (§29-2) | 13 | 13 | 3 | 3/3 | 0 |
| prediction-lazy-load (§29-2) | 17 | 18 | 3 | 3/3 | 0 |
| prediction-mobile-smoke (§29-2) | 11 | 11 | 3 | 3/3 | 0 |
| prediction-preview-card (§29-2) | 14 | 9 | 3 | 3/3 | 0 |
| prediction-ranking-reorder-ux (§29-2) | 2 | 2 | 3 | 3/3 | 0 |
| prediction-ranking-session-isolation (§29-2) | 1 | 1 | 3 | 3/3 | 0 |
| prediction-retry-stability (§29-2) | 1 | 1 | 3 | 3/3 | 0 |
| qa-cheer-write-responsive (§29-2) | 6 | 3 | 3 | 3/3 | 0 |
| qa-offseason-responsive (§29-2) | 12 | 4 | 3 | 3/3 | 0 |
| root-auth-aware-design (§29-2) | 12 | 2 | 3 | 3/3 | 0 |
| signup-password-reachability-design (§29-2) | 8 | 2 | 3 | 3/3 | 0 |
| stadium-gallery-query-responsive (§29-2) | 12 | 2 | 3 | 3/3 | 0 |
| stadium-seatmap-suwon (§29-2) | 8 | 8 | 3 | 3/3 | 0 |
| theme-migration (§29-2) | 6 | 6 | 3 | 3/3 | 0 |
| bookmarks-image-focus-design (§30-2) | 12 | 2 | 4 | 4/4 | 0 |
| chatbot-saved-lists-design (§30-2) | 12 | 2 | 5 | 5/5 | 0 |
| cheer-card-mobile-boundaries (§30-2) | 48 | 8 | 4 | 4/4 | 0 |
| cheer-defect-fix-regression (§30-2) | 20 | 20 | 4 | 4/4 | 0 |
| cheer-detail-states-design (§30-2) | 12 | 2 | 5 | 5/5 | 0 |
| cheer-linked-posts (§30-2) | 8 | 8 | 4 | 4/4 | 0 |
| cheer-write-states-design (§30-2) | 12 | 2 | 4 | 4/4 | 0 |
| dm-conversation-request-states-design (§30-2) | 12 | 2 | 5 | 5/5 | 0 |
| inbox-lifecycle-design (§30-2) | 12 | 2 | 5 | 5/5 | 0 |
| mate-apply-access-design (§31-2) | 36 | 6 | 6 | 6/6 | 0 |
| mate-apply-responsive-visual (§31-2) | 72 | 13 | 8 | 8/8 | 0 |
| mate-chat-responsive-visual (§31-2) | 24 | 4 | 7 | 7/7 | 0 |
| mate-compact-logo-responsive (§31-2) | 8 | 3 | 6 | 6/6 | 0 |
| mate-list-state-visual (§31-2) | 36 | 6 | 6 | 6/6 | 0 |
| mate-seat-gallery-responsive (§31-2) | 12 | 2 | 4 | 4/4 | 0 |
| admin (§32-2) | 19 | 19 | 8 | 8/8 | 0 |
| admin-reports-states-design (§32-2) | 12 | 2 | 8 | 8/8 | 0 |
| admin-seat-views-states-design (§32-2) | 12 | 2 | 8 | 8/8 | 0 |
| admin-stadiums-states-design (§32-2) | 12 | 2 | 8 | 8/8 | 0 |
| diary (§33-2) | 11 | 11 | 5 | 5/5 | 0 |
| profile (§33-2) | 11 | 11 | 5 | 5/5 | 0 |
| mypage-badges-design (§33-2) | 12 | 2 | 7 | 7/7 | 0 |
| mypage-blocked-users-design (§33-2) | 12 | 2 | 7 | 7/7 | 0 |
| mypage-password-design (§33-2) | 24 | 4 | 7 | 7/7 | 0 |
| profile-role-dialog-design (§33-2) | 48 | 8 | 8 | 8/8 | 0 |
| profile-legacy-alias-design (§33-2) | 12 | 2 | 6 | 6/6 | 0 |
| profile-legacy-alias-recheck-local (§33-2) | 12 | 2 | 6 | 6/6 | 0 |
| prediction (§34-2) | 51 | 51 | 3 | 3/3 | 0 |
| prediction-range-recovery (§34-2) | 6 | 6 | 2 | 2/2 | 0 |
| prediction-ranking-deferred (§34-2) | 1 | 1 | 2 | 2/2 | 0 |
| leaderboard-guest-large-text-visual (§34-2) | 12 | 2 | 8 | 8/8 | 0 |
| ranking-share-large-text-visual (§34-2) | 12 | 2 | 8 | 8/8 | 0 |
| landing-visual (§35-2) | 36 | 30 | 4 | 4/4 | 0 |
| landing-preview-responsive-visual (§35-2) | 12 | 2 | 7 | 7/7 | 0 |
| legal-heading-semantic-design (§35-2) | 24 | 4 | 7 | 7/7 | 0 |
| notice-native-keyboard-design (§35-2) | 12 | 2 | 7 | 7/7 | 0 |
| signup-helper-copy-regression (§35-2) | 12 | 2 | 7 | 7/7 | 0 |
| public-navbar-lazy-load (§35-2) | 2 | 2 | 4 | 4/4 | 0 |
| stadium-seatmap-incheon (§35-2) | 11 | 11 | 3 | 3/3 | 0 |
| stadium-seatmap-mobile-menu-layer (§35-2) | 1 | 1 | 3 | 3/3 | 0 |
| theme-page-visual (§35-2) | 100 | 20 | 5 | 5/5 | 0 |

줄일 수 있었던 칸은 같은 컴포넌트를 다른 경로에서 반복하거나(독), 같은 레이아웃 구간의 더 넓은 폭에서 넘침을 반복하는 칸(북마크 390, Mate 932x430)뿐이었다. 테마는 §13-3의 6개를 뺀 모든 스펙에서 한쪽 테마만 잡는 결함이 있었다. 이번 측정에서 더 큰 성과는 칸 축소가 아니라 단언 누락 3건(MyPage 통계 문구 잘림, 코치 카드 글자 세로 쌓임, 홈 날짜 버튼이 독에 붙음)을 찾은 것이다. 셋 다 사람이 화면을 보면 바로 보이는 결함인데 스펙은 통과했다.

### 8-11. `design-responsive-regression.cy.ts` (38 → 22개)

§10-1 결정(날짜 컨트롤을 리그 탭 위로) 뒤에 측정했다. 구성: 320/200% 날짜 도달 2개(테마), 홈 제목 6개·구장 제목 6개(폭 3 × 글자 2), 모바일 독 아래 상호작용 요소 8개(경로 2 × 폭 2 × 글자 2), 푸터 마지막 줄 16개(여기에 테마 2).

| 넣은 결함 | 잡은 칸 (38개 기준) |
|---|---|
| 리그 탭을 다시 날짜 위로(`order-first`) | 날짜 도달 2칸 |
| 날짜 카드 세로 여백 `py-8` | 처음 0칸 → 보강 뒤 날짜 도달 2칸 |
| 홈 제목 `text-[2.25rem]` | 날짜 도달 2칸, 제목 320/200% |
| 날짜 이동 뒤 제목 스크롤 보정 끔 | 제목 320·390 (100·200%), 1280/200% |
| 구장 설명 `whitespace-nowrap` | 구장 320·390 (100·200%), 1280/200% |
| 푸터 아래 여백 `pb-8` | 푸터 16칸 전부 |
| 푸터 아래 여백 `dark:pb-8` (다크 전용) | 푸터 다크 8칸 |
| 대조군: 날짜 카드 모서리 2xl → xl | 없음 |
| 흡수: 홈 제목 고정 `1.875rem`(320/200%에서 오른쪽 끝 292px로 들어감), `main`의 독 여백 제거(페이지 끝에서는 푸터가 `main` 뒤에 있어 화면 동일) | 없음 |

**단언 누락.** 날짜 카드 여백을 늘리자 "날짜 변경"이 독 위쪽 끝에 붙고 카드 아래 테두리가 독에 가려졌는데(버튼 아래 682px, 독 684px) 통과했다. 스펙은 버튼 중심점이 가려지는지만 봤다. `theme-page-visual`과 같은 기준(버튼 전체가 독에서 8px 위)을 더했다. 수정한 코드에서는 버튼 아래가 634px로 기준보다 42px 여유가 있다.

**축소.** 390px 칸은 측정한 결함 중 320px가 놓친 것을 하나도 잡지 않았다. 남은 단언은 모두 넘침·도달 가능성이고 320과 390은 같은 모바일 레이아웃 구간이라 390을 뺐다(제목 2, 구장 2, 독 4, 푸터 8). 1280은 데스크톱 구간이라 남겼다. 독 아래 상호작용 칸은 결함을 하나도 잡지 않았지만 320 칸을 남겼다. 푸터가 늦게 뜨거나 없는 경로에서는 이 단언만 `main` 끝을 본다. 38 → 22개, 실행 약 135초 → 약 80초. 줄인 스펙에서 실제 결함 7종을 모두 다시 잡았고 대조군은 0건이었다.

## 9. 신뢰 지표 요약 (통과 수 대신)

| 지표 | 이전 | 지금 | 근거 |
|---|---|---|---|
| 알려진 누락 결함 누락률 (E-1~E-4) | 4/4 누락 (main CI의 Cypress·단위 테스트가 네 결함이 있는 상태에서 통과) | 0/4 누락 | 수정을 되돌리면 design-integrity 게이트가 네 건 모두 실패, 수정 후 통과 (§4) |
| 규칙별 결함 주입 탐지율 | 측정 안 함 | 20/20, 오탐 0/5 | `design-integrity:mutation` (CI에서 매 실행) |
| 픽셀 비교 탐지 | 없음 | E-1·E-3 되돌림 시 5개 화면 실패, 원복 시 0픽셀 | §6 |
| navbar 경계 매트릭스 | 14개 테스트 | 6개, 실제 결함 3종 탐지 유지 | §8 |
| CI에서 실행되는 navbar 스펙 | 0회 (CI에서 미실행) | 매 실행, 18/18 통과 | `navbar-e2e` 잡 |
| CI 밖에서 깨져 있던 스펙 8개 | 0회 실행, 1개만 통과 | `screen-regression-e2e` 잡에서 매 실행, 8개 모두 통과 | §10-4 |
| 8개 스펙의 테스트 수 | 229개 | 169개, 실제 결함 탐지 유지 | §8-3~8-11, §12-3 |
| 결함 주입으로 찾은 단언 누락 | - | 3건 보강(MyPage 통계 문구 잘림, 글자 세로 쌓임, 날짜 버튼이 독에 붙음) | §8-7, §8-8, §8-11 |
| 단언 보강으로 드러난 기존 디자인 결함 | - | 3건 수정(코치 대화상자 C1 행·상세 리포트 제목·대화상자 제목) | §8-8 |

누락률을 계속 재는 방법: 사람이 찾은 디자인 결함마다 (1) 그 결함을 되살리는 변형을 `MUTATIONS`에 추가하고, (2) 게이트가 실패하는지 확인한 뒤, (3) 실패하지 않으면 규칙을 고친다. 누락률 = 사람이 먼저 찾은 결함 중 게이트가 놓친 수 / 사람이 찾은 결함 수다. 사용자가 직접 본 결함 사례는 이 작업 중에 받지 못해 아직 이 표에 포함되지 않았다.

## 10. CI 밖 스펙의 실제 상태 (2026-12-15 측정)

템플릿 매트릭스가 가장 큰 스펙 8개를 수정 없는 코드에서 `cypress/included:15.18.0`(Electron)으로 실행했다. 통과는 1개뿐이었다. CI가 돌리지 않는 스펙은 "통과 수"에 포함될 근거가 없다.

| 스펙 | 결과 | 첫 실패 | 분류 |
|---|---|---|---|
| auth-secondary-pages-visual-acceptance | 20/20 통과 | - | - |
| design-responsive-regression | 36/38 | 날짜 변경 버튼이 첫 화면 밖(아래 §10-1) | 실제 결함, 날짜를 탭 위로 옮겨 수정 |
| prediction-coach-visual | 21/31 → 30/31 | `coach-briefing-card` 가로 넘침(scrollWidth 114~128 / 107), §10-2 | 이 작업의 정책 치환이 만든 회귀, 되돌림 |
| mate-visual | 27/32 → 32/32 | 32px 글자에서 즐겨찾기 버튼 88px, 경기장 라벨 폭 부족, §10-3 | b671742의 px→rem 치환 회귀, 되돌림 |
| mobile-dock-word-wrap | 2/22 | 독 좌우 여백 8px 기대, 15px 차이(297 vs 312) | 테스트: 스크롤바 폭(15px)을 포함한 창 폭으로 계산, §10-4 |
| screen-type-regression | 10/26 | dev 서버의 동적 import 실패 | 실행 환경 |
| cheer-bookmarks-visual-acceptance | 0/48 (before 훅) | dev 서버의 동적 import 실패 | 실행 환경 |
| logout-revocation | 0/13 (before 훅) | 격리된 별도 프런트 서버 전제 | 실행 환경 |

`qa-notice-responsive`도 같은 이유(제목 단계 변경 미반영)로 52개 중 24개가 실패하고 있었고, 고쳐서 CI에 넣었다(§8-2). 위 표의 "실제 결함 후보" 세 건은 사용자가 말한 "몇 번만 눌러도 보이는 디자인 문제"와 같은 종류다. 매트릭스 축소는 각 스펙이 먼저 수정 없는 코드에서 통과해야 측정할 수 있으므로 복구 → CI 편입 → 결함 주입 측정 순서로 진행했다. 복구 결과는 §10-4, 측정 결과는 §8-3~8-10에 있다. 아래 표의 "실행 환경"으로 분류한 두 건(screen-type, bookmarks)은 실제로는 테스트의 가로채기 패턴이 원인이었다.

### 10-1. 홈 날짜 버튼이 320px/200% 첫 화면에서 밀려남

- 원인 1(테스트): 홈은 리그 탭과 스토브리그 버튼을 `?date=`가 아니라 실제 오늘 날짜로 정한다. 스펙이 시계를 고정하지 않아 결과가 달력에 따라 바뀌었다. 시나리오 날짜(2026-10-07)로 `Date`만 고정했다.
- 원인 2(디자인 회귀): bf94d55가 탭 그리드를 고정 열(4개 → 2×2, 3개 → 3열)에서 `repeat(auto-fit, minmax(min(100%, 8rem), 1fr))`로 바꿨다. 320px/200% 글자에서 `8rem`(256px)이 컨테이너(약 240px)보다 넓어 탭이 한 줄에 하나씩(각 88px) 쌓인다. 시계를 고정해도 날짜 버튼 위쪽이 953px(뷰포트 844px)이다. 이 스펙은 같은 커밋에서 추가됐지만 CI에서 돌지 않아 충돌이 드러나지 않았다.
- 결정이 필요한 이유: 이전 2×2 배치에서는 "포스트시즌"(32px 글자로 약 160px)이 약 116px 열에 들어가지 않는다. 탭을 한 줄 가로 스크롤로 바꿔도 날짜 버튼 중심이 고정 독(684px부터) 영역에 걸린다. 320px/200%에서 "탭 글자 온전함"과 "첫 화면 날짜 버튼" 중 무엇을 우선할지 정해야 한다. 요구를 완화(예: 스크롤 후 도달 가능)할지, 배치를 바꿀지는 승인이 필요해 손대지 않았다.
- 결정(2026-12-15): 날짜 컨트롤을 리그 탭 위로 옮겼다. 탭은 제어하는 경기 패널 바로 위에 있다. 탭 글자는 그대로 온전하고, 320/200%에서 탭은 첫 화면 아래로 내려간다. 날짜 카드의 세로 여백을 가로 여백처럼 `min(1rem,16px)`로 묶어 390/200%에서도 "날짜 변경"이 독에서 8px 위에 있다(아래 660px, 독 684px).
- 결과: `design-responsive-regression` 38/38, `theme-page-visual` 96/100 → 100/100(수정 전에는 390·320/200% 홈에서 날짜 버튼이 1040·1013px). 이전 순서(탭 → 날짜)를 단언하던 `home-secondary-responsive`는 새 순서와 날짜 컨트롤의 첫 화면·독 위 도달을 단언하도록 바꿨다(14/14). `home-guest-states-design`은 dev 서버에서는 앱이 뜨지 않아 수정 전후 모두 12/12 실패한다(§12-1). 프로덕션 빌드(`vite preview`)에서는 원래 단언(320·390px/200%에서 탭 한 열) 그대로 12/12 통과한다.

### 10-2. 승부예측 코치 카드가 320px/200%에서 109px로 좁아짐 (이 작업이 만든 회귀, 수정)

실패 화면에서 카드 폭이 109px이고 날짜("2026.06.01")가 넘치며 라벨이 한 글자씩 세로로 쌓였다. 원인은 이 작업의 정책 커밋 7149975다. `AdvancedMatchCard`와 `AdvancedMatchCardContentRuntime`의 `px-[16px]`를 "같은 값"이라며 `px-4`로 바꿨는데, `px-4`는 1rem이라 32px 루트 글자에서 32px가 되어 중첩된 래퍼마다 패딩이 두 배가 됐다. 처음에는 `px-[min(1rem,16px)]`로 막았지만 원인이 내 치환이라는 것을 확인한 뒤 px 간격 치환 전체를 되돌렸다.

- `prediction-coach-visual`: 회귀 상태 21/31 → 복구 후 30/31(두 번 연속). 남은 1건은 저장소 밖 참조 파일(`/output/reference/ai-coach-prediction-card-v2-fused.html`)이 없어 생기는 실행 환경 문제다.
- 기본 글자 크기에서는 화면이 같다(픽셀 스냅샷 10개 모두 0픽셀 차이). 예측·홈 단위 테스트 86/86, UI 정책 게이트 통과.
- 교훈: "같은 값" 판단은 루트 글자 크기를 바꿔서도 확인해야 한다. §10 표에서 이 스펙을 "실제 결함 후보"로 분류했던 것은 사실 이 작업이 만든 회귀였다.

### 10-3. Mate 카드가 200% 글자에서 무너짐 (b671742 회귀, 되돌림)

b671742(#154, "Mate 영역 스타일 드리프트 39건 정확 치환")가 §10-2와 같은 실수를 했다. `h-[44px] w-[44px]` → `h-11 w-11`, `p-[14px]` → `p-3.5`, `gap-[8px]` → `gap-2` 등은 16px 루트 글자에서만 같은 값이고 200%에서는 두 배가 된다. 320px/200%에서 즐겨찾기 버튼이 88px이 되고 카드 안쪽 여백이 늘어 경기장 라벨이 읽기 어려운 폭(147px, 기준 191px)으로 줄었다. 즐겨찾기만 되돌리거나 카드 파일만 되돌려서는 부족해(175px) 커밋 전체를 되돌렸다.

- `mate-visual` 27/32 → 32/32. Mate 단위 테스트·반응형 글자 계약 153/153, 픽셀 스냅샷 10개 0픽셀 차이.
- 복구한 px 값 39건은 "의도된 고정 px" 사유로 UI 정책 기준선에 올렸다(정책 게이트 통과).
- 같은 종류의 회귀를 막으려면 정책 게이트의 "같은 값 치환" 안내에 루트 글자 크기 조건을 넣어야 한다. 루트 글자 200%에서 px와 rem 토큰은 같은 값이 아니다.
- 후속(2026-12-22): 크기·간격·타이포·반경 드리프트로 실패하면 정책 게이트가 루트 글자 조건을 한 줄로 안내한다(`scripts/ui-style-drift.mjs` `FIXED_SIZE_HINT`). 같은 조건을 [design-tokens.md](design-tokens.md) §6 "고정 px와 rem 토큰"과 codemod 주석·출력에 적었다.

### 10-4. 나머지 스펙 복구와 CI 편입 (2026-12-15)

수정 없는 코드에서 통과하게 만든 결과다. 실패 원인이 실제 디자인 결함이면 앱을 고쳤고, 테스트가 틀렸을 때만 테스트를 고쳤다. 단언을 빼거나 느슨하게 한 곳은 없다.

| 스펙 | 이전 | 지금 | 원인 | 조치 |
|---|---|---|---|---|
| mobile-dock-word-wrap | 2/22 | 12/12 (§8-4) | 테스트: 독 여백을 `window.innerWidth`(스크롤바 15px 포함) 기준으로 계산. /mypage에서 저장된 테마가 다시 적용되어 다크 칸이 라이트로 측정됨 | 레이아웃 뷰포트(`clientWidth`) 기준으로 바꾸고, 테마를 미리 심은 뒤 적용 여부를 단언 |
| screen-type-regression | 10/26 | 26/26 | 테스트: `'**/api/diary*'` 가로채기가 소스 모듈 `/src/api/diary.ts`까지 JSON으로 바꿔 지연 import가 실패 | 경로를 `/api/diary/entries`로 한정. 같은 원인의 `mypage-stats-short-viewport`도 수정(4/4) |
| cheer-bookmarks-visual-acceptance | 0/48 | 16/16 (§8-5, §12-3) | 테스트: `'**/api/**'`가 `/src/api/*.ts`를 503으로 바꿈 | `{ pathname: /^\/api(?:\/|$)/ }`로 한정 |
| prediction-coach-visual | 30/31 | 30/30 | 테스트: 저장소 밖 참조 HTML이 필요한 캡처가 섞여 있음 | 참조 캡처를 `prediction-coach-reference-capture.cy.ts`(수동 도구)로 분리 |
| design-responsive-regression | 36/38 | 22/22 (§8-11) | 날짜 버튼 미도달(§10-1). 홈 제목 "KBO LEAGUE"가 320/200%에서 화면 밖으로 측정됨(오른쪽 끝 324px, 레이아웃 폭 305px) | 날짜를 탭 위로 옮김(§10-1). 제목을 `min(1.875rem, 12vw)`로 묶고 제목·부제 오른쪽 끝 단언 추가. Pretendard를 마운트한 뒤 측정하면 고정 `1.875rem`도 292px로 들어가므로(§8-11) 324px는 대체 글꼴 측정값으로 보인다. 묶음은 더 큰 글자에서도 넘치지 않게 하는 보호로 남겼다 |
| logout-revocation | 0/13 | 13/13 | 실행 환경: 출처가 `127.0.0.1:5177`인 별도 서버를 전제 | 스펙은 그대로 두고 CI에서 5177 서버(죽은 프록시)로 실행 |
| auth-secondary-pages-visual-acceptance | 20/20 | 20/20 | - | - |

**`/src/api` 가로채기 함정.** Vite 개발 서버는 `src/api/diary.ts`를 `/src/api/diary.ts` URL로 내려준다. Cypress의 `**/api/**`·`**/api/diary*` glob은 이 소스 모듈도 잡아서, 지연 로딩 화면이 "Failed to fetch dynamically imported module"로 깨졌다. 처음에는 의존성 재최적화로 보였지만 원인은 가로채기였다. 같은 glob을 쓰는 스펙이 약 100개다. 다른 브랜치에서 `cypress/support/e2e.ts`의 공용 미들웨어로 한꺼번에 막았고(§10-6), 합친 뒤에도 스펙별 수정은 그대로 둔다.

**한글 글꼴.** `cypress/included`에는 한글 글꼴이 없어 한글이 빈 네모로 그려지고, 글자 폭을 재는 단언이 엉뚱한 폭을 잰다. 앱이 CDN에서 받는 Pretendard와 같은 버전(1.3.9)을 마운트하면 Chromium이 이름으로 찾는다. 글꼴을 넣자 두 가지가 새로 보였다.

- `navbar-responsive`: 1440px/200%, 관리자 이름이 긴 경우 데스크톱 메뉴(오른쪽 끝 712px)와 오른쪽 컨트롤(시작 707px)이 겹친다(17/18). 실제 글꼴에서만 생긴다. 별도 작업으로 분리했고, 그래서 기존 `navbar-e2e` 잡에는 아직 글꼴을 넣지 않았다.
- 독 라벨이 320/200%에서 낱말 중간에서 끊긴다("응원/석", "BEG/A"). 스펙은 한 낱말 라벨의 두 줄을 허용한다. 허용할지는 디자인 결정이다.

**로컬 측정의 함정.** 같은 저장소에서 Vite 서버 둘(5176, 5177)을 동시에 띄우면 `node_modules/.vite/deps`를 공유한다. 한쪽이 의존성을 다시 묶으면 다른 쪽은 옛 `react.js`와 새 청크를 섞어 내보내고, 응원 화면의 가상 목록이 "Cannot read properties of null (reading 'useReducer')"로 깨진다. 결함 주입 중 응원 테스트가 무작위로 실패한 원인이 이것이었다. 서버를 하나만 띄우자 사라졌다. CI 잡은 두 서버를 차례로 띄우므로 해당하지 않는다.

**CI 편입.** `frontend-ui-qa.yml`에 `screen-regression-e2e` 잡을 추가했다. `scripts/ci-cypress-included.sh`가 호스트에서 Vite를 띄우고 `cypress/included`를 `--network host`로 실행하며 Pretendard를 마운트한다. `test:e2e:rescue`는 `127.0.0.1`을 `host.docker.internal`로 바꾸는데 여러 스펙이 `127.0.0.1` 출처를 단언하므로 쓰지 않았다. 7개 스펙을 5176에서, `logout-revocation`을 5177(프록시 대상 `127.0.0.1:9`)에서 실행한다. `design-responsive-regression`은 §10-1 결정 뒤에 넣었다. `offseason-home-state-visual`은 §12-6, `offseason-list-state-visual`은 §12-12 수정 뒤에 넣었다(9개 스펙). 잡과 같은 명령(글꼴 새로 받기 포함)을 로컬에서 실행하면 5176에서 156/156, 5177에서 13/13이 통과하고 모두 약 12분 걸린다(잡 제한 40분, 두 브랜치를 합친 코드 기준).

### 10-5. "dev 서버 동적 import 실패"의 실제 원인

10번 표의 `screen-type`, `cheer-bookmarks` 등에서 본 `Failed to fetch dynamically imported module`은 환경 탓으로만 적었는데, 원인은 dev 서버 두 개(5176 Cypress용, 5180 감사·스냅샷용)를 동시에 띄운 것이었다. 둘이 같은 `node_modules/.vite` 의존성 캐시를 덮어써서 한쪽이 준 `?v=` 해시가 504(Outdated Optimize Dep)가 된다. 서버를 하나만 띄우면 `cheer-mobile-nav`가 0/5 → 5/5로 통과한다. 로컬에서 두 스위트를 같이 돌릴 때는 서버를 번갈아 띄운다.

`cheer-visual-audit`는 이와 별개로, CI용 `VITE_GA4_MEASUREMENT_ID`를 주면 googletagmanager 요청이 생겨 "외부 요청 0건" 단언에서 실패한다. 스펙과 CI 환경값이 서로 맞지 않는 문제이고 이번 변경과는 관계없다.

### 10-6. "dev 서버 동적 import 실패"의 진짜 원인: 스텁이 소스 모듈을 가로챔

10-5의 dev 서버 두 개 문제는 일부였다. 서버를 하나로 해도 두 스펙은 매번 같은 모듈에서 실패했다. 원인은 이 앱의 API 클라이언트가 `src/api/`에 있다는 점이다. dev 서버는 소스를 경로 그대로(`/src/api/cheerApi.ts`) 내주는데, 스펙의 `cy.intercept('**/api/**', 503)`과 `'**/api/diary*'`가 이 경로에도 걸려 모듈 대신 가짜 응답이 돌아갔다. 그러면 이 모듈을 import하는 지연 로딩 청크가 실패하고, 테스트는 아무것도 검사하기 전에 죽는다. 프로덕션 빌드는 해시된 `/assets/` 파일을 내주므로 빌드에 대해 돌리면 드러나지 않는다.

같은 와일드카드를 쓰는 스펙이 99개다. 스펙마다 고치는 대신 `cypress/support/e2e.ts`에서 가장 먼저 등록되는 미들웨어가 dev 서버 모듈 요청(`/src/`, `/node_modules/`, `/@vite/` 등)을 그대로 통과시키게 했다. 스펙은 고치지 않은 채로 `screen-type-regression` 26/26, `cheer-bookmarks-visual-acceptance` 48/48이 됐다.

## 11. 응원석 버튼·디자인 정비 (사용자 지적, 2026-12-15)

사용자가 응원석 버튼과 디자인도 손봐야 한다고 지적했다. 화면을 찍어 보고, 먼저 기존 게이트가 왜 못 잡았는지 확인한 뒤 기준을 추가하고 고쳤다.

### 11-1. 새 기준 두 개

| 규칙 | 무엇을 재나 | 왜 필요했나 |
|---|---|---|
| `text-contrast` | 보이는 글자와 실제 뒤 배경(조상 배경 합성)의 대비. 4.5:1, 큰 글자 3:1. 비활성 컨트롤과 이미지·그라데이션 위 글자는 제외 | 기존 규칙에 대비 측정이 없어서 '응원' 배지가 1.57:1이어도 통과했다 |
| `row-alignment` | 내비·탭·툴바 한 줄 안 항목들의 라벨 아랫선이 줄 중앙값에서 3px 이내 | 하단 독의 '글쓰기' 라벨이 다른 탭보다 9.8px 아래에 있어도 통과했다 |

두 규칙 모두 변이 시험에 결함 주입 2~3개와 무해한 변경 1개씩을 넣었다. 탐지 25/25, 오탐 0/7.

`text-contrast`는 첫 측정에서 앱 전체 180건이 나왔다. 한 번에 다 고칠 수 없어 예외 계약에 `rollout`을 두었다. `/cheer` 아래에서만 실패로 치고, 다른 경로는 "known debt"로 개수만 보고한다(현재 140건, 같은 문구가 테마·폭별로 따로 셈). 화면을 고칠 때마다 접두어를 늘리고, 줄이지는 않는다.

### 11-2. 응원석에서 고친 것 (모두 새 기준으로 먼저 빨간불 확인)

| 결함 | 측정값(전) | 수정 |
|---|---|---|
| '응원' 배지가 라이트에서 거의 안 보임 | 1.57:1 | `#8fb4de` 고정값 → `cheerPostTypeBadges.ts` 공용 sky 쌍. 피드·상세·인용 카드가 서로 다르게 그리던 것도 하나로 통일 |
| 피드 탭 비활성 라벨 | 4.26:1 | slate-500 → slate-600 |
| 피드 탭이 검색창 폭의 절반만 차지, 선택 상태를 보조기기에 안 알림 | — | 탭 묶음을 전체 폭으로(`min-w-full`, 항목 `flex-1`), `aria-pressed` 추가 |
| HOT 배지 | 4.41:1 | red-600 → red-700 (다크 red-300) |
| 상세의 팀 색 글자(한화 '한화 이글스', 해시태그, 통계 제목) | 라이트 4.14:1, 다크 3.61:1 | 원색 대신 테마별 4.5:1 보정색 |
| 상세 통계·댓글 비어 있음 문구 | 4.26:1 | slate-500 → slate-600 |
| 모바일 하단 독 '글쓰기' 라벨이 다른 탭보다 아래 | +9.8px | 원형 버튼을 아이콘 높이 차이만큼 띄움(`-mt-[24px]`, px 고정: rem이면 200%에서 두 배가 된다) |

`row-alignment`는 응원석 밖에서도 하나를 잡았다. 관리자 탭이 1280px에서 같은 폭 열이라 '클라이언트 에러'가 '클라이언/트 에러', '스토브리그'가 '스토브리/그'로 끊겼다. sm 이상에서는 탭이 라벨 길이에 맞춰 늘어나도록 바꿨다.

### 11-3. 결정이 필요한 것

다크 테마 기본 초록(rgb(64,150,127)) 위 흰 글자가 3.57:1이다. 응원석 수정 버튼을 포함해 앱의 주요 버튼 45곳이 같다. 브랜드 토큰을 바꾸는 일이라 임의로 고치지 않고, 결정 대기 사유를 단 예외 하나(응원석 수정 버튼)로 남기고, 나머지 44곳은 known debt로 계속 센다. 토큰을 어둡게 할지, 그 위 글자를 어둡게 할지 정하면 예외를 지운다.

`cheer-mobile-light` 픽셀 기준선은 위 수정으로 바뀌었다. 새 PNG는 후보이며 리뷰에서 승인받아야 한다.

### 11-4. 응원석 밖 대비 결함 정리 (1차)

브랜드 색과 관계없는 것부터 고쳤다. known debt 150 → 86.

| 화면 | 결함 | 수정 |
|---|---|---|
| 마이페이지 (29건) | 라이트 `--mp-fg-muted` slate-400, 흰 카드 위 2.6:1 | slate-500(#64748b) |
| 스토브리그 목록 (16+5건) | 진한 초록 위 emerald-100/60, 흰 배경 위 zinc-400 | /85, 라이트 zinc-500 |
| DM 목록, 티켓 업로드 (7건) | 다크에서 gray-500이 검정 위 4.2:1 | 다크 gray-400 |
| OAuth 오류, 메이트 보증금 안내, 관리자 바닥글 | 4.3:1 안팎 | 한 단계 진하게(다크는 밝게) |

`/admin`, `/mate/create`가 0건이 되어 `text-contrast` 실패 적용 범위에 넣었다. 접두어 하나에 아직 남은 하위 경로가 있는 `/mypage`(`/mypage/@handle`의 팀 칩), `/messages`(브랜드 초록 말풍선)는 아직 넣지 않았다.

남은 86건의 성격:
- 다크 기본 초록 위 흰 글자(약 40건): 11-3의 결정 대기.
- 팀 색 위 흰 글자(한화 주황 칩 3.0:1 등), 네이버 로그인 버튼: 구단·제3자 브랜드 색이라 같은 결정이 필요하다.
- 404의 큰 배경 숫자: 장식이므로 대비 대상이 아니다. `aria-hidden`을 다는 쪽이 맞다.
- 메이트 상태 탭 '전체'(흰 글자 on 흰색으로 잡힘): 형제 요소로 깔린 선택 표시 배경을 프로브가 보지 못하는 한계다. 실제로는 읽힌다.

응원석 수정 버튼 예외는 로딩 시점에 따라 버튼이 비활성(측정 제외)이라 잡히지 않는 실행이 있었다. `allowUnobserved`에 이유를 적어 오래된 예외로 실패하지 않게 했고, 계약 테스트가 이유를 요구한다.

`mypage-desktop-light` 픽셀 기준선도 후보로 갱신했다(승인 필요).

### 11-5. 다크 기본 초록을 어둡게 (사용자 결정, 2026-12-15)

11-3에서 미룬 결정을 사용자가 "초록을 어둡게"로 정했다.

- 다크 `--primitive-color-green-700`: 164 40% 42% → 36%. 흰 글자 3.57:1 → 4.64:1. 같은 초록을 글자색으로 쓰는 곳(검정 위 링크)도 4.52:1로 기준을 넘는다. 어두운 패널과의 구분은 3.83:1로 UI 요소 기준(3:1)을 지킨다.
- hover/active는 더 밝게가 아니라 더 어둡게(32%, 28%) 바꿨다. 밝아지면 흰 글자가 다시 4.5:1 아래로 떨어진다.
- `.auth-link:hover`는 hover 배경색을 글자색으로 쓰고 있었다. 그 색은 이제 글자로 쓰기엔 너무 어두워서, 링크색은 그대로 두고 밑줄로 hover를 표시한다.
- 초록 위 반투명 글자(DM 내 말풍선의 이름·시간 /80, 스토브리그 홈 부제 emerald-100/80)는 불투명 흰색으로 바꿨다.
- 이 색에 대한 예외는 지웠다.

결과: known debt 86 → 39. 남은 것이 없는 경로를 모두 `text-contrast` 실패 범위에 넣었다(`/cheer` 하나 → 20개 경로 묶음). 남은 39건은 팀 색 칩(한화 주황 위 흰 글자), 네이버 버튼, 장식용 404 숫자, 프로브가 형제 배경을 못 보는 메이트 탭 등이다(11-4).

`home-mobile-dark`, `prediction-error-desktop-dark`, `dm-thread-mobile-light` 픽셀 기준선을 후보로 갱신했다(승인 필요).

### 11-6. 남은 대비 결함 0건, 규칙 전 경로 적용

- 초록을 어둡게 한 뒤 생긴 회귀 3건(다크에서 초록을 글자로 쓰던 '직거래 베타', '채팅으로 이동', 주말 날짜): 다크에서는 `primary-light`.
- `getContrastText`가 "휘도 > 0.6이면 어두운 글자"로 판정해 한화 주황(#f37321) 위에 흰 글자(3.0:1)를 골랐다. 두 후보의 실제 대비를 비교하도록 고쳤다(어두운 글자 6.6:1). 팀 액센트 글자도 테마별 4.5:1 보정.
- 구장 카테고리: 선택된 '구장 먹거리'(#ff9500 on #fff5e6, 2.0:1)와 '배달픽업존'(2.7:1)에 글자 전용 색(`textColor`)을 둠.
- 장식용 404 숫자, 별점 ★, 소개글 따옴표는 `aria-hidden`. 메이트 카드 VS slate-500, 남은 자리(다크) red-400, 스토브리그 배지·상태 글자.
- 프로브가 절대 위치 형제로 깔린 선택 표시 배경(메이트 상태 탭)을 보지 못해 흰 글자 on 흰색으로 잘못 잡던 한계를 고쳤다. 같은 배경을 흰색으로 바꾸는 변이를 추가해 탐지를 확인(26/26, 오탐 0/7).
- 네이버 로그인 버튼은 제3자 브랜드 지침이라 brand-palette와 같은 이유로 예외.

전체 감사: 예상 밖 0, known debt 0. `rollout`을 비워 `text-contrast`가 모든 경로에서 실패로 작동한다. `mate-desktop-light`, `stadium-desktop-light` 픽셀 기준선 후보 갱신(승인 필요).

## 12. 날짜 버튼, 독 라벨, 북마크 매트릭스 (2026-12-15)

### 12-1. 홈 날짜 버튼 (사용자 결정: 날짜 버튼 우선)

> 두 브랜치를 합치면서 배치는 §10-1(날짜를 탭 위로)을 따랐다. 아래의 가로 스크롤 탭과 `home-guest-states-design`의 "탭 한 줄" 단언은 가져오지 않았다. 좁은 화면 간격의 px 상한은 가져왔다(§12-5).

- 탭 목록을 한 열 그리드에서 한 줄 가로 스크롤로 바꿨다(`flex`, 탭은 `flex-[1_0_0%] whitespace-nowrap`). 라벨은 한 줄로 온전하고, 다 들어가지 않으면 탭 목록 안에서만 가로로 스크롤된다.
- 좁은 화면의 간격(페이지 여백, 히어로 간격, 탭-날짜 간격, 날짜 카드 위아래 여백)과 "KBO LEAGUE" 글자 크기를 px 상한으로 바꿨다. 100% 글자에서는 원래 토큰과 같은 값이라 홈 픽셀 기준선 두 장이 0픽셀 차이로 그대로 통과한다. 200% 글자에서만 두 배로 커지지 않는다.
- 결과(320px/200%): 날짜 변경 버튼 아래쪽 670px, 독 위쪽 684px. 한국어 글꼴이 없는 Cypress 브라우저(대체 글꼴이 더 넓음)에서 처음에는 버튼 중심이 독에 가렸다. 제목을 32px 상한으로 한 줄에 두고 탭 스크롤바를 얇게 해 여유를 확보했다.
- `home-guest-states-design`의 "탭이 한 열이어야 한다" 단언을 새 의도(한 줄, 탭 목록이 화면 안, 라벨 한 줄, 44px 이상)로 바꿨다.
- 이 스펙은 `/home`, `/api`, `/auth`, 정적 확장자 외 요청을 503으로 막으므로 dev 서버(`/src/*.tsx`)에서는 앱이 뜨지 않는다. 수정 전 코드에서도 dev 서버로는 0/12였다. 프로덕션 빌드(`vite preview`)에서 12/12.

### 12-2. 모바일 독 라벨이 단어 중간에서 끊김

> 합친 뒤 글자 상한을 18px에서 20px로 올렸다(§12-5).

- 200% 글자에서 "응원/석", "BEG/A"로 끊겼다. 스펙은 32px에서 모든 라벨에 "두 줄까지"를 허용해 이를 통과시켰다.
- 단언 강화: 의도한 단어 경계(구장/가이드, 전력/분석실, 같이/가요)가 없는 라벨은 한 줄이어야 한다. 수정 전 코드에서 6건 실패(BEGA).
- 수정: 라벨에서 `overflow-wrap:anywhere`를 빼고 `break-keep`, 글자 크기는 `min(0.65625rem,18px)`. 22/22.

### 12-3. 북마크 스펙 매트릭스 축소 (48 → 16)

6개 뷰포트 × 2개 테마 × 4개 상태 = 48개 테스트에 결함 6개를 넣었다.

| 넣은 결함 | 원래 48개 중 잡은 칸 | 강화·축소 후 16개 중 잡은 칸 |
|---|---|---|
| 카드 `min-width:340px` | 0 | 320, 320-큰 글자(라이트·다크) |
| 카드 `min-width:22rem` | 0 | 320, 320-큰 글자(라이트·다크) |
| 빈 상태 버튼 오른쪽으로 16rem | 320, 320/390-큰 글자 | 320, 320-큰 글자 |
| 다시 시도 버튼 화면 밖 | 모든 칸 | 모든 칸 |
| 데스크톱 72rem 최소 폭 | 데스크톱-큰 글자 | 데스크톱-큰 글자(다크) |
| 다크에서 제목 숨김 | 0 | 320-큰 글자 다크, 데스크톱-큰 글자 다크 |

- 48개가 모두 통과하는 상태에서도 결함 3개(카드 두 개, 숨긴 제목)를 한 칸도 잡지 못했다. 페이지가 가로 넘침을 잘라내 문서 폭은 그대로라 카드가 잘려도 몰랐고, 제목은 `contain.text`로만 확인해 숨겨져도 통과했다.
- 카드가 화면 안에 있는지, 제목이 보이는지 단언을 추가하고 4칸(320 라이트, 320-큰 글자 라이트·다크, 데스크톱-큰 글자 다크)만 남겼다. 6개 결함을 모두 잡는다. 테스트 수는 1/3이 됐다.

### 12-4. 그 밖

- 메이트 모바일 날짜 필터의 주말 요일(다크, 3.19:1): 데스크톱 필터와 같이 `dark:text-primary-light`. 오늘 날짜 범위에 토요일이 들어오면서 드러났다. 날짜에 따라 감사 결과가 달라지는 경로다.

- 메이트 상세 참여 인원의 빈 자리 "+"(gray-400 on gray-100, 2.31:1): CI 감사에서만 렌더돼 드러났다. gray-600으로 올림.

### 12-5. 두 브랜치 합치기 (2026-12-15)

`claude/bold-dijkstra-8utclr`(CI 밖 스펙 복구, `screen-regression-e2e` 잡)와 `claude/gracious-hopper-hfm0r0`(대비 규칙, 독 라벨, 북마크 축소, 스텁 미들웨어)를 합쳤다. 충돌은 홈 배치, 독 스펙, 이 문서 세 곳이었다. 홈은 사용자 결정대로 날짜를 탭 위에 두었다. 합친 코드로 잡의 스펙과 홈 스펙을 다시 돌리자, 각 브랜치에서는 보이지 않던 실패 세 가지가 드러났다.

| 실패 | 원인 | 조치 |
|---|---|---|
| `mate-visual` 2칸: 320/200%에서 독 라벨 18px, 기준 20px 이상 | 다른 브랜치의 라벨 상한 18px. 그 브랜치에서는 `mate-visual`을 돌리지 않았다 | 상한을 20px로. 20px에서도 "응원석"·"BEGA"가 한 줄이라 단어 경계 단언과 함께 통과(독 12/12, Mate 30/30). 단위 계약 테스트도 20px로 바꿈 |
| `home-to-prediction` 1칸: 다음 날짜 버튼이 비활성 | 앱은 오늘을 KST로, 스펙은 UTC 날짜로 계산한다. 매일 UTC 15~24시에 날짜가 어긋난다. 합친 것과는 관계없고 측정 시각(UTC 18시) 때문에 드러났다 | 스펙의 기준 날짜를 KST로 계산 |
| `prediction-coach-visual` 첫 테스트: 부트스트랩 요청 대기 초과 | 멈춘 시계 5초 동안 실제 대기는 1초뿐이었다. 공용 미들웨어가 붙은 첫 지연 청크 로딩이 그보다 길었다 | 시도마다 실제 200ms를 더함(멈춘 시계 예산 5초는 그대로). 두 번 연속 30/30 |

합친 뒤 결함 주입 재측정: 독 실제 결함 8/8, 북마크 5/5, 대조군 0(§8-4, §8-5).

**`main` 합치기.** 그 사이 `main`에 들어온 #163·#166(스타일 드리프트를 토큰·스케일 값으로 치환)이 §10-2·§10-3과 같은 px→rem 치환을 다시 했다. 합친 코드로 잡을 돌리자 20칸이 실패했다: 코치 카드 109px(10칸), 독 좌우 여백 16px(8칸), Mate 독 라벨 잘림(2칸). 해당 간격(코치 카드·대화상자 `px-[16px]`·`gap-x-[14px]`, 독 `left/right: 8`·`columnGap: 2`·`paddingInline: 4`, 홈 경기 상세 라벨 `px-[8px]`)만 px로 되돌렸다. 독 라벨 글자는 `main`이 같은 값의 `text-10.5`로 바꿨지만 20px 상한이 대신한다. 이 잡이 CI에 있었다면 두 PR은 병합 전에 실패했을 것이다. 드리프트 정책의 "같은 값 치환" 안내에 루트 글자 크기 조건이 필요하다는 §10-3의 제안이 아직 반영되지 않았다.

### 12-6. 비시즌 홈 320px·200% (2026-12-17)

`offseason-home-state-visual`은 CI 밖에 있었고 `main`에서 12칸 중 2칸(320px·32px, 라이트·다크)이 실패했다. 실제 결함이었다.

- 히어로 소개 문구 하단이 684.75px, 독 상단이 684px로 문구가 독 아래로 들어갔다(여섯 상태 모두). 페이지 `px-4 py-4 space-y-4`와 히어로 `px-4 py-4`가 200%에서 32px가 되어 문구 열이 약 175px로 좁아졌다.
- 이적 소식 카드의 `p-4`, `gap-4`, 로고 원 `h-12 w-12`(안의 로고 이미지는 36px 고정)도 두 배가 되어 제목 열이 49px가 됐고 `합성선수가 (한화)`가 잘렸다.

모바일 값만 px로 고정했다(`sm:`/`md:` 값은 그대로). 수정 뒤 소개 문구 하단은 564px(독과 120px 간격), 제목 열은 177px이고 12/12가 통과한다. 고정 px 7종은 이유와 함께 `ui-style-drift-baseline-v1.json`에 올렸다. 스펙은 `screen-regression-e2e` 잡(5176)에 넣었다.

### 12-7. `design-responsive-regression.cy.ts` 매트릭스 (38 → 30)

결함 7개를 넣고 38개 테스트 전체를 돌렸다.

| 넣은 결함 | 잡은 칸 |
|---|---|
| 푸터 하단 안전 여백 제거 | 푸터 테스트 16칸 전부(홈·구장, 320·390, 100·200%, 라이트·다크) |
| 다크에서만 푸터 여백 제거 | 다크 8칸만 |
| 390px에서만 푸터 여백 제거 | 390 8칸만 |
| 푸터 `margin-bottom:-4.5rem` | 없음(12rem 여유가 흡수, 화면에서도 독에 닿지 않음) |
| `main` 하단 여백 제거 | 없음(푸터가 아래를 채워 독 아래로 가는 요소가 생기지 않음) |
| 제목 스크롤 여백 제거 | 없음(제목 위치는 이 값에 기대지 않음) |
| 푸터 자간(대조군) | 없음 |

- 테마와 폭은 각각 그 칸만 잡는 결함이 있어 남겼다. 글자 크기는 두 크기를 가르는 결함이 없었지만, 없앨 근거도 없어 남겼다.
- 홈과 구장은 같은 푸터 컴포넌트를 쓰고, 세 결함 모두 두 경로에서 같은 칸이 실패했다. 구장 푸터 테스트 8개를 뺐다(38 → 30). 줄인 뒤에도 세 결함을 모두 잡는다.
- 아무것도 못 잡은 세 결함은 화면에서도 문제가 생기지 않아 놓침이 아니다. 이 스펙이 놓친 실제 결함은 이번 측정에서 나오지 않았다.

### 12-8. `tab-clipped` 감사 규칙 및 알림 패널 px 여백 복원

- 감사 프로브의 `control-escape`는 가로 스크롤 안의 요소를 일부러 건너뛴다(칩 레일은 스크롤이 정상). 탭 목록은 다르므로 새 규칙 `tab-clipped`를 넣었다. 루트 글자 16px 이하에서 `[role=tablist]` 안의 탭이 목록 밖으로 잘리면 실패다. 변이(탭을 한 줄로 강제) 1개와 대조군(탭 여백 축소) 1개를 추가했다.
- `home-secondary-responsive`는 탭 표시가 실제 오늘 날짜에 따라 바뀌었으므로 날짜를 고정(한국시리즈 시작 이후)하고 탭 4개와 잘림 단언을 넣었다.
- `NotificationPanel.tsx`의 rem 여백(`px-3`·`px-2`·`py-2`·`py-3`·`pr-13`)을 `px-[12px]`·`px-[8px]`·`py-[8px]`·`py-[12px]`·`pr-[52px]`로 되돌려 200% 글자 제목 잘림을 막고 `ui-style-drift-baseline-v1.json`에 이유를 남겼다.

### 12-9. 응원 카드 반응 버튼이 200% 글자에서 카드 밖으로 밀림

- CI 밖 스펙 `cheer-card-mobile-boundaries`는 병합 전후 모두 48/48 실패였다. 그중 32건은 스펙 문제였다. 글꼴 로더가 인라인 스크립트에서 `/pretendard-loader.js` 파일로 바뀌었는데 스펙은 옛 인라인 스크립트만 지웠다. 이제 로더 태그도 HTML에서 지우고, 요청 목록 단언에 이름을 붙여 어떤 목록이 걸렸는지 보이게 했다.
- 나머지 14건은 실제 결함이다. 실제 한국어 글꼴로 Playwright에서 측정하면, 429px 이하 화면의 2열 그리드가 200% 글자에서 열 폭 63px(320px 화면)과 98px(390px 화면)인데 버튼은 135px이다. 그래서 오른쪽 열의 리포스트·북마크가 카드 오른쪽 끝을 넘고(303px vs 256px, 338px vs 326px) 왼쪽 버튼과 겹친다.
- 수정: `repeat(auto-fit, minmax(min(100%, max(6rem, 50% - 1rem)), 1fr))`. 열이 버튼 하나(약 6rem)를 담을 수 있을 때만 2열이고, 아니면 1열이다. 보통 글자에서는 열 폭 111px·146px과 버튼 위치가 이전과 같다. 200%에서는 1열로 모든 버튼이 카드 안에 있다.
- 결과: 48 실패 → 46/48 통과(GA4 측정 ID 없이 띄운 dev 서버 기준. 이 스펙은 외부 호스트 요청을 실패로 본다).
- 남은 2건(프로필 1280px/32px 라이트·다크)은 진단을 넣어 보니 리포스트 표시("…님이 리포스트함")의 긴 작성자 이름 span이 원인이었다(189→1341px). 640px 미만에만 `overflow-wrap: anywhere`가 있고 데스크톱에는 줄바꿈 규칙이 없었다. 실제 Chromium에서도 이름이 더 길면(8회 반복) 문서 폭이 2154px까지 늘어난다. 라벨에 `min-w-0`, 이름에 `min-w-0 break-words`를 모든 폭에 적용해 1280px을 유지하고, 스펙은 48/48 통과한다.

### 12-10. 클릭 탐색으로 찾은 결함과 클릭 여정 기준

사용자 결함 사례를 기다리는 동안, "몇 번만 눌러도 보이는 문제"를 기계적으로 찾으려고 탐색 스크립트를 돌렸다. 모든 화면에서 위험하지 않은 컨트롤(삭제·저장·로그인 등 제외)을 최대 14개씩 누르고, 누를 때마다 감사 프로브를 돌려 로드 직후에 없던 결과만 모았다. 구성은 390px/16px 라이트·다크와 320px/32px(200% 글자) 라이트다. 첫 실행에서 193건이 나왔고, 예외 계약에 없는 것이 191건이었다.

찾아서 고친 배치 결함(320px/200% 글자, 마이페이지 탭은 390px 보통 글자):

| 화면·클릭 | 결함 | 수정 |
| --- | --- | --- |
| 응원석 피드 → 리포스트 메뉴 | 메뉴가 화면 오른쪽 밖으로 24px 나감, 문서 가로 스크롤 25px | 메뉴에 `viewportBounded` |
| 응원석 피드 → 라이브 탭 | 로딩 스켈레톤 고정 폭(8rem)으로 가로 스크롤 41px | `max-w-full` |
| 응원 작성 → 이미지 첨부 안내 | 말풍선이 버튼 왼쪽에 붙어 화면 밖으로 87px | 툴바 기준 배치, `max-w-full` 줄바꿈 |
| 응원 상세 → 응원 현황 | 옆 카드가 rem 여백 세 겹(32px×3)에 밀려 본문 126px, 반응 버튼 4~16px 밖 | 그리드 `minmax(0,1fr)`, 여백 px 고정, 줄 감김 |
| 마이페이지 → 설정 | 입력란·저장 버튼이 잘림(섹션 226px, 자식 392px) | 카드 화면을 그리드 `minmax(0,1fr)`로 |
| 마이페이지 설정 탭(390px 보통 글자) | 탭 목록 344px가 카드(328px)보다 16px 넓어 "차단 관리"가 화면 끝까지 밀림 | 휴대폰에서 탭이 한 줄을 나눠 쓰고 낱말 단위 줄바꿈, 아이콘 간격 4px |
| 메이트 → 호스트에게 문의 | 뒤로 버튼이 `-ml-2`(200%에서 -16px)로 화면 밖 4px | `-ml-[8px]` |

찾아서 고친 대비 결함(클릭 뒤에 나타나는 상태): 응원 카드 리포스트·좋아요·북마크 활성 숫자(2.5:1), 팀 색 해시태그, 구장 좌석도 필터 흐린 글자와 팀 색 부제, 직관 일기 승/무/패와 감정 선택, 시즌 배지 설명, 챗봇 베타 칩·시간·안내 칩, 댓글 모달 안내 글, 프로필 모달 팔로워 수, 다크 모드 보조 버튼, 관리자 화면의 브랜드 밖 초록 버튼(관리자 관례인 amber로).

수정하지 않고 분류한 것:
- 열린 리포스트 메뉴가 북마크 버튼을 가림: 의도된 겹침(메뉴).
- 메이트 "복사에 실패했습니다" 알림이 머리 버튼을 가림: 헤드리스 브라우저에서 클립보드가 실패해서 생기는 잠깐 알림.
- 다크 일기 "승" 버튼 배경 `--mp-win-bg`: 상태 색이라 브랜드 팔레트 규칙의 오탐.
- 행 정렬 54건: 거의 다 320px/200% 모바일 독이다. "구장/가이드"처럼 두 줄로 감긴 라벨과 한 줄 라벨이 섞이고 항목이 아이콘+라벨 묶음을 가운데 정렬하므로, 한 줄 항목이 약 11px 낮게 보인다. 모든 라벨과 누름 영역은 독 안에 있다(`mobile-dock-word-wrap` 22/22). 위쪽 정렬로 바꾸면 보통 글자에서도 독 픽셀이 움직여 기준선을 다시 승인해야 하므로, 이유를 단 예외(320px 한정)로 남겼다.

기준에 반영한 것:
- `scripts/design-integrity-audit.mjs` 여정에 루트 글자 크기(`font`)를 넣고, 위 상태를 다시 만드는 클릭 여정 5개를 추가했다(응원 피드 클릭 200%, 응원 상세 현황 200%, 마이페이지 설정 200%, 마이페이지 설정 탭 390px, 메이트 채팅 200%). 라이트·다크로 돈다. 수정 전 소스에서 39건 실패, 수정 후 0건. 전체 감사는 30건 모두 검토된 예외, 예상 밖 0건.
- `tab-clipped`: 탭 목록 자신만이 아니라 잘라 내는 조상까지 보고, 목록이 담긴 카드보다 넓게 삐져나와도 실패로 본다. 위 마이페이지 탭은 바깥 래퍼가 1px만 잘라(허용 2px 이하) 이전 규칙을 통과했다. 스크롤·잘림 조상 아래의 넘침은 그 조상 몫이라 세지 않는다.
- `row-alignment`: 라벨이 서로 다른 줄 수로 감기면 아랫선은 맞을 수 없으므로 중심선을 비교한다. 가운데 정렬 탭이 한 칸만 여러 줄로 감긴 경우(대조군)는 통과하고, 감긴 라벨이 탭 아래로 밀린 경우(변이)는 실패한다. 카드보다 넓은 탭 목록 변이도 추가해 변이 29/29 탐지, 대조군 오탐 0/9.
- 남은 위험: 탐색 스크립트는 클릭 한 번 깊이와 화면당 14개 컨트롤까지만 본다. 입력, 끌기, 두 번 이상 이어지는 클릭 상태는 아직 사람이 봐야 한다. `cheer-detail-states-design`, `cheer-write-states-design`은 이번 변경 전 커밋에서도 12/12 실패(경로 루트를 못 찾음)이고 CI 밖 스펙이라 이번에 다루지 않았다.

### 12-11. `responsive-e2e` CI 편입

`screen-regression-e2e`가 이미 실행하는 `mobile-dock-word-wrap`·`cheer-bookmarks-visual-acceptance`·`design-responsive-regression`을 제외하고, `frontend-ui-qa.yml`에 `responsive-e2e` 작업을 추가해 dev 서버에서 `home-secondary-responsive`, 프로덕션 빌드 후 `vite preview`에서 `home-guest-states-design`을 실행한다.

### 12-12. 비시즌 이적 목록 (2026-12-17)

`offseason-list-state-visual`도 CI 밖에 있었고 `main`에서 12칸 중 8칸이 실패했다. 원인은 셋이었고 모두 실제 결함이었다.

- 통계 타일(320·390px, 32px): 페이지 `px-4`, 히어로 `px-6`, 타일 `p-4`와 `gap-3`이 200%에서 두 배가 되어 320px에서 타일 하나가 68px, 내용 폭이 0px가 됐다. "전체 이동", "FA 계약"과 숫자가 잘렸다. 640px 미만 값만 px로 고정하고 타일에 `min-w-0`, 라벨에 단어 단위 줄바꿈을 줬다.
- 데스크톱 버튼 높이(1280px, 16px): 다시 시도, 필터 초기화(빈 상태), 초기화(필터), 상세 닫기 버튼이 40px였다. 두 버튼은 `min-h-11`을 적었지만 기본 `Button` 크기의 `sm:min-h-9`가 640px부터 덮었다. 모든 폭에서 44px인 `touch` 크기로 바꿨다.
- 헤드라인 날짜(1280px, 32px): "지금 볼 만한 이동" 카드에서 날짜가 '주요' 배지와 한 줄을 나눠 130px로 눌렸다(필요 196px). 줄바꿈을 허용해 배지가 아래로 내려가게 했다.

넷째 원인은 간헐적이었다. 320·390px·32px의 로딩 상태에서 문서가 가로로 넘쳤는데(441px 또는 352px), 측정 순간에 어느 스켈레톤이 보이느냐에 따라 나타났다 사라졌다. 매 프레임 문서 폭을 기록하는 임시 계측으로 원인을 잡았다. 라우트 폴백과 목록 스켈레톤의 `w-40`, `w-48` 같은 rem 고정 폭 막대가 200%에서 카드 안 공간보다 넓어졌다. 막대에 `max-w-full`을 주고 폴백 여백을 실제 페이지와 같게 맞췄다. 수정 전 전체 실행은 매번 넘침 프레임이 있었고, 수정 뒤 12칸 전체에서 0프레임이다.

수정 뒤 12/12가 통과한다. 고정 px 값은 이유와 함께 `ui-style-drift-baseline-v1.json`에 올렸고, 스펙은 `screen-regression-e2e` 잡(5176)에 넣었다.

**히어로 줄바꿈(후속).** 위 수정 뒤에도 히어로 글이 음절 사이에서 끊겼다. 이 스펙은 넘침·잘림만 보므로 잡지 못했다. 제목·소개 문구·칩·타일 라벨의 글자마다 줄 위치를 재서 한 단어가 두 줄에 걸치는지 확인했다(320·390·640·768·1280px × 16·32px).

- 수정 전: 제목 "스토/브리그"(320·390px/200%), "현/황"(390px/200%), "전/체"(640·768px/200%). 소개 문구 "있/게", "정리했/습니다"는 100% 글자에서도 끊겼다. 390px/200%에서는 "업데/이트" 칩과 타일 라벨 넷("이/동" 등)도 끊겼다.
- 원인: 한국어 기본 줄바꿈은 음절 사이에서 끊는다. 제목은 60px 글자라 "스토브리그" 한 단어가 320px 화면의 254px 칸(#176 여백 기준)보다 넓어서, `break-keep`만 주면 넘친다.
- 수정: 히어로 `section`에 `break-keep`(안의 글이 상속). 날짜처럼 끊을 곳 없는 긴 토큰은 기존 `[overflow-wrap:anywhere]`가 그대로 받는다. 제목 글자 크기는 홈 제목과 같은 방식으로 `text-[length:min(1.875rem,12vw)]`(`md:text-4xl`은 그대로). 100% 글자에서는 모든 폭에서 이전과 같은 30px이고, 200%에서는 320px 38.4px, 390px 46.8px로 줄어 단어 하나가 칸에 들어간다. 640px 이상은 크기가 그대로다.
- 결과: 열 칸 모두 끊긴 단어 0, 넘침 0. 스펙 12/12 재통과, `uiux:policy:check` 통과.

### 12-13. 200% 글자 휴대폰 독 아이콘 줄 (2026-12-18)

PR #170 병합 뒤 클릭 탐색을 아직 안 본 구성(390px/200% 라이트, 1280px/200% 라이트, 320px/200% 다크)으로 다시 돌렸다. 화면을 누른 뒤의 결과와 함께 로드 직후 결과도 모았다(감사의 경로 검사는 16px 글자만 본다). 242건 중 예외 계약에 없는 것이 142건이었고, 138건이 행 정렬이었다.

- 결함: main이 독 라벨 글자 상한을 18px에서 20px로 올린 뒤(#169, `mate-visual`이 20px 이상을 요구), 320px뿐 아니라 흔한 390px 휴대폰에서도 200% 글자일 때 "구장/가이드", "전력/분석실", "같이/가요"가 두 줄, "응원석", "BEGA"가 한 줄이 된다. 독 항목은 아이콘+라벨 묶음을 가운데 정렬했으므로 한 줄 항목의 아이콘이 12.5px 아래로 내려가 아이콘 줄이 들쭉날쭉했다. §12-10에서는 320px만 보고 예외로 남겼고, 그 예외는 공개 독 챗봇 탭(`public-mobile-chatbot-tab`)을 덮지도 못했다.
- 기준: `row-alignment`가 놓쳤다. 가운데 정렬 묶음은 라벨 중심선이 정확히 같아(한 줄이든 두 줄이든 중심이 같음) 라벨만 보는 규칙을 통과했다. 그리고 라벨 상자를 마지막 글자 노드 하나로 쟀기 때문에, 낱말마다 span으로 나뉜 두 줄 라벨은 둘째 줄만 보였다. 바꾼 것:
  - 라벨 상자는 마지막 글자를 담은 블록(인라인 조각 전체)으로 잰다.
  - 줄 수가 다르면 첫 줄 또는 중심선 중 하나에 맞으면 통과한다(위 정렬 묶음과 가운데 정렬 탭 모두 허용).
  - 줄 수가 다를 때는 라벨 위 아이콘도 한 줄(3px 이내)이어야 한다. 줄 수가 같은 행은 보지 않으므로 응원석 하단 바의 일부러 올린 글쓰기 버튼은 건드리지 않는다.
  - 감사 여정 "home dock at 200% text on a phone"(390px/32px)을 추가했다. 수정 전 소스에서 라이트·다크 4건("icon sits 12.5px off"), 수정 후 0건.
  - 변이 1개(가운데 정렬 독에서 라벨 하나만 감김)와 대조군 1개(위 정렬 독에서 라벨 하나만 감김)를 추가해 30/30 탐지, 오탐 0/10. 응원 피드 탭 변이는 새 "첫 줄" 허용과 우연히 겹쳐(120px 탭) 탭을 160px로 키웠다.
- 수정: 독 항목을 위 정렬(`justify-start`)로 바꾸고 위 여백을 `7.4375px`로 고정했다. 보통 글자에서 50px 항목의 가운데 정렬 위치와 정확히 같으므로 픽셀 스냅샷 10장이 모두 0픽셀 차이다. 200% 글자에서는 모든 아이콘이 위에서 7.4px, 라벨 첫 줄이 51.4px로 맞는다. 320px/200% 독 예외 두 건은 지웠다.
- 나머지: 1280px/200%와 320px/200% 다크에서 새 배치·잘림 결함은 없었다. "테스트 데이터로 채우기"(대비 1.47:1)는 개발 서버에서만 보이는 버튼이고, 다크 일기 "승" 버튼과 클립보드 실패 알림은 §12-10와 같은 분류다.
- 검증: `mobile-dock-word-wrap` 12/12, `mate-visual` 30/30, `design-responsive-regression` 18/18(Pretendard를 넣은 CI 방식), 전체 감사 예상 밖 0건·낡은 예외 0건, 단위 테스트 3025 통과(실패 2는 백엔드 저장소가 필요한 기존 테스트).

### 12-14. 두 번 눌러야 보이는 결함 (2026-12-18)

지금까지의 클릭 탐색은 한 번 누른 상태만 봤다. 이번에는 누른 뒤 새로 나타난 컨트롤(메뉴, 패널, 대화상자)을 최대 6개 더 누르고 매번 감사 프로브를 돌렸다(390px/16px 라이트, 320px/200% 라이트, 전 경로). 58건 중 예외 계약에 없는 것이 32건이었고, 실제 결함은 넷이었다.

| 화면·클릭 | 결함 | 수정 |
| --- | --- | --- |
| 메이트 만들기 → 다음(경기 목록이 비거나 실패할 때 나오는 수동 입력) | 320px/200%에서 시간·구장·팀 입력이 화면 밖으로 37px. 그리드의 암묵적 auto 열이 가장 긴 `<option>` 폭으로 늘어남 | `grid-cols-[minmax(0,1fr)]`, 넓은 화면은 `repeat(2,minmax(0,1fr))` |
| 관리자 스토브리그 → 이동 추가 | 대화상자가 다크 전용 관리자 화면 밖(포털)에 그려지고, `PlainDialog`가 클래스를 이어 붙이기만 해서 호출부의 `bg-slate-950`이 `bg-white`에 졌다. 흰 바탕에 어두운 입력란, 라벨 2.56:1, 제목은 밝은 화면용 색 | 두 대화상자에만 `dark` 범위와 `!bg-slate-950`, slate-400 자리표시자를 준다. `PlainDialog`는 그대로 둔다 |
| 관리자 스토브리그 → 이동 추가·새로고침·조회 | 등록 버튼과 입력 초점이 관리자 관례(amber) 밖의 emerald, 어두운 카드 위 보조 글자 slate-500(3.75:1), 구장 평점 별 amber/60(3.74:1) | amber, slate-400, amber-400 |
| 응원 리포스트 → 인용하기 | 인용 카드의 아바타 첫 글자 3.86:1, 작성자 아이디가 카드 hover 배경 위 4.39:1 | slate-600, gray-600 |

- 분류만 한 것: 메이트 "복사에 실패했습니다" 알림(헤드리스 클립보드 실패, §12-10과 같음).
- 기준: 세 상태를 다시 만드는 감사 여정 3개를 넣었다("mate create manual match at 200% text", "admin stove league add dialog", "cheer quote preview"). 수정 전 소스에서 각각 8, 13, 2건 실패, 수정 후 0건. 수동 입력 여정은 개발 서버에만 있는 "테스트 데이터로 채우기" 버튼으로 티켓 단계를 채운다(감사는 개발 서버에서 돈다).
- 처음에는 `PlainDialog` 패널 클래스를 tailwind-merge(`cn`)로 합쳤다. 그러자 대화상자 41곳에서 호출부 클래스가 기본값을 지우게 됐고, CI `screen-regression-e2e`의 `mate-visual` 844×390 2건이 깨졌다. 메이트 필터 시트의 `max-h-[82vh]`가 기본 최대 높이를 대신하면서 팀 토글이 고정 내비 밑으로 들어갔다. 그래서 공용 컴포넌트는 되돌리고, 관리자 대화상자 두 곳만 `!bg-slate-950`으로 바탕을 덮는다. 공용 병합 규칙을 바꾸려면 41곳을 따로 검토해야 한다.
- 픽셀 스냅샷 10장 0픽셀 차이, 변이 30/30·오탐 0/10, 전체 감사 예상 밖 0건.
- 남은 위험: 두 번 깊이까지, 화면당 바깥 컨트롤 14개·안쪽 6개까지만 봤다. 입력·끌기·세 번 이상 이어지는 상태는 아직 사람이 봐야 한다.
- 관련 Cypress(Pretendard를 넣은 CI 방식): `mate-visual` 30/30, `plain-dialog-react-lifecycle` 8/8, `admin-offseason-read-states-design` 12/12, `notification-responsive-visual` 57/57, `home-onboarding-compact` 1/1. `admin`(1건, 푸터 링크 역스크롤), `cheer-linked-posts`(1건, 생성 요청 본문), `mate-seat-gallery-responsive`(12/12)는 이번 변경을 뺀 소스에서도 똑같이 실패하는 기존 실패이고 CI 밖 스펙이다.

### 12-15. 다크 테마 두 번 깊이 탐색 (2026-12-18)

§12-14의 두 번 깊이 탐색은 밝은 테마에서만 돌았다. 같은 탐색을 390px·1280px 다크 테마에서 돌리자 7건이 나왔고, 그중 결함은 4종이다.

| 상태 | 원인 | 수정 |
|---|---|---|
| 메이트 만들기 → 경기 선택 단계 | 안내 문구가 `text-gray-500`이고 다크 변형이 없어 검정 바탕에서 4.34:1 | `dark:text-gray-400`. 개발 서버 전용 채우기 버튼도 같은 색이라 함께 고친다 |
| 댓글 → 이모지 선택 | 활성 분류가 `bg-primary/20` 위 `text-primary`. 짙은 초록을 짙은 바탕에 올려 3.86:1 | 저장소의 다크 활성 칩 규칙대로 `text-emerald-300` |
| 관리자 AI 운영 → 운영 상태 새로고침 | 빈 상태 설명이 `text-slate-500`. slate-500은 slate-950/900/800 바탕에서 4.24/3.75/3.07:1로, 다크 전용 관리자 화면 어디서나 기준 미달 | 관리자 컴포넌트의 단독 `text-slate-500` 107곳을 `text-slate-400`(7.87/6.96/5.71:1)으로. 자리표시자·비활성 변형은 그대로 둔다 |
| 순위예측 → 다시 시도 | 오류 토스트(`top-right`)가 머리말의 랭킹 링크를 덮는다 | 결함 아님. 8초 안에 사라지는 알림이다 |

- 기준: 감사 여정 3개를 넣었다("mate create match step on a phone", "admin AI ops empty state", "cheer comment emoji picker"). 수정 전 소스에서 각각 2, 2, 1건 실패, 수정 후 0건. 여정은 두 테마 모두에서 돈다.
- 관리자 107곳 중 탐색이 실제로 화면에 띄운 것은 1곳이다. 나머지는 데이터가 있어야 보이는 상태라 탐색이 닿지 못했다. 같은 색을 같은 다크 바탕 위에 쓰므로 계산으로 기준 미달을 확인하고 함께 바꿨다. 관리자 화면에는 `bg-white`가 한 곳도 없다.
- 남은 위험: 오류 토스트처럼 잠시 떴다 사라지는 고정 요소도 가림 규칙에 걸린다. 지금은 사람이 걸러 낸다.
- 같은 검증 중 전체 감사가 `/cheer/edit/1` 1280px 밝은 테마에서 한 번 `span "HH"` 2.88:1을 잡았다. 원인은 두 가지다.
  - `useCheerEdit`가 수정 권한을 `false`로 시작하고 게시글이 온 다음 효과에서 `true`로 바꿨다. 그래서 작성자도 매번 한 렌더 동안 "수정 권한이 없습니다" 카드를 봤다. DOM 변화를 지켜보면 수정 전 5/5회, 수정 후 0/5회 나타난다. 권한을 `post.isOwner`에서 바로 계산하도록 바꿨다.
  - 그 카드는 팀 이름 대신 팀 코드("HH")를, 그것도 원래 팀 색으로 그렸다. 한화 주황은 흰 카드에서 2.88:1이다. 응원 카드 해시태그와 같은 대비 보정 함수와 팀 전체 이름을 쓴다. 작성자가 아닌 응답을 넣어 카드를 띄우면 수정 전 밝은 테마 1건, 수정 후 두 테마 0건이다.
  - 카드 문구는 "회원님의 응원팀만 수정이 가능합니다"였는데, 실제 규칙은 작성자만 수정할 수 있다는 것이다. 응원팀을 바꿔도 아무것도 달라지지 않는데 응원팀 등록을 안내했다. "게시글은 작성자만 수정할 수 있습니다."로 바꿨다.
  - 기준: §12-16에서 여정이 응답을 바꿔 끼울 수 있게 된 뒤 "cheer edit without permission" 여정으로 고정했다.

### 12-16. 남은 구성 마저 훑기 (2026-12-18)

두 번 깊이 탐색을 아직 돌리지 않은 구성 세 가지(768px 밝은·다크, 320px 200% 다크, 1280px 밝은)에서 돌렸다.

- 768px와 320px 200% 다크는 새 결함이 없다. 768px에서 나온 것은 §12-15의 오류 토스트뿐이고, 320px 다크 26건은 모두 검토된 예외다.
- 1280px 밝은 테마에서 결함 1종: 응원 사이드바의 팀 요약 오류 카드. red-50 바탕에 slate-500 글자라 4.35:1이다. 다크 테마는 다른 바탕이라 괜찮았다. 테마 전환은 원인이 아니고, 그 클릭 동안 팀 요청이 실패했을 뿐이다. 두 문장을 slate-600(약 7:1)으로 바꿨다.
- 기준: 여정에 `setup(context)`를 더했다. 페이지를 열기 전에 API 응답을 바꿔 끼운다. 이걸로 여정 2개를 넣었다.
  - "cheer sidebar team error": 구단 API가 503을 돌려준다.
  - "cheer edit without permission": 게시글을 남의 글로 돌려준다.
  - 수정 전 소스에서 각각 2건, 1건 실패, 수정 후 0건.
- 남은 위험: 오류 토스트가 머리말 링크를 몇 초 동안 덮는 것은 여전히 사람이 걸러 낸다.

### 12-17. 넓힌 탐색: 야구장 좌석도 (2026-12-18)

지금까지 탐색은 화면마다 바깥 컨트롤 14개, 안쪽 6개까지만 눌렀다. 휴대폰(390px) 두 테마에서 40개·10개로 넓히자 야구장 화면에서만 341건이 새로 나왔다. 좌석 블록을 누르면 열리는 바텀시트는 첫 클릭에 열리는데, 두 번 깊이 탐색은 두 번째 클릭에서 새로 생긴 것만 보고했다. 그래서 바텀시트를 한 번도 재지 않았다. 감사 데이터에는 잠실만 있어 나머지 8개 구장은 아예 열리지 않았다. 9개 구장을 모두 돌려주는 탐색 스크립트로 390px·1280px 두 테마를 다시 쟀다.

원인은 하나다. 좌석 구역 색(빨강·파랑·보라·하늘·주황·분홍)은 지도에서 구역을 가르려고 고른 색인데, 같은 색을 글자 바탕과 글자색에도 그대로 썼다.

| 상태 | 원인 | 수정 |
|---|---|---|
| 블록 칩, 미리보기 배지, 필터 활성 칩 | 원래 구역 색 위 흰 글자: 하늘 2.43, 보라 2.72, 주황 2.80, 빨강 3.76:1 | `seatAccentFill`: 같은 색조를 흰 글자가 4.5:1이 될 때까지 어둡게 한다. 지도 칠은 그대로 둔다 |
| 구역 색 글자(구역명, 공식 블록, "현장 최종 안내 확인", 담기) | 같은 구역 색의 옅은 바탕 위 구역 색 글자: 2.15-4.42:1 | `seatAccentInk`: 밝은 테마는 어둡게, 다크 테마는 밝게 조정한다. 각 구장 전용 패널(`extraMeta`, `footerExtra`)에는 원래 색 대신 이 색을 넘긴다 |
| 시야 사진 올리기, 제출, 시설현황 보기 | 주요 동작 버튼을 구역 색으로 칠했다. 초록 구역(대구)은 브랜드가 아닌 초록이 돼 brand-palette에도 걸렸다 | 다른 화면처럼 브랜드 기본색(`bg-primary`)을 쓴다 |
| 다크 테마의 "적용 중", 펼친 보조 필터, 경기장 칩 | 밝은 테마용 브랜드 초록을 다크 바탕에 썼다(2.15-2.63:1) | 좌석도 다크 강조색(`#7ed3b3`) |
| 바텀시트 | 화면 아래쪽 58%를 덮은 채 뒤 페이지가 스크롤돼, 시트가 열려 있으면 어느 위치에서도 푸터 링크가 가렸다 | 시트가 열려 있는 동안 시트 높이만큼 페이지 끝에 스크롤 여백을 둔다 |
| 회색 글자 | 흰 바탕·slate-50 위 slate-400(2.45-2.56:1), slate-100·옅은 구역색 위 slate-500(4.29-4.34:1) | 한 단계씩 진하게 |

- 손댄 곳: 공용 좌석도 부품 6개, 구장별 좌석도 9개.
- 기준: 감사 여정 4개를 넣었다("stadium block finder", "stadium seat view upload", "stadium secondary filter", "stadium Daegu block search"). 수정 전 소스에서 각각 26, 38, 41, 3건 실패, 수정 후 0건. 대구 여정은 §12-16의 `setup`으로 구장 목록을 바꿔 끼운다. 9개 구장 탐색 스크립트로도 수정 전 64건, 수정 후 0건(검토된 예외 8건 제외)이다.
- 남은 위험: 구장마다 패널 코드가 따로 있어 같은 실수가 다시 들어오기 쉽다. 여정은 잠실과 대구만 고정한다. 나머지 7개 구장은 탐색 스크립트로만 확인했다.

### 12-18. 넓힌 탐색: 데스크톱 (2026-12-18)

같은 넓힌 탐색(바깥 40, 안쪽 10)을 1280px 두 테마에서 돌렸다. 새 결함은 1종이다.

- 응원글 작성 대화상자의 이모지 선택기: `sm` 이상에서 버튼 오른쪽 끝에 맞춰 열렸다. 그런데 이모지 버튼은 도구줄 왼쪽 끝에 있어서 선택기가 대화상자 왼쪽 밖으로 약 130px 나갔고, 첫 두 열이 잘렸다. 높이 400px도 대화상자 아래로 넘쳤다. 모든 너비에서 버튼 왼쪽 끝에 맞춰 오른쪽으로 열고, 높이를 320px로 줄였다. 창 높이 720, 800, 900px에서 대화상자 안에 들어온다.
- 이 위치를 소스 문자열로 고정한 단위 테스트가 잘못된 정렬(`sm:right-0`)을 지키고 있었다. 새 위치를 지키도록 바꿨다.
- 기준: "cheer write emoji picker on desktop" 여정. 수정 전 소스에서 40건 실패, 수정 후 0건.
- 나머지는 이미 본 것이다. 순위예측 오류 토스트(§12-15)가 4건이다.
- 남은 위험: 창 높이가 약 644px보다 낮으면 대화상자가 줄어 선택기 아래쪽이 다시 잘린다.

### 12-19. PR 147 이후 다시 훑기, 구장 7곳, 이모지 선택기 (2026-12-22)

PR 147(모바일 하단 바 개편)이 들어온 `main`에서 두 단계 클릭 탐색을 390px·보통 글자, 320px·200% 글자, 두 테마로 다시 돌렸다.

- 새 발견은 1건이다. 일기 작성 화면의 다크 테마 "승" 칩 바탕(#18342c)이 브랜드 색이 아니라고 잡혔다. 이 칩은 결과별 색(승 초록, 무 노랑, 패 빨강)이라 상태 색이고, 검토된 예외로 등록했다. 예외가 오래돼 사라지지 않도록 그 화면에 닿는 "mypage diary new entry" 여정을 더했다.
- 하단 바 자체에서는 새 결함이 없었다. 다만 결함 주입 검사 1건("cheer dock write label dropped…")이 PR 147 뒤로 아무것도 바꾸지 못하고 있었다. 솟아오른 글쓰기 버튼이 없어져 `margin-top: 0`이 원래 값과 같았기 때문이다. 새 바에서 글쓰기 라벨을 14px 내리는 주입으로 바꿨다.

구장 7곳(인천, 대전, 고척, 광주, 창원, 사직, 수원)을 감사 기준에 넣었다. 대구 여정을 구장별 여정 8개로 일반화했다. 구역 검색 토글이 없는 광주·창원은 두 번째 단계로 업로드 대화상자를 연다. 각 여정은 수정 전 소스(3981365)에서 18~30건 실패하고, 지금 소스에서 0건이다.

이모지 선택기는 §12-18의 "수정"이 틀렸다. 대화상자 본문이 스크롤 영역이라, 버튼 아래로 열린 선택기는 1280x900에서도 4%만 보였다. 상자 검사는 모두 통과했다. 댓글 대화상자의 선택기도 3%만 보였다.

- 새 규칙 `popover-out-of-view`: 절대 위치이고 z-index 20 이상이며 컨트롤 3개 이상을 담은 팝업은, 자르거나 스크롤하는 조상 안에서 90% 이상 보여야 한다. 페이지 자체 스크롤은 세지 않는다. 처음에는 화면 밖도 셌는데, 구장 좌석도 확대 버튼처럼 한 번 스크롤하면 보이는 것까지 잡혀서 뺐다.
- 수정: `useAnchoredPopoverPlacement` 훅이 열릴 때 공간을 재서 버튼 위나 아래로 열고, 오른쪽 끝을 넘으면 왼쪽으로 민다. 양쪽 다 모자라면 넓은 쪽에 열고 스크롤 영역을 스크롤해 보여 준다. 두 대화상자에 적용했다.
- 기준: 이모지 여정 두 개가 수정 전 4건 실패, 수정 후 0건. 결함 주입 검사에 "선택기가 대화상자 본문 아래로 열림" 결함과 "버튼 위로 열림" 정상 변경을 더했다. 31/31 검출, 오탐 0/11.
- 1280x900·720·644·600·540, 390x844·640·560에서 선택기가 대화상자 안에 다 들어온다.
- 남은 위험: 열린 뒤 창 크기를 바꾸면 다시 재지 않는다. `dm-thread-mobile-light` 기준 이미지는 변경과 무관하게 챗봇 마스코트 아이콘에서 0 또는 113픽셀 차이가 번갈아 나온다(로컬, 변경 전 소스에서도 같다).

### 12-20. 이적 목록 스펙에 단어 중간 줄바꿈 단언, 상세 시트 머리 (2026-12-22)

§12-12 후속에서 고친 히어로 줄바꿈은 수동 프로브로만 확인했다. `offseason-list-state-visual`은 넘침과 잘림만 단언하므로 같은 결함이 돌아와도 CI가 잡지 못한다.

**단언 추가.**

- 상세를 뺀 모든 상태에서 히어로(`h1`이 든 `section`) 안의 글(`h1`, `p`, 자식 없는 `span`)을 잰다. 글자마다 줄 위치를 재고, 공백이나 텍스트 노드 경계(`<br>`)로 나눈 한 단어가 두 줄 이상에 걸치면 `hero word split across lines <단어>`로 실패한다. 같은 줄 판정은 글자 높이 절반 이내다.
- 셀렉터가 바뀌어 아무것도 재지 못하고 통과하는 일을 막으려고, "스토브리그"를 재지 못하면 `hero copy not measured`로 실패한다.
- 결함 주입: 히어로 `break-keep`과 제목 크기 상한을 되돌리자 12칸 중 8칸이 이 단언으로 실패했다. 320px/16px(소개 문구 "있/게"), 320px/32px("스토/브리그", "있/게"), 390px/32px("스토/브리그", "현/황", "업데/이트"), 1280px/32px(소개 문구 "선/수"). 1280px/32px는 프로브에서 보지 못했던 칸이다. 390·1280px/16px 네 칸은 원래 끊기지 않는다.

**상세 시트 머리(320px/32px).** 수정 전 코드에서 돌린 첫 실행에서 320px/32px/다크가 `detail: copy bounds/clipping 한화`, `합성선수가`로 실패했다. 새 단언과는 관계없는 기존 결함이다.

- 같은 칸 라이트도 같은 배치였다. 팀 로고 옆 이름 열 폭은 28~43px였고 선수 이름이 한 음절씩 쌓여 높이 320px였다. "FA"와 "주요 소식" 배지도 세로로 쌓였다. 라이트는 글자가 열 폭에 딱 맞아 넘침이 없어서 통과했고, 다크는 배치가 안정되기 전(시트 스크롤 높이 5041→4809px)에 재서 몇 px 넘쳤다. 그래서 간헐적으로 실패한다.
- 원인은 §12-6·§12-12와 같다. 시트 본문 `!px-4`, 머리 카드 `p-5`, 로고 상자 `p-3`(안의 로고는 40px 고정), 로고-이름 간격 `gap-3`이 200%에서 두 배가 되어 이름 열이 58px로 줄었다.
- 수정: 모바일 값만 px로 고정했다(`!px-[16px]`, `p-[20px] sm:p-5`, `p-[12px] sm:p-3`, `gap-[12px] sm:gap-4`). 고정 px 3종은 이유와 함께 `ui-style-drift-baseline-v1.json`에 올렸다. 간격만 고치면 이름 열이 166px인데, 48px 글자의 다섯 음절 이름(약 240px)은 여전히 단어 중간에서 끊긴다. 그래서 히어로 제목과 같은 방식으로 이름에 `text-[length:min(1.5rem,10vw)]`와 `text-2xl`의 줄 높이 비율 `leading-[calc(4/3)]`를 주고 `sm:text-2xl`로 되돌렸다.
- 결과: 100% 글자에서는 320·390·1280px 모두 이름 열 폭, 글자 크기, 줄 높이가 이전과 같다(24px/32px). 320px/32px에서 이름 열 58→166px, 이름 높이 320→43px(32px 글자 한 줄). 390px/32px는 두 줄이던 이름이 한 줄(39px)이 됐다. 1280px는 두 크기 모두 그대로다.

**남은 것.** 상세 시트 안내 문구("정/보를", "확인/할")처럼 히어로 밖의 글은 여전히 음절 사이에서 끊기고, 이 단언의 범위도 히어로뿐이다. 넓히려면 다른 화면의 긴 이름·금액에 `[overflow-wrap:anywhere]`로 허용한 줄바꿈과 구분해야 한다.

### 12-21. 단어 중간 줄바꿈 단언을 화면 전체로 넓힘 (2026-12-22)

§12-20의 단언은 히어로만 쟀다. 이번에 이적 목록 화면 전체와 상세 시트로 넓혔다.

**규칙.** 보이는 모든 텍스트 노드를 글자 단위로 잰다. 공백이나 요소 경계에서 끊은 한 단어가 두 줄 이상에 걸치면, 다음 둘 중 하나일 때 실패한다.

- 그 단어의 폭(글자 폭의 합)이 줄을 만드는 상자(가장 가까운 inline이 아닌 조상)의 내용 폭보다 좁거나 같다. 한 줄에 들어가는 단어를 음절 사이에서 끊은 것이다(`word split across lines`).
- 글자마다 한 줄씩 쌓였다. 상자가 한 단어보다 좁게 눌린 것이다. 줄이 아무리 좁아도 의도된 줄바꿈이 아니다(`word stacked one glyph per line`).

줄보다 넓은 단어는 줄바꿈을 허용한다. 긴 이름·금액에 `[overflow-wrap:anywhere]`를 둔 이유가 이것이라, 예외 목록 없이 둘을 구분한다. 320px/200% 모바일 카드의 선수 이름(168px 단어, 117px 줄)이 허용되는 예다. 아무것도 재지 못한 채 통과하지 않도록, 상세가 아닌 상태는 "스토브리그", 상세는 "합성선수가"를 쟀는지 확인한다.

**찾은 결함.**

1. 화면 곳곳의 음절 줄바꿈. 수정 전 12칸 중 10칸이 실패했다. 320px/32px 한 칸에서만 35건이었다. 예: 뒤로 가기 "홈으로", 안내 "확인하세요.", 오류 제목 "가져오지", 빈 상태 "맞는", 상세 안내 "정보를". 390px·320px/16px처럼 글자를 키우지 않은 칸도 실패했다. 수정: 화면 루트(`offseason-list-runtime`)와 상세 시트(포털로 그려져 루트 밖이다)에 `break-keep`. `word-break`는 상속되므로 두 곳이면 된다.
2. 데스크톱 표 구분 배지(1280px/32px). "TRADE", "FA"가 글자마다 한 줄씩 쌓여 행 높이가 311px였다. 열 머리는 `w-[130px]`인데 칸 여백 `px-3`과 배지 여백 `px-3`이 200%에서 두 배가 되어 글자 자리가 28px였다. 배지의 `[overflow-wrap:anywhere]` 때문에 칸의 최소 폭이 한 글자라 열도 넓어지지 않았다. 첫 규칙(단어가 줄보다 넓으면 허용)은 이것을 놓쳤고, 두 번째 규칙을 더한 이유다. 수정: 표 안의 배지만 `![overflow-wrap:normal]`. 표는 이미 가로로 스크롤되므로 열이 191px로 넓어지고 행 높이가 185px가 됐다. 모바일 카드·상세·인사이트의 배지는 긴 API 문자열을 줄바꿈해야 한다는 단위 테스트 계약(`OffSeasonPages.mobile.test.tsx`)을 그대로 지킨다.

**결과.** 수정 후 `scripts/ci-cypress-included.sh 5176 cypress/e2e/offseason-list-state-visual.cy.ts` 12/12. 결함 주입: 표 배지 수정만 되돌리면 1280px/32px 두 칸이 "FA", "TRADE" 쌓임으로 실패한다. 1의 수정 전 결과가 첫 번째 주입이다.

**남은 위험.**

- 1280px/200%에서 데스크톱 표의 가로 스크롤이 5px에서 72px로 늘었다. 금액 열 일부는 스크롤해야 보인다.
- 요소 경계에서 단어를 끊어 세므로, `<span>합성</span>선수`처럼 한 단어를 두 요소로 나눈 글은 잡지 못한다.
- 다른 화면은 이 단언을 쓰지 않는다. 같은 방식(루트 `break-keep`)이 맞는지는 화면마다 재야 한다.

## 13. CI 밖 스펙 복구 2차 (2026-12-22)

### 13-1. 전체 훑기

workflow에 이름이 없는 스펙 가운데 실서버가 필요한 `*-real`을 뺀 나머지를 모두 돌렸다. 가장 큰 발견은 결함보다 실행 환경이다. 많은 스펙이 **개발 서버가 아니라 프로덕션 빌드를 상대로** 쓰였다.

- `/api`와 정적 파일 말고는 503으로 막는 스펙은 개발 서버의 `/src/*.tsx`를 못 불러와 빈 화면에서 실패한다.
- 요청 횟수를 세는 스펙은 개발 빌드의 StrictMode가 효과를 두 번 실행해 실패한다.
- 반대로 `/src`나 `cypress/support/*Harness.tsx`를 직접 불러오는 스펙은 개발 서버에서만 돈다.

빌드를 `vite preview`로 띄우고 한 스펙에서 3건 실패하면 멈추게 해 돌린 결과(수정 전 앱 코드), 95개가 그대로 통과했다. 세 갈래 이상을 함께 돌린 측정이라, 실패는 단독 재실행 전까지 확정이 아니다.

개발 서버에는 공용 문제가 하나 더 있었다. `**/auth/**` 스텁(61개 스펙)이 `/src/components/auth/AuthLayout.tsx`까지 가로채 인증 화면이 아예 뜨지 않았다. §10-6의 `**/api/**`와 같은 문제라 `cypress/support/e2e.ts`의 통과 규칙에 그 폴더를 더했다. `account-recovery-token-privacy`가 일부러 붙잡는 `AccountDeletionRecovery.tsx`만 뺐다.

### 13-2. 이번에 고친 것

| 화면 | 결함 | 수정 |
|---|---|---|
| 관리자 AI 운영 | 목록이 비어 있거나 503이면 간격 없이 다시 요청했다. 빈 응답에서 10초에 4,586번. 저장한 초안이 없는 정상 상태도 해당한다 | 화면을 열 때 한 번만 읽는다(10초에 3번). 다시 읽기는 새로고침 버튼으로 한다 |
| 관리자 화면 전체 | 화면이 뜬 뒤 로그인 확인 요청이 한 번 더 시작되면 스피너로 바뀌었다가 처음부터 다시 만들어졌다. 스크롤과 입력이 사라지고 목록을 두 번 읽는다. 프로덕션 빌드에서 40번 중 3번 | 관리자로 확인된 사용자는 다시 확인하는 동안 화면을 유지한다(`ProtectedRoute`와 같은 규칙). 확인이 실패하거나 권한이 바뀌면 전처럼 내보낸다 |
| 모든 화면 이동 | 맨 위로 올리는 동작이 화면을 그린 뒤에 실행돼, 그 사이의 스크롤을 되돌렸다. 80번 중 1번 | 그리기 전에 올린다(`useLayoutEffect`). 두 수정 뒤 80번 모두 정상 |
| 탈퇴 취소 오류 화면 | 문장과 "다시 확인하기"가 한 줄에 놓여 320px·200%에서 글자가 한 자씩 세로로 쌓였다 | 위아래로 놓는다 |
| 인증 화면 공통 | 설명과 상태 문구가 단어 중간에서 줄바꿈됐다. 휴대폰 옆 여백이 200% 글자에서 두 배가 됐다 | `word-break: keep-all`, 휴대폰 옆 여백을 px로 고정(16px 글자에서는 크기가 거의 같다. 상태 카드만 320px에서 18px → 12.8px) |
| 탈퇴 취소 "다시 확인하기" | 640px 이상에서 44px보다 작았다 | `size="touch"` |
| 관리자 AI 건강 패널 | 200% 글자에서 음수 여백이 패널 안쪽 여백보다 커져 왼쪽 글자가 잘렸다 | 음수 여백을 12px로 고정 |
| 관리자 AI 평가 카드 | 두 겹 여백이 200%에서 두 배가 돼 "KEYWORDS"가 넘쳤다 | 휴대폰 여백 12px, 휴대폰에서는 대문자로 바꾸지 않는다 |

테스트 쪽 수정:

- 관리자 AI 스펙 3개는 자동 반복 요청을 정상 동작으로 적어 두었다. 이제 오류 뒤 0.5초 동안 다시 읽지 않는 것을 확인하고 새로고침을 누른다. `read-states`는 반복 요청을 기록만 했는데 이제 실패로 처리한다.
- `artifacts`, `presets`는 응답을 일부러 10초 넘게 붙잡아 Cypress의 콜백 시간 한도에 걸렸다. 두 스펙의 한도만 60초로 늘렸다. 단언은 그대로다.
- `leaderboard`는 목록이 뜨기 전에 맨 아래로 내려 POWER-UPS 구역에 닿지 못할 때가 있었다. 목록이 보인 뒤 내린다(6번 반복 통과).
- `home-auth-navigation`은 주소가 바뀐 직후, 곧 교체될 이전 화면의 상단 바 버튼을 눌러 60번 중 4번 실패했다. 홈 화면이 뜬 뒤 누른다(60번 모두 통과).
- `account-recovery-token-privacy`는 `VITE_CLIENT_ERROR_REPORTING_ENABLED=true`인 개발 서버가 필요하다. 앱 결함은 없었다. 다만 `cy.go('forward')` 뒤의 문구가 이동 전과 같아 검사가 즉시 통과했고, 끝나지 않은 이동이 다음 테스트의 `cy.visit`을 멈추게 했다. 이동이 끝난 것을 확인하도록 고쳤다(그 구간 반복: 수정 전 12번째에서 멈춤, 수정 후 180/180).
- `admin-ai-health-window-design`은 지웠다. `admin-ai-health-summary-regression`이 같은 단언 전부에 제목 검사를 더한 파일이다.
- `security-surface-real`의 타입 오류 2건을 고쳤다. 실행 동작은 그대로이고, 실서버가 없어 돌려 보지는 못했다.

### 13-3. 매트릭스 측정 (12 → 4칸)

앱 복사본에 결함을 심어 빌드하고 스펙 6개를 12칸 전부 돌렸다. A는 rem 여백과 단어 끊김, B는 44px 미만 버튼, C는 상태 결함(반복 요청, 숨은 현재 값, 가로 배치), D는 1024px 이상에서만 나는 넘침, E는 무해한 변경(모서리, 테두리 색)이다. 표는 결함을 잡은 칸 수다.

| 스펙 | A | B | C | D | E(대조군) |
|---|---|---|---|---|---|
| admin-ai-artifacts-design | 4/12 | 12/12 | 12/12 | 4/12 | 0/12 |
| admin-ai-eval-cases-design | 6/12 | 12/12 | 12/12 | 4/12 | 0/12 |
| admin-ai-health-summary-regression | 6/12 | 12/12 | 12/12 | 4/12 | 0/12 |
| account-recovery-read-design | 12/12 | 2/12 | 4/12 | 4/12 | 0/12 |
| admin-ai-presets-design | 6/12 | 12/12 | 12/12 | 4/12 | 0/12 |
| admin-ai-read-states-design | 6/12 | 12/12 | 12/12 | 4/12 | 0/12 |

- 밝은 테마와 다크 테마의 결과가 모든 쌍에서 같았다. 관리자 화면은 다크 전용이고, 탈퇴 취소 스펙은 위치와 크기만 잰다.
- 390px는 320px가 놓친 것을 하나도 잡지 못했다.
- 그래서 320px·1280px × 16px·32px의 4칸만 남기고 테마는 칸마다 번갈아 쓴다. 줄인 매트릭스에 A-D를 다시 심은 결과: 스펙 6개 × 결함 4종을 24/24 다시 잡았다. 대조군 오탐은 12칸 측정에서 0/72다.

### 13-4. CI 편입

새 작업 `recovered-e2e`가 개발 서버 12개와 프로덕션 빌드 6개를 돌린다. `scripts/ci-cypress-included.sh`에 `CYPRESS_APP_SERVER=preview`를 더했다. CI와 같은 명령을 로컬에서 돌려 92/92 통과, 약 11분 걸렸다(한도 40분).

### 13-5. 다음 묶음

프로덕션 빌드에서 이미 통과해 CI에 넣기만 하면 되는 후보: `admin-client-errors-states-design`, `admin-community-states-design`, `admin-dark-only-theme`, `admin-menu-keyboard-design`, `admin-offseason-read-states-design`, `admin-role-dialog-design`, `admin-users-states-design`, `auth-page-visual-acceptance`, `auth-recovery-large-text-visual`, `auth-route-acceptance`, `badge`, `chaos-auth-session`, `chaos-backend-errors`, `cheer-api-outage-fallback`, `cheer-board`, `cheer-detail-visual-acceptance`, `cheer-edit-image-safety`, `cheer-edit-states-design`, `cheer-edit-visual-acceptance`, `cheer-guest-states-design`, `cheer-mobile-nav`, `cheer-pagination-end-state`, `cheer-visual-audit`, `diary-editor-responsive-visual`, `diary-emoji-keyboard-design`, `dm-conversation-large-text-visual`, `dm-conversation-visual-acceptance`, `dm-inbox`, `first-slice-ui`, `home-compact-cheer-responsive`, `home-error-ux`, `home-featured-mates`, `home-game-card-metadata-design`, `home-information-priority`, `home-onboarding-compact`, `home-secondary-deferred`, `home-to-prediction`, `landing-keyboard-calibration`, `mate-applications-pagination`, `mate-chat-upload`, `mate-checkin-qr-host-visual`, `mate-checkin-responsive-visual`, `mate-create-states-design`, `mate-detail-lazy-load`, `mate-detail-states`, `mate-execution-flow`, `mate-flow-policy`, `mate-guest-design`, `mate-list-url-state`, `mate-mobile-smoke`, `mate-party-card-responsive-design`, `mate-qr-refresh`, `mate-seat-gallery-api-error`, `mate-seat-gallery-focus-local`, `mobile-layout-touch-regression`, `mypage-chatbot-tabs-responsive-visual`, `mypage-mate-history-states-design`, `mypage-more-connections`, `mypage-own-cheer-states-design`, `mypage-password-entry`, `mypage-stats-short-viewport`, `mypage-tab-health`, `not-found-responsive-visual`, `notification-responsive-visual`, `oauth-email-challenge-confirm`, `offseason-list-findings-capture`, `p0-ui-qa`, `page-route-coverage`, `password-reset-request-state-visual`, `prediction-coach-briefing`, `prediction-date-boundary`, `prediction-detail-stability`, `prediction-index-guest-design`, `prediction-live-inning-score`, `prediction-match-states-design`, `prediction-schedule-logo-other-responsive`, `prediction-schedule-logo-responsive`, `prediction-status-recovery`, `public-bottom-nav-diagnostic`, `public-profile-keyboard-visual`, `public-profile-refetch-design`, `public-profile-responsive-visual`, `qa-leaderboard-empty-responsive`, `qa-legal-pages-responsive`, `qa-prediction-deeplink-responsive`, `qa-ranking-share-responsive`, `root-auth-bootstrap-design`, `signup-helper-measurement`, `signup-state-responsive-visual`, `stadium-gallery-image-responsive`, `stadium-seatmap-jamsil`, `stadium-seatmap-shared`, `stadium-seatmap`, `team-logo-fallback-visual`, `url-capture`

실패한 스펙의 첫 증상별 묶음(원인은 아직 확인하지 않았다):

| 증상 | 스펙 |
|---|---|
| 주소가 `127.0.0.1:5214`여야 한다 | `not-found-short-*` 7개, `not-found-static-synthetic` |
| 개발 서버 모듈이나 하네스가 필요하다 | `cheer-composer-lifecycle`, `cheer-linked-content-navigation`, `cheer-linked-entry-actions`, `diary-session-isolation`, `plan-a-viewer-cache-screen`, `plain-dialog-react-lifecycle` |
| 관리자 사용자 목록을 한 번이 아니라 두 번 읽는다. 13-2의 관리자 화면 결함이 원인이다. 수정 뒤 결과는 표 아래 | `admin-report-focus`, `admin-report-reverse-focus`, `admin-report-nested-confirm`, `admin-seat-view-focus`, `admin-community-delete-dialog`, `admin-user-delete-dialog`, `admin-stats-unknown`, `admin-shell-copy` |
| 응답을 10초 넘게 붙잡아 Cypress 한도에 걸린다 | `admin-place-delete-dialog`, `stadium-state-responsive-visual`, `mate-selling-capability` |
| 토큰 재발급 요청 수가 1이어야 하는데 0이다 | `oauth-email-confirm-*` 5개 |
| 스펙이 디자인 결함을 보고한다 | `admin-game-status-read`(읽기 실패를 정상 빈 상태로 표시), `qa-legal-pages-large-text`(200% 글자에서 목록 들여쓰기 2배), `mate-manage-delete-entry`(삭제 버튼이 가려짐), `dm-inbox-visual-acceptance`(머리말에 가려짐) |

관리자 화면 결함을 고친 뒤 위 8개를 다시 돌렸다. 6개는 통과했고, `admin-shell-copy`와 `admin-seat-view-focus`가 실제 디자인 결함을 보고했다. 결과는 §14에 있다.

## 14. 관리자 스펙 8개 복구 (2026-12-22)

### 14-1. 고친 결함

| 화면 | 결함 | 수정 |
|---|---|---|
| 데스크톱의 공용 대화상자 | 챗봇 버튼(z-index 9999)이 모든 대화상자(80 이상) 위에 떠서 버튼을 가렸다. 좌석 사진 상세에서 "티켓 이미지"와 "부적절 이미지"의 오른쪽을 누르면 챗봇이 열렸다 | 70으로 내렸다. 상단 바(60)보다 위, 공용 대화상자보다 아래다. 열린 챗봇 창은 그대로 맨 위다 |
| 신고 상세 | 위 문제를 피하려고 데스크톱에서 버튼 오른쪽을 96px 비워 두었다 | 원인이 없어져 여백을 뺐다 |
| 관리자 메뉴 | 320px·200% 글자에서 "스토브리그"와 "클라이언트 에러"가 단어 중간에서 끊겼다. 옆 여백과 아이콘 간격이 rem이라 글자와 함께 두 배가 됐다 | px로 고정했다. 보통 글자에서는 크기가 같다 |

z-index 50을 쓰는 오래된 창(응원 글쓰기, 마이페이지 일부, 구장 좌석도 시트)은 여전히 상단 바(60)와 챗봇 버튼보다 아래다. 이번 수정으로 나빠지지는 않았고, 확인하지 않은 채 남겼다.

### 14-2. 측정 방법

`cy.press`를 쓰는 스펙은 한 파일의 첫 테스트만 빠르고 두 번째부터 Tab 한 번에 약 4.5초씩 걸린다(6초 → 68초). 측정할 때는 저장소 밖 사본에서 칸마다 파일을 나눠 칸당 약 10초로 줄였다. 4코어에서 5개를 함께 돌리면 첫 요청이 10초를 넘겨 거짓 실패가 나므로 3개까지만 함께 돌린다.

### 14-3. 매트릭스 측정 (168 → 36칸)

고친 빌드는 168칸을 모두 통과했다. 여기에 결함을 심어 다시 빌드했다.

- A: 챗봇 버튼과 메뉴 여백을 수정 전으로 되돌림, 휴대폰 통계 숫자가 줄바꿈하지 않음
- B: 휴대폰 하단 탭바가 대화상자 위로 올라옴, 데스크톱 통계 숫자와 메뉴 폭 넘침
- C: 밝은 테마에서만 대화상자가 흰 바탕이 됨
- D: 닫은 뒤 초점이 돌아오지 않음, 메뉴가 초점 테두리를 자름, 통계 오류 문구가 잘림
- E: Tab이 대화상자 밖으로 나감, 머리말을 스크롤할 수 없음, Escape가 부모 창까지 닫음
- F: 데스크톱 버튼이 44px 미만, 슈퍼 관리자 전용 열이 행 버튼을 가림
- G(대조군): 모서리와 그림자만 바꿈

| 스펙 | A | B | C | D | E | F | G(대조군) |
|---|---|---|---|---|---|---|---|
| admin-report-focus | 2/12 | 8/12 | - | 12/12 | 12/12 | - | 0/12 |
| admin-report-reverse-focus | 2/12 | 8/12 | - | 12/12 | 12/12 | - | 0/12 |
| admin-report-nested-confirm | 0/12 | 0/12 | 6/12 | 12/12 | 12/12 | 2/12 | 0/12 |
| admin-seat-view-focus | 2/12 | 8/12 | - | 12/12 | 12/12 | - | 0/12 |
| admin-community-delete-dialog | 0/24 | 4/24 | 12/24 | 24/24 | 24/24 | 4/24 | 0/24 |
| admin-user-delete-dialog | 0/24 | 0/24 | 12/24 | 24/24 | 24/24 | 14/24 | 0/24 |
| admin-stats-unknown | 8/12 | 4/12 | - | 12/12 | 0/12 | - | 0/12 |
| admin-shell-copy | 8/12 | 4/12 | - | 12/12 | 0/12 | - | 0/12 |

`-`는 그 결함이 건드리지 않는 화면이라 돌리지 않았다. 신고 스펙 3개와 좌석 스펙은 측정한 화면이 역할을 읽지 않아 일반 관리자 12칸만 돌렸다. A에는 대화상자 높이 제한을 없애는 변경도 넣었지만 내용이 844px 안에 들어가 넘치지 않았다. 결함으로 세지 않는다.

- 390px는 320px가 놓친 것을 하나도 잡지 못했다.
- 챗봇 버튼 결함과 44px 미만 버튼은 1280px·16px 칸이 있어야 잡힌다(신고 2개, 좌석, 중첩 확인 창). 데스크톱 칸을 빼면 놓친다.
- C는 밝은 테마만 잡는다. 테마를 칸마다 번갈아 쓰면 밝은 칸이 둘 남아 놓치지 않는다. 게시글과 메이트는 창이 달라 각각 4칸을 남긴다.
- 유저 삭제는 일반 관리자가 잡은 것을 슈퍼 관리자가 모두 잡고, F의 전용 열은 슈퍼 관리자만 잡는다. 그래서 슈퍼 관리자 4칸을 남겼다.

줄인 매트릭스에 A-F를 다시 심은 결과, 전체 칸이 잡았던 스펙·결함 쌍 31개를 31/31 다시 잡았다. 재탐지는 main의 상단 바 수정(#189)을 합친 코드로 했다. 대조군 오탐은 0/120이다.

### 14-4. CI 편입

새 작업 `recovered-admin-e2e`가 프로덕션 빌드로 8개를 돌린다. CI와 같은 명령을 로컬에서 돌려 36/36 통과, 빌드까지 약 16분 걸렸다(한도 45분).

### 14-5. 다음 묶음

디자인 결함을 보고한 4개와 응답 지연 3개를 복구했다. 결과는 §15에 있다.

## 15. 읽기 상태·200% 글자 스펙 7개 복구 (2026-12-22)

### 15-1. 고친 결함

수정 전 코드에서는 96칸 중 64칸이 실패했다. 앞의 실패를 고치자 뒤에 가려 있던 결함이 더 나왔다. 아래는 모두 스크린샷이나 측정값으로 확인했다.

| 화면 | 결함 | 수정 |
|---|---|---|
| 관리자 경기 상태 | 추천 날짜를 읽지 못해도 "추천할 이상 날짜가 없습니다."가 함께 떴다. 정제 티켓 이력의 읽기 오류(403 포함)는 어디에도 보이지 않았다 | 실패하면 빈 상태 문구를 숨기고, 티켓 오류를 패널 위에 표시한다 |
| 관리자 경기 상태 | 데스크톱 버튼과 날짜 입력이 36~42px였다 | 44px 이상으로 올렸다 |
| 구장 장소 삭제·추가·수정 | 창을 불러오는 동안 초점이 뒤 화면에 남고, 뒤 화면이 스크롤되고, Escape나 버튼으로 닫을 수 없었다 | 로딩 창도 공용 대화상자(`PlainDialog`)로 바꿨다 |
| 약관·개인정보 | 320px·200% 글자에서 목록 들여쓰기와 본문 여백이 두 배가 되어 글이 들어갈 폭이 161px만 남았다. 들여쓰기는 #166의 토큰 교체로 되살아난 결함이다 | 들여쓰기 24px, 옆 여백 12px로 고정했다. 보통 글자에서는 크기가 같다 |
| 같이가요 관리 | 200% 글자의 휴대폰에서 화면에 붙은 "관리 요약" 카드가 "파티 삭제"를 가렸다 | 글자에 비해 폭이 좁으면 붙이지 않는다 |
| 같이가요 관리 | 데스크톱에서 "지금 먼저 할 일" 카드가 화면에 붙어 바로 아래 "파티 수정·삭제" 카드를 덮었다 | 붙이지 않는다 |
| 티켓 구매 신청 | 신청이 막혀 있는데 "현재 상태"는 "구매 신청 가능"이었다 | 막힌 동안 "결제 준비 중"으로 표시한다 |
| 티켓 구매 신청 | 320px·200% 글자에서 신청 버튼 문구가 단어 중간에서 끊기고 정보 칸의 글이 잘렸다 | 단어 단위로 줄을 바꾸고, 좁으면 한 열로 놓는다 |
| 구장 가이드 | 320px·200% 글자에서 장소 검색창에 돋보기만 남았고, 돋보기를 누르면 입력이 되지 않았다 | 정렬 선택을 다음 줄로 내리고 돋보기가 누름을 막지 않게 했다 |

테스트가 틀린 곳:

- `mate-manage-delete-entry`: 글꼴 로더가 `/pretendard-loader.js`로 옮겨져 빼내는 코드가 듣지 않았다.
- `stadium-state-responsive-visual`: 휴대폰 하단 메뉴 이름이 `stadium-mobile-bottom-nav`로 바뀌었다.
- `mate-selling-capability`: 안내 문구 세 개가 #137에서 바뀌었고, 그때 생긴 본인인증 조회를 가로채지 않았다.
- `dm-inbox-visual-acceptance`: Cypress의 `scrollIntoView()`는 `scroll-padding`을 따르지 않아 줄을 상단 바 아래에 놓는다. 브라우저 기본 스크롤로 바꿨다.
- `admin-place-delete-dialog`: 응답을 붙잡는 동안 Tab을 여러 번 눌러 Cypress의 10초 한도를 넘긴다. 이 스펙만 한도를 60초로 늘렸다.

단언은 빼거나 느슨하게 하지 않았다.

### 15-2. 매트릭스 측정 (96 → 35칸)

고친 빌드는 96칸을 모두 통과했다. 여기에 결함을 심어 다시 빌드했다.

- A: 15-1의 결함 일부를 되돌림. 창을 닫은 뒤 초점이 돌아오지 않음, 장소 목록 재시도 버튼 32px
- B: 휴대폰에서 폭 넘침, 단어 끊김, 36px 버튼
- C: 데스크톱에서 폭 넘침, 32px 입력, 누를 수 없는 버튼
- D: 어두운 테마에서만 넘침·잘림, 밝은 테마에서만 삭제 창이 흰 바탕
- E: 휴대폰 하단 메뉴가 화면 절반을 덮음, 200% 글자에서 제목 넘침, Tab이 창 밖으로 나감
- F: 한 상태나 한 폭에서만 나는 결함. 이용약관만 넘침, 쪽지 빈 상태만 넘침, 768~1023px에서 삭제 버튼이 사라짐, 데스크톱 신청 버튼 34px
- K(대조군): 모서리, 색, 줄 간격만 바꿈

| 스펙 | A | B | C | D | E | F | K(대조군) |
|---|---|---|---|---|---|---|---|
| admin-game-status-read | 12/12 | 8/12 | 2/12 | 8/12 | 8/12 | - | 0/12 |
| admin-place-delete-dialog | 12/12 | 8/12 | 2/12 | 6/12 | 12/12 | - | 0/12 |
| qa-legal-pages-large-text | 8/24 | 16/24 | 8/24 | 12/24 | 1/24 | 12/24 | 0/24 |
| mate-manage-delete-entry | 3/8 | 4/8 | 2/8 | 3/8 | 0/8 | 1/8 | 0/8 |
| dm-inbox-visual-acceptance | 4/16 | 4/16 | 4/16 | 8/16 | 7/16 | 8/16 | 1/16 |
| stadium-state-responsive | 8/12 | 8/12 | 4/12 | 6/12 | 8/12 | - | 0/12 |
| mate-selling-capability | 12/12 | 4/12 | 0/12 | 0/12 | 0/12 | 4/12 | 0/12 |

- `-`는 그 결함이 건드리지 않는 화면이라 돌리지 않았다.
- 대조군의 1칸은 쪽지 빈 상태의 안내 문구 검사다. 15-1에 적은 Cypress 스크롤 문제가 이 검사에도 남아 있었다. 고친 뒤 줄인 매트릭스에서는 0/35다.
- 390px는 320px가 놓친 것을 하나도 잡지 못했다. 테마는 칸마다 번갈아 쓴다.
- 약관과 개인정보는 파일이 달라 각각 4칸을 남겼다. F는 이용약관 칸만 잡는다.
- `mate-manage-delete-entry`는 상태마다 확인하는 내용이 달라 5칸을 남겼다. 1023px 칸은 F를 혼자 잡는다.

줄인 매트릭스에 A-F를 다시 심은 결과, 전체 칸이 잡았던 스펙·결함 쌍 35개를 35/35 다시 잡았다. 재탐지할 때 F에 결함 두 개를 더했다. 데스크톱에서 붙는 카드(15-1)와 승인된 참여자가 있어도 삭제 창이 열리는 결함이다. 앞의 것은 1024px 칸이, 뒤의 것은 390px 승인 칸이 잡았다. 붙는 카드 결함은 전체 96칸이 통과한 뒤 칸을 줄이면서 드러났다. 앞 테스트가 없으면 스크롤 위치가 달라지기 때문이다.

약관 스펙의 E는 파일에서 개인정보를 처음 여는 칸만 잡는다. 하단 메뉴가 아주 높을 때 푸터가 아직 없으면 마지막 줄을 올릴 자리가 모자라서다. 이 쌍은 칸의 순서에 기대므로 약한 증거다.

### 15-3. CI 편입

새 작업 `recovered-state-e2e`가 프로덕션 빌드로 7개를 돌린다. CI와 같은 명령을 로컬에서 돌려 35/35 통과, 빌드까지 약 7분 걸렸다(한도 45분).

### 15-4. 남은 것

- §13-5의 표에 남아 있던 19개는 §16에서 복구했다.
- 티켓 구매 신청의 아래쪽 카드가 320px·200% 글자에서 화면을 가리던 문제는 PR 195에서 고정을 풀어 고쳤다.

## 16. 404·이메일 확인·화면 격리 스펙 19개 복구 (2026-12-23)

§13-5의 표에 남아 있던 스펙이다. 이것으로 그 표의 스펙은 모두 CI에 있다.

### 16-1. 원인

앱 결함은 1건이다.

| 화면 | 결함 | 수정 |
|---|---|---|
| 공용 버튼(`.bf`) | `overflow-wrap: anywhere`만 있어 한국어 문구가 단어 중간에서 끊겼다. 390px·200% 글자의 이메일 확인 화면에서 "로그인으로 돌아/가기"로 드러났다 | `word-break: keep-all`을 더했다. 버튼보다 긴 단어는 여전히 접힌다 |

나머지는 테스트가 틀렸다.

- `oauth-email-confirm-*` 5개: 토큰 재발급 요청 1번을 기대했다. 이 화면은 주소에서 토큰을 지우기 전에 세션을 확인하지 않도록 일부러 제외돼 있고, 유닛 테스트가 이를 지킨다. 기대값을 0으로 바꿨다.
- `not-found-*` 8개: 작성자 컴퓨터의 포트(5214)를 요구했다. 다른 스펙처럼 `127.0.0.1`인지만 확인한다.
- `not-found-short-keyboard`: Chromium은 `scrollIntoView()`를 부른 요소부터 다음 Tab을 시작한다. 직전에 "이전 페이지로" 버튼을 스크롤해서 Tab이 앱 밖으로 나갔다. 시작점을 페이지 맨 위로 되돌린다.
- `plan-a-viewer-cache-screen`: 403 프로필의 문구가 옛것이었다. 지금 문구는 `public-profile-refetch-design`도 확인한다.
- 개발 서버용 나머지 5개는 고치지 않아도 통과했다. CI가 돌리지 않았을 뿐이다.

결함을 심어 보니 통과만 하고 지키지 못하는 단언이 있어 강화했다.

- `oauth-email-confirm-*`: 머리말이 화면 오른쪽에서 잘려도 통과했다. 잘림 단언을 더했다.
- `cheer-composer-lifecycle`: 늦은 응답이 반영되기 전에 확인을 끝냈고, 두 테스트는 응답을 화면이 바뀌기 전에 보냈다. 화면이 바뀐 뒤 응답을 보내고, 반영될 시간을 준 다음 확인한다. 보호 장치를 모두 없앤 결함(V)을 잡은 테스트가 0개에서 3개가 됐다.
- `diary-session-isolation`: 마지막 확인 전에 같은 시간을 준다.
- `cheer-linked-content-navigation`: 테스트가 이동을 먼저 막아서 앱이 링크를 취소해도 통과했다. 앱이 취소했는지 따로 확인한다.

### 16-2. 매트릭스 측정 (152 → 33칸)

404와 이메일 확인 화면에 결함을 심어 프로덕션 빌드로 쟀다.

- A: 단어 중간 줄바꿈. B: 줄바꿈 금지로 넘침. C: 데스크톱에서만 36px 버튼. D: 어두운 테마에서만 36px 버튼
- E: 버튼이 Tab 순서에서 빠짐, 휴대폰에서 완료 상태가 넘침. F: "이전 페이지로"가 항상 약관으로 감, 토큰이 주소에 있을 때 세션 확인
- G: 키보드로 눌러도 반응 없음. H: 홈 버튼을 포인터로 누를 수 없음, 확인 요청이 두 번 나감
- K(대조군): 모서리, 색, 여백만 바꿈

| 스펙 | A | B | C | D | E | F | G | H | K(대조군) |
|---|---|---|---|---|---|---|---|---|---|
| not-found-short-copy | 10/16 | 4/16 | 4/16 | 8/16 | 16/16 | 0/16 | 0/16 | 16/16 | 0/16 |
| not-found-short-copy-390 | 4/4 | 2/4 | 0/4 | 2/4 | 4/4 | 0/4 | 0/4 | 4/4 | 0/4 |
| not-found-short-enter, -focused | 4/12 | 2/12 | 4/12 | 6/12 | 12/12 | 0/12 | 12/12 | 12/12 | 0/12 |
| not-found-short-keyboard, -pointer | 4/12 | 2/12 | 4/12 | 6/12 | 12/12 | 0/12 | 0/12 | 12/12 | 0/12 |
| not-found-short-privacy-enter | 4/12 | 2/12 | 4/12 | 6/12 | 12/12 | 12/12 | 12/12 | 12/12 | 0/12 |
| not-found-static-synthetic | 8/12 | 4/12 | 4/12 | 6/12 | 12/12 | 0/12 | 0/12 | 12/12 | 0/12 |
| oauth-email-confirm-copy-regression | 2/12 | 0/12 | 4/12 | 6/12 | 0/12 | 12/12 | 0/12 | 12/12 | 0/12 |
| oauth-email-confirm-enter-*, -keyboard | 0/12 | 0/12 | 4/12 | 6/12 | 12/12 | 12/12 | 12/12 | 12/12 | 0/12 |
| oauth-email-confirm-retry | 0/12 | 0/12 | 4/12 | 6/12 | 0/12 | 12/12 | 0/12 | 12/12 | 0/12 |

- 한 줄에 스펙이 둘 이상이면 각각의 값이 같다.
- 이메일 확인의 B는 잘림 단언을 더하기 전 값이다. E의 완료 상태 넘침은 이 표를 잴 때 스타일이 덮여 듣지 않았다. 둘 다 고쳐서 줄인 매트릭스에서 다시 쟀다.
- 이메일 확인 화면의 A는 390px·200% 글자에서만 드러난다. 그래서 문구 스펙에는 390px 칸을 남겼다.
- 640px 칸은 A-H에서 혼자 잡은 것이 없지만, 버튼이 옆으로 놓이는 구간이라 남겼다.

줄인 33칸은 전체 칸이 잡은 스펙·결함 쌍 78개를 78/78 다시 잡았고, 대조군은 0/33이다. 새로 잡은 쌍이 20개다. 잘림 단언이 B를 5개 스펙에서, 고친 E를 2개 스펙에서 잡았다. 나머지 13개는 새로 심은 I(640~1023px에서만 작은 버튼, 밝은 테마에서만 작거나 누를 수 없는 버튼)이고 13개 스펙이 모두 잡았다. I는 줄인 매트릭스에서만 쟀다.

개발 서버용 6개(40칸)는 칸마다 확인하는 동작이 달라 줄이지 않았다.

| 넣은 결함 | 잡은 칸 |
|---|---|
| P: 사용자별 캐시 구분과 정리를 없앰 | plan-a 15/15, diary-session 1/1 |
| Q: 늦은 응답 보호를 한 겹만 없앰 | linked-entry 2/8 |
| V: 늦은 응답 보호를 모두 없앰, 카드 안 링크가 카드 이동과 겹침 | composer 3/7(강화 전 0/7), linked-content 1/1, linked-entry 4/8 |
| W: 임시 글이 남음, 삭제 버튼이 동작하지 않음, 잘못된 링크 주소 | composer 1/7, linked-content 1/1, linked-entry 2/8 |
| R: Escape 한 번에 모든 대화상자가 닫힘 | plain-dialog 6/8 |
| T: 옛 닫기 함수를 부름, 같은 대상을 다시 조회함 | plain-dialog 8/8, composer 1/7 |
| U: 대화상자 잠금을 한 번만 얻음 | plain-dialog 4/8 |
| Z: 앞 사용자의 일기 폼이 남음 | diary-session 1/1 |
| M: 프로필·팔로우·게시글 캐시를 사용자끼리 공유 | plan-a 6/15 |
| N: 메이트 캐시를 사용자끼리 공유 | plan-a 4/15 |
| O: 사용자 구분 없이 저장된 옛 초안을 로그인 때 지우지 않음 | diary-session 1/1 |
| S: 카드 안 파티 링크를 눌러도 동작하지 않음 | linked-content 1/1(강화 전 0/1) |
| L(대조군): 배경 농도와 모서리만 바꿈 | 0/40 |

여섯 스펙 모두 실제 결함을 3종 이상 잡았고 대조군에서는 통과했다.

일기의 좌석 초안에 심은 X(저장소를 사용자별로 나누지 않음), Y(초안을 지우지 않음), J(X에 더해 초안 주인도 확인하지 않음)는 잡히지 않았다. 폼 비우기, 주인 확인, 로그인 때의 정리가 겹쳐 있어 하나만 없애서는 화면에 나타나지 않는다.

### 16-3. CI 편입

`recovered-state-e2e`에 19개를 더했다. 프로덕션 빌드로 13개, 이어서 개발 서버로 6개를 돌린다. CI와 같은 명령을 로컬에서 돌려 기존 7개를 포함한 108개 테스트가 모두 통과했고, 12분 24초 걸렸다.

### 16-4. 다음 묶음

§13-5의 "이미 통과해 CI에 넣기만 하면 되는 후보" 95개. 그중 관리자 스펙 7개를 §17에서 복구했다.

## 17. 관리자 읽기 상태·대화상자 스펙 7개 복구 (2026-12-23)

§13-5의 "이미 통과하는 후보" 95개 가운데 첫 묶음이다. 통과하던 스펙에서도 앱 결함이 나왔다.

### 17-1. 고친 결함

| 화면 | 결함 | 수정 |
|---|---|---|
| 클라이언트 에러 | 서버가 503을 줘도 "조건에 맞는 이벤트가 없습니다", "총 0건"으로 표시했다 | 읽기별로 오류를 나눠 불러오지 못했다고 알린다 |
| 클라이언트 에러 | 이벤트 상세를 다시 읽어 성공해도 이전 오류 알림이 남았다 | 상세를 열거나 새로 고치면 지운다 |
| 클라이언트 에러 | 데스크톱에서 버튼 4종이 40~42px였다 | 44px로 맞췄다 |
| 게시글·메이트 목록 | 유저 응답이 늦게 오면 목록을 한 번 더 요청해, 오류 문구와 "읽는 중" 상태가 함께 나타났다 | 목록마다 효과를 나눴다 |

스펙도 고쳤다.

- `admin-client-errors-states`: 위 결함을 JSON 파일에 적기만 하고 통과했다. 이제 단언한다.
- `admin-community-states`: 목록 요청 수를 세지 않았다. 유저 응답을 늦추고, 열 때마다 요청이 한 번인지 확인한다. 이 결함은 측정 중 상관없는 변형에서 2칸이 불규칙하게 실패해 드러났다.
- `admin-offseason-read-states`: 컨트롤의 크기만 보고 가려졌는지는 보지 않았다. 가운데를 누를 수 있는지 확인한다.
- `admin-menu-keyboard`, `admin-users-states`, `admin-role-dialog`, `admin-dark-only-theme`: 칸만 줄였다.

### 17-2. 매트릭스 측정 (112 → 22칸)

결함을 심어 프로덕션 빌드로 쟀다. 측정은 칸을 파일로 나눈 사본에서 했고(§14-2), 재탐지는 저장소의 스펙 그대로 했다.

- A: 휴대폰에서 문구가 넘치거나 단어가 끊김, 로딩 아이콘이 찌그러짐. B: 데스크톱에서만 36px 버튼, 흰 배경
- C: 밝은 테마 설정에서만 흰 배경과 36px 버튼. D: 실패나 대기를 정상 빈 목록으로 표시, 초점이 돌아오지 않음, 관리자 화면의 어두운 테마가 빠짐
- E: 첫 응답에 로딩이 끝남, 실패하면 기존 목록이 사라짐, 오류 알림이 남음, 초점만 옮겨도 탭이 바뀜
- F: 슈퍼 관리자 전용 선택 상자가 30px, 메뉴 하나가 Tab 순서에서 빠짐, Escape로 닫히지 않음
- G: 휴대폰 화면 아래쪽 절반을 투명한 층이 덮음. H: 버튼이 2.5rem(보통 글자에서만 40px). M: 목록을 두 번 요청
- K(대조군): 모서리, 그림자, 여백만 바꿈

| 스펙 | A | B | C | D | E | F | G | H | K(대조군) |
|---|---|---|---|---|---|---|---|---|---|
| admin-client-errors-states | 8/12 | 4/12 | 6/12 | 12/12 | 12/12 | 12/12 | 8/12 | 6/12 | 0/12 |
| admin-community-states | 0/24 | 8/24 | 12/24 | 24/24 | 24/24 | 0/24 | 16/24 | 12/24 | 0/24 |
| admin-dark-only-theme | 0/4 | ※ | 2/4 | 4/4 | 0/4 | 0/4 | 0/4 | 0/4 | 0/4 |
| admin-menu-keyboard | 0/24 | 8/24 | 12/24 | 24/24 | 24/24 | 24/24 | 16/24 | 12/24 | 0/24 |
| admin-offseason-read-states | 8/12 | 4/12 | 6/12 | 12/12 | 12/12 | 0/12 | 0/12 | 6/12 | 0/12 |
| admin-role-dialog | ※ | 4/12 | 6/12 | 12/12 | 0/12 | 12/12 | 8/12 | 6/12 | 0/12 |
| admin-users-states | ※ | 8/24 | 12/24 | 24/24 | 0/24 | 12/24 | 16/24 | 12/24 | 0/24 |

- ※는 심은 스타일이 앱 스타일에 밀리거나 너무 약해 화면이 망가지지 않은 칸이다. 고쳐서 줄인 매트릭스에서 다시 쟀다.
- 커뮤니티의 A와 F에서 1칸씩 실패했지만 결함 탐지가 아니라 위의 중복 요청이라 0으로 적었다.
- 스토브리그의 G는 단언을 더하기 전 값이다.
- C는 밝은 칸만, B는 데스크톱만, H는 16px만, F의 선택 상자는 슈퍼 관리자만 잡는다. 390px나 320px 한쪽, 32px, 어두운 테마, 일반 관리자에서만 잡힌 결함은 없다.
- 그래서 1280/16/밝음과 390/16/밝음(역할 창은 320/16/밝음)을 남기고, 320/32/어두움 한 칸으로 나머지 조건을 묶었다. 게시글과 메이트는 패널이 달라 나눠 남겼고, 스토브리그의 1280/32는 큰 글자의 필터 줄 배치를 혼자 확인해 남겼다. `admin-dark-only-theme`는 밝은 2칸이다.

줄인 22칸은 전체 칸이 잡은 스펙·결함 쌍 41개를 41/41 다시 잡았고, 대조군은 0/22다. 새로 잡은 쌍이 5개다. 다시 심은 A(역할 창 2/3, 유저 2/3)와 B(다크 테마 1/2), 단언을 더한 스토브리그의 G(2/4), 커뮤니티의 M(4/4)이다.

잡히지 않은 것도 있다. E에 함께 넣은 "본인 삭제 허용"은 역할 검사가 한 번 더 막아 화면에 나타나지 않는다. 역할 창을 닫은 뒤의 스크롤 보정을 없앤 것도 잡히지 않았다. 스펙의 흐름에서는 버튼이 머리말에 가려지지 않아 보정이 필요 없기 때문이다.

### 17-3. CI 편입

`recovered-admin-e2e`에 7개를 더했다. CI와 같은 명령을 로컬에서 돌려 기존 8개를 포함한 58개 테스트가 모두 통과했고, 빌드까지 21분 9초 걸렸다(유닛 테스트 등과 함께 돌린 시간, 한도 45분).

### 17-4. 남은 것

- 후보 88개가 남았다. 다음 8개는 §18에서 다뤘다.
- `mypage-mate-history-states-design`도 결함을 파일에 적기만 하는 항목이 있다(`pendingStateFindings`). 그 묶음에서 확인한다.

## 18. 인증·장애·응원 스펙 8개 복구 (2026-12-25)

남은 후보 88개 가운데 두 번째 묶음이다.

### 18-1. 고친 결함

| 화면 | 결함 | 수정 |
|---|---|---|
| 공개 레이아웃(응원, 프로필, 구장, 메이트 목록 등) | 알림을 그리는 `Toaster`가 없었다. 글을 고친 뒤의 "수정되었습니다"가 상세 화면으로 넘어가며 사라지고, 좋아요·리포스트 실패 알림은 아예 나오지 않았다 | `Layout`이 공개 화면에도 올린다. 자체 `Toaster`가 있는 전력분석실은 제외한다 |
| 응원 목록 | 리포스트 메뉴가 다음 글 카드 밑에 깔려 "인용하기"를 누를 수 없었다(1280px). 가상 목록의 행마다 `transform`이 있어 메뉴의 `z-index`가 행 밖으로 나가지 못했다 | 메뉴가 열린 행을 위로 올린다 |

두 결함 모두 테스트가 가리고 있었다. 리포스트 테스트는 `click({ force: true })`를 썼고, 글 수정 테스트는 요청 주소만 봤다.

스펙도 고쳤다.

- 인증 세 스펙: 테마 클래스를 테스트가 직접 붙이고 그 클래스를 확인했다. 이제 앱이 적용하게 두고, 인증 화면과 복구 화면은 폼 배경의 밝기도 본다.
- `auth-page-visual-acceptance`, `auth-recovery-large-text-visual`: `.auth-shell`이 `overflow: hidden`이라 폼이 잘려도 문서 너비는 그대로였다. 잘린 컨트롤을 직접 찾는다(`cypress/support/clippedControls.ts`).
- `badge`: 같은 이유로 배지가 패널 안에 있는지 확인한다. 강제 클릭을 없앴다.
- `chaos-auth-session`: 앱에 없는 `role="alertdialog"`가 없다고 확인하고 있었다. 실제 로그인 창을 본다. 재발급 횟수는 두 요청이 모두 재시도된 뒤에 센다.
- `chaos-backend-errors`: 오류 문구가 뜬 뒤에 원문 노출을 확인한다. Cypress 16은 `<option>`을 보이지 않는 요소로 다뤄, 선택 상자와 선택된 항목을 확인하게 바꿨다.
- `cheer-api-outage-fallback`: "다시 시도"가 실제로 다시 요청하는지 확인한다.
- `cheer-board`: 수정·삭제·북마크·리포스트의 결과를 화면에서 확인한다. 인기 탭은 옆 패널의 같은 글 때문에 탭이 고장 나도 통과해, 목록 카드에서 확인한다.

### 18-2. 매트릭스 측정 (87 → 50칸)

결함을 심어 프로덕션 빌드로 쟀다. 빌드마다 스펙별로 다른 결함을 하나씩 넣었다.

- A: 휴대폰에서 폼이 넓어 잘림, 대기 중에도 제출 가능, 로그인 뒤 다른 화면으로 이동, 배지 36px, 세션 만료 가드 제거, 5xx 원문 노출, 오류를 빈 목록으로 표시, 새 글이 목록에 없음
- B: 큰 글자에서 가입 버튼 줄바꿈, 버튼 36px, 옛 프로필 주소 이동 오류, 자물쇠 없음, 401 뒤 재발급 안 함, 오류인데 선택 상자 사용 가능, 다시 시도 무반응, 좋아요 상태 미반영
- C: 어두운 테마에서 흰 폼, 오류 문구 숨김, 재발급 중복, 429 원문 노출, 오류 화면에서 렌더 실패, 지운 글이 남음
- D: 데스크톱에서 설명이 한 줄로 잘림, 로그인 오류 사유 유실, 배지 수 고정, 로그인 창이 뜨지 않음, 구장 이름 대신 ID, 북마크 상태 미반영
- E: 긴 폼의 아래쪽이 잘림, 같은 식별자 중복, 관리자 확인 전에 이동, 배지 설명 줄 제한 없음, 수정 뒤 이동하지 않음
- F: 휴대폰·어두운 테마에서만 폼이 넓음, 배지 줄이 넘침, 리포스트 상태 미반영, 공개 화면의 알림 제거(§18-1)
- G: 밝은 테마의 큰 글자에서만 버튼이 잘림, 잠긴 배지 표시 없음, 리포스트 메뉴가 가려짐(§18-1)
- N: 데스크톱에서 폼이 넓어 잘림, 소셜 버튼 글자 깨짐, 하단 탭바가 빈 상태를 덮음, 만료 이벤트 중복, 아바타 36px, 인기 탭이 일반 목록을 부름
- K(대조군): 모서리, 선 굵기, 간격만 바꿈

| 스펙 | A | B | C | D | E | F | G | N | K(대조군) |
|---|---|---|---|---|---|---|---|---|---|
| auth-page-visual-acceptance | 18/24 | 2/24 | 12/24 | ※ | 20/24 | 9/24 | 3/24 | 8/24 | 0/24 |
| auth-recovery-large-text-visual | 24/24 | 12/24 | 24/24 | 6/24 | 16/24 | 8/24 | 2/24 | 8/24 | 0/24 |
| auth-route-acceptance | 4/10 | 4/10 | ※ | 1/10 | 1/10 | - | - | 2/10 | 0/10 |
| badge | 1/4 | 1/4 | ※ | 1/4 | 1/4 | 1/4 | 1/4 | - | 0/4 |
| chaos-auth-session | ※ | 4/4 | 1/4 | 2/4 | - | - | - | 1/4 | 0/4 |
| chaos-backend-errors | 2/8 | 1/8 | 2/8 | 1/8 | - | - | - | - | 0/8 |
| cheer-api-outage-fallback | 2/2 | 2/2 | 2/2 | - | - | - | - | - | 0/2 |
| cheer-board | 2/11 | 1/11 | 1/11 | 1/11 | 2/11 | 1/11 | 0/11 | 1/11 | 0/11 |

- `-`는 그 스펙에 맞춘 결함을 넣지 않은 칸이다.
- ※는 심은 결함이 화면을 망가뜨리지 못한 칸이다. 인증 화면의 D와 배지의 C는 스타일이 약했고, 같은 종류를 N과 F에서 다시 쟀다. 경로의 C(하단 여백 제거)는 푸터가 이미 여백을 갖고 있어 가려지는 것이 없었고, N에서 탭바를 키워 다시 쟀다. 세션의 A(만료 가드 제거)는 로그아웃이 두 번째 실패를 먼저 막아 이벤트가 한 번만 나간다. N에서 이벤트를 두 번 보내 다시 쟀다.
- 응원의 F는 리포스트 상태만 잡고 알림 제거는 놓쳤고, G는 0칸이었다. 전체 칸에서는 N의 인기 탭도 놓쳤다. 그래서 상세 화면이 뜬 뒤의 알림, 메뉴 항목이 눌리는지, 목록 카드의 인기 글을 확인하는 단언을 더했다.
- 인증 화면은 1440/16/밝음, 390/16/어두움, 320/32/밝음을 남겼다. B와 G는 320/32에서만, F는 어두운 휴대폰에서만, N은 데스크톱에서만 잡힌다.
- 복구 화면은 390/16/어두움, 320/32/밝음, 1280/32/어두움을 남겼다. B는 16px에서만, 재설정의 D는 1280/32에서만 잡힌다.
- 경로는 폭과 테마를 390/어두움, 1440/밝음으로 묶었다. 나머지 스펙은 칸마다 다른 동작을 보므로 줄이지 않았다.

줄인 50칸은 전체 칸이 잡은 스펙·결함 쌍 44개를 44/44 다시 잡았고, 대조군은 0/50이다. 응원의 G를 새로 잡아 45개가 됐다. 측정한 뒤 main의 로그인 화면 변경을 합쳤고, 그 상태에서도 50칸이 모두 통과한다. 결함은 합치기 전 빌드로 쟀다.

### 18-3. CI 편입

`recovered-state-e2e`의 프로덕션 빌드 쪽에 8개를 더했다. 로컬에서는 3개씩 나눠 돌려 약 2분이 걸렸다.

### 18-4. 남은 것

- 후보 80개가 남았다.
- 휴대폰에서 화면 아래쪽 글의 리포스트 메뉴를 열면 "인용하기"가 하단 탭바에 가려진다. 스크롤하면 누를 수 있다. 메뉴를 위로 여는 동작이 필요해 이번에는 고치지 않았다.

## 19. 응원 상세·수정·목록 스펙 8개 복구 (2026-12-25)

남은 후보 80개 가운데 세 번째 묶음이다. 8개 모두 고치지 않은 상태에서도 통과했다. 결함은 화면 캡처와 코드를 직접 보고 찾았다.

### 19-1. 고친 결함

| 화면 | 결함 | 수정 |
|---|---|---|
| 응원 목록 | 다음 페이지를 못 불러오면 이미 불러온 글이 모두 사라지고 오류 화면만 남았다. 같은 요청도 멈추지 않고 되풀이했다 | 불러온 글을 남기고 목록 끝에 "다시 시도"를 둔다. 실패한 뒤에는 자동으로 요청하지 않는다 |
| 공개 프로필 글 목록 | 다음 페이지를 못 불러오면 이미 불러온 글이 모두 사라졌다 | 같은 방식으로 고쳤다 |
| 응원글 수정 | 없는 글의 주소를 열면 재시도를 세 번 하느라 8초 넘게 지나서야 안내가 나왔다. `retry: undefined`를 넘기면 앱 기본값(1회) 대신 라이브러리 기본값(3회)이 쓰인다 | 재시도하지 않고 바로 안내한다. 값을 주지 않으면 앱 기본값을 쓴다 |
| 응원글 수정 권한 안내 | 320px·글자 200%에서 글자가 한 자씩 세로로 떨어졌다 | 좁은 화면의 여백을 줄이고 단어 단위로 줄을 바꾼다 |
| 응원글 검색 | 지우기 X가 두 개 나왔다 | 브라우저 기본 X를 끈다 |
| 응원 목록 오류 화면 | 어두운 테마에서 "다시 시도" 버튼의 모양이 배경과 구분되지 않았다(명암비 1.00:1) | 테두리를 둔다 |
| 응원 상세 | 작성 시각이 "9 / 일"처럼 단어 중간에서 줄바꿈됐다 | 단어 단위로 줄을 바꾼다 |

스펙도 고쳤다. 7건 모두 수정을 되돌리면 실패하는 단언이 있다.

- `cheer-detail-visual-acceptance`: 한 테스트가 네 화면을 돌아 첫 실패에서 멈췄다. 화면마다 나눴다. 글 카드의 밝기, 잘린 컨트롤, 버튼 크기 44px, 날짜 줄바꿈을 본다.
- `cheer-edit-visual-acceptance`: 큰 글자 화면에서만 보던 누름 확인을 모든 칸에서 한다. 잘린 컨트롤도 찾는다.
- `cheer-edit-states-design`: 권한 안내 제목이 한 줄에 네 글자 이상 들어가는지, 없는 글을 한 번만 요청하고 3초 안에 안내하는지 본다. 재시도 대기가 사라져 12칸이 6분에서 1분 남짓으로 줄었다.
- `cheer-guest-states-design`: 오류 화면 버튼의 명암비를 잰다.
- `cheer-mobile-nav`: 브라우저 기본 X를 끄는 규칙이 있는지 본다.
- `cheer-pagination-end-state`: 다음 페이지 실패 테스트를 목록과 프로필에 하나씩 더했다.
- `cheer-visual-audit`: 화면마다 표면 밝기와 잘린 컨트롤을 본다.

### 19-2. 매트릭스 측정 (64 → 29칸)

§18-2와 같은 방식이다. 빌드마다 스펙별로 다른 결함을 넣었다.

- A: 수정 화면 머리글 버튼이 줄바꿈되지 않음, 상세 버튼 36px, 다음 페이지 실패 때 목록이 사라짐(§19-1), 북마크 화면의 돌아가기가 홈으로 감
- B: 이미지 삭제 버튼 32px, 어두운 상세에 흰 카드, 실패한 요청 반복(§19-1), 검색 X 두 개(§19-1), 빈 화면 글쓰기 버튼 32px
- C: 이미지 오류 문구 숨김, 버튼 테두리 제거(§19-1), 어두운 테마에서 흰 실시간 패널, 데스크톱 상세 버튼 넘침, 북마크 화면의 하단 메뉴 없음
- D: 이미지 확인 전에 저장 가능, 오류를 빈 목록으로 표시, 하단 로더가 계속 보임, 휴대폰 상세 버튼 넘침, 프로필 스피너가 계속 보임
- E: 이미지 대체 화면이 라벨에 가려짐, 휴대폰 카드 버튼 줄 넘침, 검색어가 주소에 잘못 들어감
- F: 어두운 휴대폰에서만 입력칸 넘침, 어두운 데스크톱에서만 카드 넘침, 로그인 버튼 32px, 실시간 버튼 넘침
- G: 390px에서만 머리글 넘침, 밝은 휴대폰에서만 카드 넘침, 이미지 재시도 때 고친 글이 사라짐
- H: 큰 글자 오류 문구가 줄바꿈되지 않음, 이미지 실패를 준비 완료로 처리, 하단 메뉴 칸이 좁음, 이미지 대체 화면 높이 0, 프로필 목록이 사라짐(§19-1)
- J: 없는 글을 재시도함(§19-1), 실시간 화면에 글쓰기 칸이 보임, 어두운 로딩 화면이 보이지 않음, 태블릿 글쓰기 버튼 넘침
- L: 권한 안내 글자가 세로로 떨어짐(§19-1), 데스크톱에서만 입력칸 넘침, 가로 태블릿에서만 카드 넘침, 데스크톱에서만 글쓰기 버튼 넘침
- N: 상세 날짜가 단어 중간에서 줄바꿈됨(§19-1)
- K(대조군): 모서리와 간격만 바꿈

| 스펙 | A | B | C | D | E | F | G | H | J | L | K(대조군) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| cheer-detail-visual-acceptance | 4/4 | 2/4 | 2/4 | 2/4 | - | - | - | - | - | - | 0/4 |
| cheer-edit-image-safety | - | 6/12 | 12/12 | 12/12 | - | 2/12 | 12/12 | 12/12 | - | 2/12 | 0/12 |
| cheer-edit-states-design | 4/12 | 6/12 | 12/12 | - | 12/12 | 4/12 | 4/12 | 10/10 | 9/9 | 8/12 | 0/12 |
| cheer-edit-visual-acceptance | 2/6 | - | - | - | - | 2/6 | - | - | - | 2/6 | 0/6 |
| cheer-guest-states-design | - | 6/12 | 12/12 | 12/12 | 4/12 | 7/12 | 4/12 | 12/12 | - | - | 0/12 |
| cheer-mobile-nav | 1/6 | 1/6 | 2/6 | - | 1/6 | - | - | 1/6 | 2/6 | - | 0/6 |
| cheer-pagination-end-state | 1/4 | 1/4 | - | 3/4 | - | - | - | 1/4 | - | - | 0/4 |
| cheer-visual-audit | - | - | 1/8 | - | 2/8 | 2/8 | 1/8 | - | 1/8 | 3/8 | 0/8 |

- `-`는 그 빌드에서 실패한 칸이 없는 스펙이다. 그 스펙이 보는 화면에 결함을 넣지 않았거나, 넣은 결함이 그 화면에 영향을 주지 않는다.
- 수정 상태 스펙의 H와 J는 시간 제한으로 측정이 끊겨 일부 칸만 쟀다. 잰 칸은 모두 결함을 잡았다.
- L은 다른 결함이 먼저 실패해 가려진 데스크톱 결함을 따로 재려고 더했다. L이 없었다면 수정 스펙의 데스크톱 칸을 잘못 뺐을 것이다.
- N은 단언을 더한 뒤 남긴 칸에서만 쟀다. 데스크톱 칸에서 잡힌다.
- 수정 상태는 320/32/어두움, 390/16/밝음, 1280/16/밝음을 남겼다. B와 G는 390/16에서, A와 F는 320/32에서 잡힌다.
- 이미지 안전은 320/32/어두움, 390/16/밝음, 1280/32/밝음을 남겼다. F는 320/32, B는 390/16, L은 1280/32에서만 잡힌다.
- 비회원 목록은 320/32/어두움, 390/16/밝음, 1280/32/어두움을 남겼다. E는 320/32, B와 G는 390/16에서만 잡히고, 1280/32는 어두운 데스크톱 카드 결함을 본다.
- 상세는 휴대폰·어두움과 데스크톱·밝음, 수정 화면은 320/200%·어두움과 1400/밝음을 남겼다. 전체 화면 점검은 검색과 실시간의 겹치는 칸을 하나씩 뺐다.
- 하단 메뉴와 페이지 끝 스펙은 칸마다 다른 동작을 보므로 줄이지 않았다.

줄인 29칸은 심은 스펙·결함 쌍 47개를 47/47 다시 잡았고, 대조군은 0/29다. 재측정은 main을 합친 뒤의 빌드로 했다.

### 19-3. CI 편입

`recovered-state-e2e`의 프로덕션 빌드 쪽에 8개를 더했다. 로컬에서는 3개씩 나눠 돌려 약 1분 40초가 걸렸다.

### 19-4. 남은 것

- 후보 72개가 남았다.
- §18-4의 리포스트 메뉴 문제는 그대로다.

## 20. 일기·메시지·홈 스펙 8개 복구 (2026-12-25)

남은 후보 72개 가운데 네 번째 묶음이다. 7개는 고치지 않은 상태에서도 통과했다. `diary-editor-responsive-visual`만 12칸 모두 실패했는데, 저장 안내 문구가 "다이어리가 작성되었습니다."로 바뀐 것을 스펙이 몰랐다. 문구 변경은 의도된 것이라 스펙을 고쳤다. 화면 결함은 캡처를 직접 보거나 새 단언으로 찾았다.

### 20-1. 고친 결함

| 화면 | 결함 | 수정 |
|---|---|---|
| 일기 작성·보기 | "작성하기"와 "수정하기"가 진한 초록 위의 검은 글자였다(밝은 테마 명암비 1.41:1) | 초록 면의 글자를 배경색으로 바꿨다 |
| 일기 좌석 정보 | 입력칸이 상자 밖으로 나가 잘렸다 | 자리에 맞춰 칸 수를 정한다. 좁으면 한 줄에 하나씩 놓인다 |
| 메시지 대화 | 320px·글자 200%에서 내가 보낸 메시지의 글자 자리가 0px였다 | 자리가 부족하면 삭제 버튼이 말풍선 아래로 내려간다. 큰 글자에서만 안쪽 여백이 줄어든다 |
| 메시지 대화·접근 안내 | 같은 조건에서 보내기 버튼, 안내 제목, 상대 이름, 돌아가기 버튼이 단어 중간에서 끊겼다 | 단어 단위로 줄을 바꾸고, 이름은 자리가 부족하면 프로필 사진 아래로 내려간다 |
| 홈 팀 순위·패널 제목 | 1280px·글자 200%에서 순위 줄이 잘려 팀 이름이 보이지 않았고 패널 제목이 줄어들었다 | 줄 높이를 고정하지 않고, 이름과 제목을 줄이지 않고 줄바꿈한다 |

스펙도 고쳤다. 고친 결함마다 수정을 되돌리면 실패하는 단언이 있다.

- `diary-editor-responsive-visual`: 저장·수정 버튼의 명암비, 좌석 칸과 다른 컨트롤이 카드 안에 있는지 본다.
- `dm-conversation-large-text-visual`, `dm-conversation-visual-acceptance`: 메시지가 말풍선과 대화 영역 안에 들어가는지 본다. 앞의 것은 단어가 끊기는지도 본다.
- `dm-inbox`: 대화를 누르면 주소만 바뀌는지 보던 것을, 실제로 대화가 열리는지까지 본다. 읽지 않음 점과 배지가 보이는지도 확인한다.
- `first-slice-ui`: 온보딩이 떠 있어도 하단 메뉴를 누를 수 있고, "바로 시작"으로 닫히는지 본다. 전에는 온보딩이 화면을 덮어도 통과했다.
- `home-compact-cheer-responsive`: 패널이 화면 안에 있는지, 순위 네 줄에 팀 이름이 다 보이는지 본다.
- `home-error-ux`: 점수가 화면 안에 있는지, 응답을 기다리는 동안에도 오류가 뜨지 않는지 본다. 실패 직후 재시도 억제 테스트는 최근 성공 기록이 없어 억제가 없어도 통과했으므로 그 기록을 더했다.

### 20-2. 매트릭스 측정 (73 → 48칸)

§18-2와 같은 방식이다. 빌드마다 스펙별로 다른 결함을 넣었다.

- A: 승패 버튼이 넓어짐, 기분 버튼이 초점을 따라 스크롤되지 않음, 메시지 돌아가기 버튼이 머리글에 가려짐, 대화가 하나면 빈 화면, 같이가요 로그인 버튼 32px, 홈 응원글 줄이 줄바꿈되지 않음, 연결 경고가 1.5초 만에 뜸
- B: 저장 중에도 저장 버튼이 눌림, 대화 카드가 넘치고 메시지 영역이 낮음, 대화 주소가 틀림, 어두운 테마에서만 홈 응원글이 넓음, 비회원에게 운영자용 안내가 보임
- C: 밝은 테마에서만 사진 칸이 넓음, 어두운 테마에서만 기분 줄이 스크롤되지 않음, 긴 메시지가 줄바꿈되지 않음, 읽지 않음 점 없음, 랜딩 제목 자간이 음수, 순위 팀 이름이 줄어듦
- D: 승패가 선택되지 않음, 기분 버튼이 가장자리에 걸림, 메시지 입력 안내가 버튼과 겹치고 어두운 테마에서 입력칸이 넓음, 메시지 아이콘이 다른 화면으로 감, 본문 아래 여백 없음, 순위 줄 높이 고정, 실패 직후 재시도 억제 없음
- E: 데스크톱에서만 메모 칸이 넓음, 메시지에서 하단 메뉴가 올라오고 데스크톱 메시지 영역이 넓음, 읽지 않은 대화 하나면 배지 없음, 넓은 데스크톱에서만 홈 패널이 넘침, 순위 오류 문구 없음
- F: 어두운 테마에서만 저장 글자가 흐림, 밝은 테마에서만 기분 하나가 안 보임, 접근 안내 이유 없음, 연결 상태가 항상 연결 중, 마지막 메시지 없음, 온보딩이 화면을 덮음, 댓글 수가 틀림, 점수 줄이 화면을 벗어남
- G: "저장 중" 표시 없음, 돌아가기 버튼이 눌리지 않음, 패널마다 다시 시도 버튼이 보임
- P: 승패 버튼이 넓어짐(A와 같은 결함), 320px에서만 기분 버튼이 넓음, 내 말풍선이 오른쪽으로 벗어남, 빈 메시지함에 제목 없음, 온보딩 시작 버튼 32px, 실패한 요청을 더 되풀이함
- O: §20-1의 수정을 모두 되돌린 앱
- K(대조군): 모서리와 간격만 바꿈

| 스펙 | A | B | C | D | E | F | G | P | O | K(대조군) |
|---|---|---|---|---|---|---|---|---|---|---|
| diary-editor-responsive-visual | 12/12 | 12/12 | 6/12 | 12/12 | 4/12 | 6/12 | 12/12 | 12/12 | 12/12 | 0/12 |
| diary-emoji-keyboard-design | 4/4 | - | 2/4 | 4/4 | - | 2/4 | - | 2/4 | - | 0/4 |
| dm-conversation-large-text-visual | - | 6/12 | 4/12 | 4/12 | 12/12 | 4/12 | - | 4/12 | 8/12 | 0/12 |
| dm-conversation-visual-acceptance | 2/3 | 3/3 | 1/3 | 1/3 | 1/3 | 2/3 | 2/3 | 1/3 | - | 0/3 |
| dm-inbox | 4/6 | 1/6 | 1/6 | 1/6 | 1/6 | 1/6 | - | 1/6 | - | 0/6 |
| first-slice-ui | 1/4 | - | 1/4 | 1/4 | - | 1/4 | - | 1/4 | - | 0/4 |
| home-compact-cheer-responsive | 4/8 | 4/8 | 2/8 | 4/8 | 4/8 | 8/8 | - | - | 4/8 | 0/8 |
| home-error-ux | 1/24 | 2/24 | - | 1/24 | 1/24 | 1/24 | 2/24 | 1/24 | - | 0/24 |

- `-`는 그 빌드에서 실패한 칸이 없거나, 그 스펙이 보는 결함을 넣지 않은 경우다.
- 일기 편집은 320/32/어두움, 390/16/밝음, 1280/32/밝음을 남겼다. F는 320/32에서, E는 1280/32에서만 잡힌다.
- 기분 줄은 320/어두움과 390/밝음을 남겼다. C와 P는 320에서, F는 390에서만 잡힌다.
- 큰 글자 메시지는 320/어두움의 세 상태와 390/밝음의 긴 대화를 남겼다.
- 홈 응원글은 1280/32/어두움과 1536/16/밝음을 남겼다. E는 1536에서, 나머지 대부분은 1280/32에서만 잡힌다.
- 다른 네 스펙은 칸마다 다른 동작을 보므로 줄이지 않았다.
- `first-slice-ui`의 F, `home-error-ux`의 A와 F는 처음에 놓쳐서 단언을 더한 뒤 다시 쟀다.

줄인 48칸은 심은 스펙·결함 쌍 55개를 55/55 다시 잡았고, 대조군은 0/48이다.

### 20-3. CI 편입

`recovered-state-e2e`의 프로덕션 빌드 쪽에 8개를 더했다. 로컬에서는 3개씩 나눠 돌려 약 2분이 걸렸다.

### 20-4. 남은 것

- 후보 64개가 남았다.
- §18-4의 리포스트 메뉴 문제는 그대로다.

## 21. 홈·랜딩·신청 관리 스펙 8개 복구 (2026-12-25)

남은 후보 64개 가운데 다섯 번째 묶음이다. 8개 모두 고치지 않은 앱에서 통과했다. 결함은 320px·글자 200% 화면을 직접 보거나 새 단언으로 찾았다.

### 21-1. 고친 결함

| 화면 | 결함 | 수정 |
|---|---|---|
| 홈 경기 카드 | 320px·글자 200%에서 팀 이름이 보이지 않았고, 팀 로고가 눌려 길쭉했다 | 자리가 부족하면 점수가 아래로 내려가고, 이름은 줄이지 않고 줄바꿈한다. 로고 크기는 글자 크기를 따라간다 |
| 홈 시작 안내 | 같은 조건에서 설명이 한 글자씩 세로로 끊기고 닫기 버튼이 제목과 겹쳤다 | 자리가 부족하면 글이 로고와 닫기 버튼 아래로 내려간다 |
| 홈 팀 순위 | 같은 조건에서 시즌 이동 버튼이 패널 밖으로 나갔다 | 버튼과 연도 너비를 화면에 맞춘다. 버튼은 44px 이상이다 |
| 같이가요 신청 관리 | 320px에서는 기본 글자 크기에서도 신청 메시지 상자가 카드 밖으로 나가 잘렸다 | 좁은 화면에서 최소 너비를 없애고, 탭과 페이지 이동은 자리에 맞춰 줄바꿈한다 |
| 전력분석실, 하단 메뉴 | 320px·글자 200%에서 안내 문구와 메뉴 이름이 "…"로 줄었다 | 단어 단위로 줄바꿈한다 |
| 같이가요 상세 | 홈·목록·기록의 카드에서 들어가면 카드의 일부 정보만으로 만든 임시 값을 최신으로 여겨 서버에 다시 묻지 않았다. 방장 이름, 후기 수, 예약금이 빈 값으로 남았다 | 임시 값을 오래된 값으로 저장한다. 바로 보이지만 상세 화면이 서버에 다시 묻는다 |

스펙도 고쳤다.

- `home-featured-mates`: 이제 화면에 없는 문구가 안 보이는지만 확인하고 있었고, 상세 요청이 나가지 않아도 통과했다. 상세 응답을 붙잡아 둔 채 미리보기를 확인하고, 응답 뒤에 새 값이 보이는지 본다.
- `home-secondary-deferred`: 지연 옵션 이름이 틀려(`delayMs`) 지연이 없었다. 응답을 직접 붙잡아 두고, 경기보다 먼저 패널을 받지 않는지, 응답 전에 "모집 중인 팟이 없습니다"라고 하지 않는지 본다.
- `landing-keyboard-calibration`: 기록만 하고 단언이 없었다. 스페이스 키로 티커가 멈추고 다시 움직이는지 본다. Enter는 Cypress가 버튼 클릭으로 바꿔 주지 않아 단언하지 않는다. 실제 브라우저 키 입력으로는 Enter도 동작하는 것을 따로 확인했다.
- `home-game-card-metadata-design`, `home-onboarding-compact`, `home-information-priority`, `home-to-prediction`, `mate-applications-pagination`: 320px·글자 200%에서 글자가 줄거나 끊기거나 상자를 벗어나지 않는지 본다.

CI가 잡아 준 것도 있다. 하단 메뉴 이름이 두 줄이 되면서 그 아이콘만 줄에서 벗어났고(`design-integrity`), 로고 수정이 기본 크기의 배치를 2px 밀었다(`design-snapshots`). 둘 다 기준을 바꾸지 않고 코드를 고쳤다. `mate-detail-states`는 상세 요청이 "1번 이하"인지만 봐서 요청이 없어도 통과했으므로, 완료된 요청이 정확히 1번인지 보게 했다.

### 21-2. 매트릭스 측정 (26 → 17칸)

§18-2와 같은 방식이다.

- A: 구장 이름이 줄어듦, 경기 카드가 목록으로만 감, 신청 페이지가 넘어가지 않음, 티커가 멈추지 않음, 시작 안내를 닫은 기록 없음, 넓은 화면에서 보조 패널이 경기 위로 올라옴
- B: 카드의 접근성 이름에서 구장이 빠짐, 탭 숫자가 현재 페이지의 건수, 티커가 키보드로 안 눌림, 시작 안내가 너무 높음, 보조 패널이 주요 영역으로 표시됨, 불러오는 중에 "없습니다"라고 함
- C: 데스크톱에서만 카드가 화면을 벗어남, 돌아올 때 예정경기 탭을 잊음, 다음 버튼이 한 페이지를 건너뜀, 티커 이름이 바뀌지 않음, 시작 안내 문구가 줄바꿈되지 않음, 전력분석실 버튼과 보조 패널이 안 보임
- D: 어두운 테마에서만 팀 이름이 안 보임, 320px에서 전력분석실 탭이 넓음, 신청 탭 이름이 끊김, 시즌 버튼 30px
- E: 밝은 테마에서만 로고가 눌림, 없는 경기 안내 문구가 틀림, 페이지 이동 줄이 넘침
- F: 경기보다 먼저 보조 패널을 받음, 상세를 다시 묻는 동안 미리보기를 지움, 데스크톱에서만 카드가 화면을 벗어남, 시작 안내 문구가 줄바꿈되지 않음
- G: 320px에서만 구장 이름이 줄바꿈되지 않음, 닫기 버튼이 제목과 겹침, 불러오는 중에 "없습니다"라고 함
- H: 390px에서만 구장 이름이 줄바꿈되지 않음
- O: §21-1의 수정을 모두 되돌린 앱
- K(대조군): 모서리와 아이콘 크기만 바꿈

| 스펙 | A | B | C | D | E | F | G | H | O | K(대조군) |
|---|---|---|---|---|---|---|---|---|---|---|
| home-featured-mates | 1/1 | - | 1/1 | - | - | 1/1 | - | - | 1/1 | 0/1 |
| home-game-card-metadata-design | 8/12 | 12/12 | 4/12 | 4/12 | 8/12 | 4/12 | 4/12 | 4/12 | 6/12 | 0/12 |
| home-information-priority | 1/3 | 1/3 | 2/3 | 1/3 | - | - | - | - | 1/3 | 0/3 |
| home-onboarding-compact | 1/2 | 1/2 | 2/2 | - | - | 1/2 | 1/2 | - | 1/2 | 0/2 |
| home-secondary-deferred | - | 1/1 | 1/1 | - | - | 1/1 | 1/1 | - | - | 0/1 |
| home-to-prediction | 4/5 | - | 4/5 | 1/5 | 1/5 | 4/5 | - | - | 1/5 | 0/5 |
| landing-keyboard-calibration | 1/1 | 1/1 | 1/1 | - | - | - | - | - | - | 0/1 |
| mate-applications-pagination | 1/1 | 1/1 | 1/1 | 1/1 | 1/1 | - | - | - | 1/1 | 0/1 |

- `-`는 그 빌드에서 실패한 칸이 없거나, 그 스펙이 보는 결함을 넣지 않은 경우다.
- 경기 카드는 320/32/어두움, 390/16/밝음, 1280/32/밝음을 남겼다. D와 G는 320에서, H는 390에서, C와 F는 1280에서만 잡힌다. 나머지 일곱 스펙은 칸마다 다른 동작을 보거나 한 칸뿐이라 줄이지 않았다.
- `home-featured-mates`의 A와 C, `home-to-prediction`의 C와 F는 카드를 누를 수 없어서 실패한 것이다.
- 경기 카드의 C, 시작 안내의 C와 F, `home-secondary-deferred`의 B·F·G, `home-featured-mates`의 F는 처음에 놓치거나 우연히 잡혀서 단언을 고친 뒤 다시 쟀다.
- 홈에서 넘긴 경기 정보를 지우는 변경은 화면이 달라지지 않아 결함에서 뺐다. 앱이 다른 응답에서 같은 정보를 채운다.

줄인 17칸은 스펙·결함 쌍 43개를 43/43 다시 잡았고, 대조군은 0/17이다.

### 21-3. CI 편입

`recovered-state-e2e`의 프로덕션 빌드 쪽에 8개를 더했다. 로컬에서는 3개씩 나눠 돌려 약 1분이 걸렸다.

### 21-4. 남은 것

- 후보 56개가 남았다. (이미 PR CI에서 도는 3개를 잘못 셌다. 실제로는 53개다. §22-4)
- §18-4의 리포스트 메뉴 문제는 그대로다.

## 22. 같이가요 스펙 8개 복구 (2026-12-25)

여섯 번째 묶음이다. 8개 모두 고치지 않은 앱에서 통과했지만, 320px·글자 200% 화면은 읽기 어려운 상태였다. 단어 쪼개짐, "…"로 줄어든 글자, 상자를 벗어난 글자를 보는 단언을 더해 결함을 찾았다.

### 22-1. 고친 결함

| 화면 | 결함 | 수정 |
|---|---|---|
| 메이트 만들기 | 320px·글자 200%에서 응원 진영 버튼의 글자가 한 글자씩 세로로 쌓였다 | 한 줄에 셋이 안 들어가면 아래로 쌓는다 |
| 메이트 만들기 | 팀 이름이 줄었다. 320px은 기본 글자 크기에서도 "LG …", "두산 …"이었다 | 이름을 줄이지 않고 줄바꿈한다 |
| 메이트 만들기 | 1280px·글자 200%에서 글자 수 표시가 "200/자"로 갈라졌다. 좁은 화면은 안내 문구와 확인 창의 여백이 글자 자리를 빼앗았다 | 숫자는 줄이지 않고 여백을 화면 너비에 맞춘다 |
| 체크인 | 안내 문구가 단어 중간에서 끊기고, 상태 배지가 "매칭 …"으로 줄었다. 1280px·글자 200%에서도 날짜가 "2099.05.1 / 5"로 갈라졌다 | 단어 단위로 줄바꿈하고, 자리가 부족하면 일정 상자가 아래로 내려간다 |
| 채팅 | 같은 주의 문구 상자가 두 번 나왔다 | 입력창 쪽 중복을 없앤다 |
| 메이트 상세 | 배지의 아이콘이 글자 위에 얹혀 배지가 두 줄이 됐다. 390px·기본 글자에서 "좌석이에/요."로 끊겼다 | 아이콘을 글자와 같은 줄에 두고, 단어 단위로 줄바꿈한다 |
| 알림 토스트 | 기본 글자 크기에서도 "잠/시"처럼 끊겼다 | 단어 단위로 줄바꿈한다 |

CI가 잡아 준 것도 있다. 채팅·체크인·신청 관리가 함께 쓰는 배경 스타일에 단어 단위 줄바꿈을 넣자, 신청 관리 화면이 320px·글자 200%에서 상자 밖으로 밀렸다(`mate-applications-pagination`). 단언은 그대로 두고 안내 상자와 요약 칸이 화면 너비에 맞춰 줄어들게 했다. 같은 스펙이 신청 목록만 보고 있어서, 이제 관리 화면 전체에서 밀리거나 끊긴 글자가 없는지도 본다.

스펙도 고쳤다.

- `mate-detail-lazy-load`: 이제 만들어지지 않는 파일(`qrVendor`)을 세고 있어서 늘 통과했다. QR 그림이 실제로 그려지는지, 패널을 연 뒤에 파일을 받는지, QR 세션을 한 번만 만드는지 본다.
- `mate-chat-upload`: 요청만 보고 화면은 보지 않았다. 보낸 이미지가 대화에 보이고, 미리보기가 지워지고, 안내가 한 번씩만 나오는지 본다.
- `mate-flow-policy`: 신청 뒤 이동한 주소, 승인 전에는 대화 기록을 요청하지 않는지, 승인 뒤에는 메시지가 보이는지 본다.
- `mate-mobile-smoke`: 끊기거나 줄어든 글자와 배지 아이콘의 위치를 본다.
- 공용 `splitWords`는 `/`, `-`, 이모지 앞에서 나뉜 줄을 끊긴 단어로 세지 않는다. 브라우저가 원래 줄을 바꾸는 자리다.

### 22-2. 매트릭스 측정 (60 → 24칸)

§18-2와 같은 방식이다.

- A: 참여자 줄이 줄바꿈되지 않음, 응원 진영이 항상 세 칸, 비로그인 제목이 아무 데서나 끊김, 채팅 안내가 두 번 나옴, 좌석 파일을 미리 받음, 판매 신청 메시지가 틀림, 인기 검색어를 눌러도 창이 닫히지 않음
- B: 어두운 테마에서만 체크인 제목이 잘리고, 티켓 올리기 상자가 넘치고, 비로그인 버튼이 30px. 채팅에 엉뚱한 이미지 주소를 보냄, QR이 그려지지 않음, 신청 뒤 목록으로 감, 배지 아이콘이 글자 위로 감
- C: 밝은 테마에서만 체크인·확인 창 버튼이 32px이고 비로그인 문구가 잘림. 보낸 뒤 미리보기가 남음, QR 세션을 두 번 만듦, 승인 전에 채팅이 열림
- D: 1280px에서만 버튼이 작고 글자가 잘림
- E: 390px에서만 상자가 화면을 벗어남
- F: 기본 글자 크기에서만 버튼과 입력창이 32px
- G: 다시 시도가 아무 일도 하지 않음, QR 세션 번호를 빠뜨림, 확인 창으로 초점이 가지 않음, 로그인 뒤 홈으로 감
- H: 처리 중에도 버튼이 눌림, 경기 조회 실패를 "경기 없음"으로 보여 줌, 어두운 테마에서만 제목이 잘림, 같은 검색어를 여러 번 기록함
- I: 1280px·글자 200%에서만 글자가 잘리거나 넘침
- J: 체크인 문구가 단어 중간에서 끊김, 대화가 비어 보임, 팀 이름이 줄어듦, 최근 검색어가 저장되지 않음, 비로그인 화면의 버튼에 키보드로 갈 수 없음
- L: 로그인하지 않은 방문도 검색 기록을 서버로 보냄(`mate-mobile-smoke`만 쟀다)
- O: §22-1의 수정을 모두 되돌린 앱
- K(대조군): 모서리, QR 크기, 문구 하나만 바꿈

| 스펙 | A | B | C | D | E | F | G | H | I | J | O | K(대조군) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| mate-chat-upload | 1/1 | 1/1 | 1/1 | - | - | - | - | - | - | 1/1 | 1/1 | 0/1 |
| mate-checkin-qr-host-visual | - | 6/12 | 6/12 | 4/12 | 4/12 | 8/12 | 12/12 | 12/12 | 4/12 | 12/12 | 12/12 | 0/12 |
| mate-checkin-responsive-visual | - | 6/12 | 6/12 | 4/12 | 4/12 | 6/12 | 12/12 | 12/12 | 4/12 | 12/12 | 12/12 | 0/12 |
| mate-create-states-design | 4/12 | 3/12 | 6/12 | 4/12 | 4/12 | 6/12 | 7/12 | 12/12 | 4/12 | 4/12 | 12/12 | 0/12 |
| mate-detail-lazy-load | 1/1 | 1/1 | 1/1 | - | - | - | - | - | - | - | - | 0/1 |
| mate-flow-policy | 2/5 | 3/5 | 1/5 | - | - | - | - | - | - | 1/5 | - | 0/5 |
| mate-guest-design | 8/12 | 6/12 | 6/12 | 4/12 | 4/12 | 10/12 | 12/12 | 6/12 | 2/12 | 12/12 | - | 0/12 |
| mate-mobile-smoke | 1/5 | 1/5 | - | - | - | - | - | 2/5 | - | 1/5 | 2/5 | 0/5 |

- `-`는 그 빌드에서 실패한 칸이 없거나, 그 스펙이 보는 결함을 넣지 않은 경우다.
- 네 화면 스펙은 320/32/어두움, 390/16/밝음, 1280/32/밝음을 남겼다. E는 390에서, F는 기본 글자 크기에서, D와 I는 1280에서, B는 어두운 테마에서만 잡힌다. 나머지 네 스펙은 칸마다 다른 동작을 보거나 한 칸뿐이라 줄이지 않았다.
- 글쓰기의 G는 12칸이 모두 실패했지만 5칸은 화면이 20초 안에 뜨지 않은 탓이라 세지 않았다. 줄인 3칸을 다시 돌렸을 때는 모두 초점 단언으로 잡혔다.
- `mate-mobile-smoke`의 비로그인 칸은 A~J와 O에서 아무것도 잡지 못했다. 그 동작을 깨는 L을 따로 넣어 1/5로 잡히는 것을 확인하고 남겼다.
- `mate-chat-upload`에서 이미지가 보이는지, `mate-detail-lazy-load`에서 QR이 그려지는지는 이번에 더한 단언이 잡는다.

줄인 24칸은 스펙·결함 쌍 59개를 59/59 다시 잡았고, 대조군은 0/24다.

### 22-3. CI 편입

`recovered-state-e2e`의 프로덕션 빌드 쪽에 8개를 더했다. 로컬에서는 3개씩 나눠 돌려 약 1분 40초가 걸렸다.

### 22-4. 남은 것

- 후보 45개가 남았다. §21-4의 56개에는 이미 `frontend-mate.yml`이 PR마다 돌리는 `mate-detail-states`, `mate-list-url-state`, `mate-execution-flow`가 들어 있었다. 이 셋을 빼면 53개였고, 이번에 8개를 더했다.
- 빈 화면 공용 부품(`EmptyState`)은 제목과 설명을 아무 글자에서나 끊는다(`break-all`). 여러 화면에 걸쳐 있어 이번에는 고치지 않았다.
- §18-4의 리포스트 메뉴 문제는 그대로다.

## 23. 메이트·마이페이지 스펙 8개 복구 (2026-12-26)

일곱 번째 묶음이다. 8개 모두 고치지 않은 앱에서 통과했지만, 결함을 기록만 하고 실패시키지 않는 스펙이 둘 있었고, 나머지도 끊기거나 줄어든 글자를 보지 않았다.

### 23-1. 고친 결함

| 화면 | 결함 | 수정 |
|---|---|---|
| 마이페이지 메이트 내역 | 조회에 실패해도 "참여한 메이트 내역이 없습니다"라고 했다. 실패는 잠깐 뜨는 토스트로만 알렸다 | 실패했다고 알리고 "다시 시도" 버튼을 보여 준다 |
| 마이페이지 메이트 내역 | 320px은 기본 글자 크기에서도 "확인해/요"로 끊겼다. 좁은 화면에서 구장 이름과 배지만 가운데로 몰렸다. 탭 줄에 필요 없는 세로 스크롤바가 생겼다 | 단어 단위로 줄바꿈하고, 왼쪽으로 맞추고, 스크롤바를 없앤다 |
| 좌석 시야 사진 | 320px·글자 200%에서 사진이 28px쯤으로 줄고, "다이어리에서 공유하기"가 한 글자씩 세로로 쌓였다 | 한 줄에 놓는 사진 수를 줄이고, 버튼과 설명을 단어 단위로 줄바꿈한다 |
| 챗봇 | "즐겨/찾기", "히스/토리"와 대화 문구가 단어 중간에서 끊겼다 | 자리가 부족하면 탭이 아래 줄로 내려간다 |
| 알림 | 320px·글자 200%에서 제목과 내용이 한두 글자씩 끊겼다 | 상자가 겹친 여백을 없애고, 자리가 부족하면 글자가 아이콘 아래로 내려간다 |
| 배지 도감 | "남/음"으로 끊겼다 | 숫자 자리를 줄이지 않는다 |
| 계정 설정 | 기기, 보안 활동, 고급 설정의 글자가 끊기고 연동 이메일이 "test.g…"로 줄었다 | 세 겹 여백과 글자 크기를 화면 너비에 맞추고, 이메일을 모두 보여 준다 |
| 공용 로딩 문구 | "불/러오는 중"으로 끊겼다 | 단어 단위로 줄바꿈한다 |

스펙도 고쳤다.

- `mypage-mate-history-states-design`: 위의 조회 실패 결함을 결과 파일에 적기만 했다. 이제 실패 안내와 "다시 시도"의 동작을 단언한다.
- `mate-seat-gallery-focus-local`: 이름에 "lightbox"가 든 항목만 단언했다. 이제 기록한 항목을 모두 단언한다. 1280px의 공용 버튼은 원래 36px이라 그 폭에서만 36px을 기준으로 삼는다.
- `mate-qr-refresh`: 만료된 QR을 다시 받지 않아도 통과했다. 정확히 한 번 새로 받는지, QR이 보이는지 본다.
- `mypage-more-connections`: 획득한 배지가 모두 "미획득"으로 나와도 통과했다. 획득한 개수를 세고, 세 화면을 320px·글자 200%에서도 본다.
- `mobile-layout-touch-regression`: 페이지의 부드러운 스크롤이 끝나기 전에 겹침을 재서, 고친 앱에서도 두 번 실패했다. 끝에 닿은 것을 확인한 뒤에 잰다.
- `mypage-chatbot-tabs-responsive-visual`: 늦게 그려지는 인사말을 기다린다. 기다리지 않으면 빈 대화를 재고 통과했다.

### 23-2. 매트릭스 측정 (67 → 25칸)

§18-2와 같은 방식이다.

- A: 챗봇 여백·공유 버튼·사진 칸·로딩 문구·메이트 카드를 큰 글자에 맞추지 않음, QR을 제때 새로 받지 않음, 알림 글자가 끊김, 하단 링크가 44px보다 작음
- B: 어두운 테마에서만 구장 이름이 줄고, 좌석 문구와 챗봇 탭이 넘침. QR 로딩 문구가 틀림, 알림 메뉴가 배지 화면으로 감, 하단 링크가 작음
- C: 밝은 테마에서만 좌석 영역과 카드의 구장 정보가 넘치고 챗봇 탭 이름이 잘림. QR을 쉬지 않고 새로 받음, 획득한 배지가 미획득으로 나옴, 랜딩 버튼이 32px
- D: 1280px에서만 탭이 작거나 상자가 넘침
- E: 390px에서만 상자가 넘침
- F: 기본 글자 크기에서만 버튼이 32px이거나 카드 상태가 잘림
- G: 조회 실패를 "없음"으로 보여 줌, 확대 사진을 닫아도 초점이 돌아오지 않음, QR 세션을 두 번 만듦, 이메일이나 호스트 이름이 줄어듦, 구장 화면 아래 여백이 모자람
- H: 320px·기본 글자 크기를 중심으로 단어가 끊김
- I: 1280px·글자 200%에서만 글자가 끊기거나 잘림
- J: "다시 시도"가 아무 일도 하지 않음, 불러오지 못한 사진의 확대 창이 닫힘, 조회 실패를 "사진 없음"으로 보여 줌, 챗봇 탭이 한 줄에 눌림, 카드 상태가 관심 버튼을 덮음, 하단 메뉴가 36px
- N, P: 앞의 결함 가운데 화면을 바꾸지 못한 것을 대신한다. 밝은 테마에서만 구장 이름이 줄어듦, 어두운 테마나 320px에서만 카드 상태가 잘림, 1280px·글자 200%에서만 구장 이름이 줄어듦, 예전 프로필 주소가 마이페이지로 감
- Q, R: 하단 메뉴가 응원석(767px)이나 320px·글자 200%의 링크를 덮음(`mobile-layout-touch-regression`만 쟀다)
- O: §23-1의 앱 수정을 모두 되돌린 앱
- K(대조군): 모서리, 여백 1px, QR 크기, 문구 하나만 바꿈

| 스펙 | A | B | C | D | E | F | G | H | I | J | N | P | O | K(대조군) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| mate-party-card-responsive-design | 6/8 | - | 4/8 | - | 4/8 | 8/8 | 8/8 | - | - | 8/8 | 4/8 | 4/8 | 6/8 | 0/8 |
| mate-qr-refresh | 1/2 | 1/2 | 1/2 | - | - | - | 1/2 | - | - | - | - | - | - | 0/2 |
| mate-seat-gallery-api-error | 2/12 | 6/12 | 6/12 | 4/12 | 4/12 | - | 12/12 | 4/12 | 4/12 | 12/12 | - | - | 6/12 | 0/12 |
| mate-seat-gallery-focus-local | 2/12 | 6/12 | 6/12 | 4/12 | 4/12 | 6/12 | 12/12 | 4/12 | 4/12 | 12/12 | - | - | 6/12 | 0/12 |
| mobile-layout-touch-regression | 1/5 | 1/5 | 1/5 | - | - | - | 1/5 | - | - | 1/5 | - | - | - | 0/5 |
| mypage-chatbot-tabs-responsive-visual | 2/12 | 4/12 | 6/12 | 4/12 | 4/12 | 6/12 | 8/12 | 4/12 | 2/12 | 4/12 | - | - | 12/12 | 0/12 |
| mypage-mate-history-states-design | 4/12 | 6/12 | - | 4/12 | 4/12 | 6/12 | 12/12 | 4/12 | - | 12/12 | 6/12 | 2/12 | 12/12 | 0/12 |
| mypage-more-connections | 1/4 | 1/4 | 1/4 | - | - | - | 1/4 | - | - | 1/4 | 1/4 | 1/4 | 3/4 | 0/4 |

- `-`는 그 빌드에서 실패한 칸이 없거나, 그 스펙이 보는 결함을 넣지 않은 경우다. Q와 R은 각각 1/5로 잡혔다.
- `mobile-layout-touch-regression`은 처음 잴 때 위의 스크롤 문제로 고친 앱과 대조군에서도 한 칸씩 실패했다. 표에는 스펙을 고친 뒤의 값을 적었다. `mypage-more-connections`의 C도 배지 개수 단언을 더한 뒤의 값이다.
- 좌석 사진 두 스펙과 메이트 내역은 320/32/어두움, 390/16/밝음, 1280/32/밝음을 남겼다. 챗봇은 B가 320/32에서 잡히지 않아 320/32/밝음, 390/16/어두움, 1280/32/밝음을 남겼다. 카드는 휴대폰 화면만 보므로 320/32/어두움과 390/16/밝음이다.
- 나머지 세 스펙은 칸마다 다른 동작을 보고, 칸마다 그 칸만 잡는 결함이 하나 이상 있어 줄이지 않았다.

줄인 25칸은 스펙·결함 쌍 71개를 71/71 다시 잡았고, 대조군은 0/25다.

### 23-3. CI 편입

`recovered-state-e2e`의 프로덕션 빌드 쪽에 8개를 더했다. 로컬에서는 3개씩 나눠 돌려 약 1분 20초가 걸렸다.

### 23-4. 남은 것

- 후보 37개가 남았다.
- 알림, 계정 설정, 공유 버튼은 글자가 화면 너비의 7%보다 커지지 않는다. 320px에서는 200% 대신 140%쯤에서 멈춘다. 그보다 크면 한 낱말도 한 줄에 들어가지 않는다.
- §22-4의 `EmptyState`와 §18-4의 리포스트 메뉴 문제는 그대로다.

## 24. 마이페이지·알림·인증 스펙 8개 복구 (2026-12-26)

여덟 번째 묶음이다. 8개 모두 고치지 않은 앱에서 통과했다. 하지만 어느 스펙도 끊긴 낱말과 "…"로 줄어든 글자를 함께 보지 않았고, 비밀번호와 알림 스펙은 보낸 값과 삭제 결과를 확인하지 않았다.

### 24-1. 고친 결함

| 화면 | 결함 | 수정 |
|---|---|---|
| 응원글 카드(응원석, 마이페이지 응원석 글) | 작성자 이름과 날짜가 "…"로 줄었다. 320px·글자 200%에서 본문이 낱말 중간에서 끊겼다 | 이름과 날짜를 줄을 바꿔 모두 보여 주고, 본문은 낱말 단위로 줄바꿈한다 |
| 마이페이지 응원석 글 | 휴대폰에서 상자가 두 겹이라 글이 들어갈 폭이 좁았다 | 좁은 화면에서는 바깥 상자를 없앤다 |
| 인증 화면 공용 | 320px·글자 200%에서 제목 "확인해주/세요", 링크 "돌아/가기", 오류 문구가 끊겼다 | 제목 크기를 화면 너비의 11%까지로 제한하고, 링크와 오류 문구는 낱말 단위로 줄바꿈한다 |
| 마이페이지 비밀번호 설정·변경 | 320px·글자 200%에서 "취소"와 저장 버튼의 글자가 끊겼다 | 자리가 부족하면 버튼이 아래 줄로 내려간다 |
| 로그인 필요 안내창 | "서/비스", "이/동"으로 끊겼다 | 낱말 단위로 줄바꿈한다 |

스펙도 고쳤다.

- 8개 모두 끊긴 낱말, 줄어든 글자, 상자를 벗어난 글자를 `readabilityFindings` 하나로 본다.
- `mypage-password-entry`: 변경 화면은 입력란이 보이는지만 봤다. 이제 보낸 값과 로그인 화면으로 가는 것까지 본다. 테스트가 심어 둔 로그인 정보가 비밀번호를 바꾼 뒤에도 남아 마이페이지로 되돌아갔으므로, 서버처럼 세션을 끊는다.
- `notification-responsive-visual`: 삭제 버튼이 눌리는 자리에 있는지만 봤다. 이제 눌러서 요청이 나가고 항목이 사라지는지 본다.
- `mypage-tab-health`: 화면 크기 칸은 테스트가 정한 크기를 그대로 다시 확인할 뿐이었다. 이제 일기 편집 카드가 화면 안에 있고 읽을 수 있는지 본다.
- `mypage-stats-short-viewport`: 결과를 프로젝트 바깥 폴더에 썼다. 스크린샷 폴더로 옮겼다.
- `oauth-email-challenge-confirm`: 화면을 떠난 직후에 요청을 세서, 늦게 나간 요청을 놓칠 때가 있었다. 로그인 화면이 다 그려진 뒤에 센다.

### 24-2. 매트릭스 측정 (111 → 40칸)

§18-2와 같은 방식이다.

- A: 좁은 화면의 큰 글자에서 낱말이 끊기거나 버튼이 눌림
- B, C: 어두운 테마, 밝은 테마에서만 상자가 넘침
- D, E: 1280px, 390px에서만 상자가 넘치거나 버튼이 작음
- F, G: 기본 글자 크기, 1280px·글자 200%에서만 상자가 넘침
- H: 다음 쪽 조회 실패가 이미 보던 글을 가림, "이전 페이지로"가 다른 곳으로 감, 알림 탭이 걸러 내지 않고 삭제한 알림이 남음, 재설정 이메일이 지워짐, 잘못된 링크에도 "다시 시도"가 나옴, 현재 비밀번호를 틀리게 보냄, 짧은 화면에서 안내가 하단 메뉴에 가림
- I: "다시 시도"가 아무 일도 하지 않음, 알림 없음 문구가 넘침, 돌아갈 주소를 잃음, 확인 완료를 만료로 보여 줌, 비밀번호가 없는 계정에 현재 비밀번호를 물음, 900px 화면에서만 안내가 하단 메뉴에 가림
- J: 알림 창이 하단 메뉴를 덮음, 알림 오류 문구가 넘침, 이메일 확인 토큰이 주소에 남음, 전송 중에도 이메일을 고칠 수 있음
- P, Q, R: 테마별 대비 부족, 테마를 바꾸면 높이가 달라짐, 일기 편집 카드의 글자가 끊김(`mypage-tab-health`와 `mypage-stats-short-viewport`만 쟀다)
- T: 짧은 화면이나 어두운 테마에서만 통계 안내가 아래로 밀림(위와 같은 두 스펙)
- U, V, W: 앞의 결함으로는 한 번도 실패하지 않은 칸을 확인하려고 더했다. 창 크기를 바꿔도 알림 창이 따라오지 않음, 알림 로딩을 "없음"으로 보여 줌, 화면을 떠나며 확인 요청을 다시 보냄, 시스템 테마를 따르지 않음, 통계를 다시 불러옴, 배지 화면의 대비 부족
- O: §24-1의 앱 수정을 모두 되돌린 앱
- K(대조군): 모서리, 자간, 여백만 조금 바꿈

| 스펙 | O | A | B | C | D | E | F | G | H | I | J | P | Q | R | T | U | V | W | K(대조군) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| mypage-own-cheer-states-design | 8/12 | 4/12 | 6/12 | 6/12 | 4/12 | - | 6/12 | 2/12 | 12/12 | 12/12 | - | - | - | - | - | 4/12 | - | - | 0/12 |
| mypage-password-entry | 2/2 | 2/2 | - | - | - | - | - | - | 2/2 | 2/2 | - | - | - | - | - | - | - | - | 0/2 |
| mypage-stats-short-viewport | - | - | 2/4 | 2/4 | - | - | - | - | 2/4 | 2/4 | - | - | - | - | 2/4 | - | - | - | 0/4 |
| mypage-tab-health | - | 1/8 | - | - | - | - | - | - | - | - | - | 1/8 | 4/8 | 1/8 | - | 1/8 | 3/8 | 1/8 | 0/8 |
| not-found-responsive-visual | - | 2/12 | 5/12 | 5/12 | 4/12 | 4/12 | 4/12 | - | 12/12 | - | - | - | - | - | - | 2/12 | - | - | 0/12 |
| notification-responsive-visual | - | 2/57 | 24/57 | 24/57 | 4/57 | 4/57 | 24/57 | 8/57 | 20/57 | 22/57 | 22/57 | - | - | - | - | 17/57 | 5/57 | - | 0/57 |
| oauth-email-challenge-confirm | - | 1/4 | - | - | - | - | - | - | 1/4 | 1/4 | 3/4 | - | - | - | - | 1/4 | - | - | 0/4 |
| password-reset-request-state-visual | 4/12 | 4/12 | - | - | 4/12 | 4/12 | 6/12 | 2/12 | 12/12 | 12/12 | 12/12 | - | - | - | - | 6/12 | 6/12 | - | 0/12 |

- `-`는 그 빌드에서 실패한 칸이 없거나, 그 스펙이 보는 결함을 넣지 않은 경우다.
- `oauth-email-challenge-confirm`의 U는 처음에 0/4였다. 위에 적은 요청 세는 시점을 고친 뒤 네 칸을 세 번 다시 재서 모두 1/4였다.
- `mypage-password-entry`의 K는 처음에 1/2였다. 위에 적은 로그인 정보 문제 때문이고, 고친 뒤에는 0/2다.
- 화면 크기로 도는 네 스펙은 320/32/어두움, 390/16/밝음, 1280/32/밝음을 남겼다. 알림은 네 상태를 세 칸씩 보고, 높이 480px 두 칸과 창 크기 변경 한 칸을 더해 15칸이다. 통계는 633px/어두움과 900px/밝음이다.
- 나머지 세 스펙은 칸마다 다른 동작을 보므로 줄이지 않았다. 다만 `mypage-tab-health`의 테마 전환 칸은 이번에 넣은 결함 가운데 그 칸만 잡는 것이 없었다. 측정으로는 빼도 되지만, 버튼으로 테마를 되돌렸을 때 전체 배경색이 처음과 같은지 보는 칸은 이것뿐이라 남겼다.

줄인 40칸은 스펙·결함 쌍 62개를 62/62 다시 잡았고, 대조군은 0/40이다.

### 24-3. CI 편입

`recovered-state-e2e`의 프로덕션 빌드 쪽에 8개를 더했다. 로컬에서는 3개씩 나눠 돌려 약 2분 30초가 걸렸다.

### 24-4. 남은 것

- 후보 29개가 남았다.
- 띄어쓰기 없는 긴 사용자 이름은 큰 글자에서 중간에 나뉜다. 나누지 않으면 카드를 벗어나므로 그대로 둔다.
- §22-4의 `EmptyState`와 §18-4의 리포스트 메뉴 문제는 그대로다.

## 25. 예측 화면 스펙 8개 복구 (2026-12-26)

아홉 번째 묶음이다. 8개 모두 고치지 않은 앱에서 통과했다. 하지만 좁은 화면의 큰 글자에서 읽을 수 있는지는 거의 보지 않았고, 테마를 바꿔 돌면서도 글자 대비를 재지 않았다.

### 25-1. 고친 결함

| 화면 | 결함 | 수정 |
|---|---|---|
| 경기 카드의 점수 | 320px·글자 200%에서 점수 칸이 한 글자 폭으로 줄어 점수가 잘리고 "경기 종료 (9회)"가 한 글자씩 세로로 쌓였다. 구장 이름도 상자를 벗어났다 | 자리가 모자라면 점수를 두 팀 위의 한 줄 전체로 올린다(`AdvancedMatchCard.css`의 컨테이너 쿼리). 안쪽 여백은 화면 너비에 맞춰 줄인다 |
| AI 코치 브리핑 | 상세 응답이 늦게 오면 날짜가 같아도 순위를 다시 받았다. 그동안 브리핑이 내려갔다 붙어서, 첫 응답이 저장되기 전이면 같은 AI 요청이 한 번 더 나갔다(36번 중 2번) | 날짜 문자열이 바뀔 때만 순위를 다시 받는다 |
| 실시간 중계 배너 | 320px·글자 200%에서 "중계 새로고침"이 배너를 벗어났다. 두 버튼의 높이가 약 28px이었다 | 자리가 모자라면 버튼을 다음 줄로 내리고, 높이를 44px 이상으로 한다 |
| 예측 화면 전체 | 320px·글자 200%에서 안내 문구와 제목이 낱말 중간에서 끊겼다 | 화면 바깥 틀에서 낱말 단위로 줄바꿈한다 |
| 경기 상세 오류 안내 | 아이콘 옆 좁은 칸에 문구가 몰려 낱말이 끊겼다 | 자리가 모자라면 문구를 아이콘 아래로 내린다 |
| AI 코치 분석 창, 로그인 만료 안내 | "매치업의", "만료되었습니다." 같은 낱말이 끊겼다 | 낱말 단위로 줄바꿈하고, 안내 글자 크기를 화면 너비의 7%까지로 제한한다 |

스펙도 고쳤다.

- 8개 모두 320px·글자 200%에서 `readabilityFindings`를 본다. 목록과 경기 화면 스펙은 글자 대비도 잰다. 옆으로 미는 날짜 목록은 상자 검사에서 뺐다.
- `splitWords`는 여는 괄호 앞에서 줄이 바뀌는 것("종료" / "(9회)")을 끊김으로 보지 않는다.
- `prediction-coach-briefing`: 상세가 늦게 도착해도 순위 요청이 한 번인지 본다. 중복 AI 요청은 가끔만 나타나지만, 순위를 다시 받는 것은 매번 드러난다.
- `prediction-date-boundary`: 이름과 달리 날짜 계산이 UTC로 바뀌어도 통과했다. 한국 시각 0시 30분에 날짜 없이 열면 한국 날짜를 조회하는지 보는 테스트를 더했다. 브리핑 문구는 한 글자씩 써지므로 다 나온 뒤에 잰다.
- `prediction-live-inning-score`: "다른 경기 조회" 테스트는 일정 요청이 새로 나가야 한다고 요구했다. 첫 조회가 끝나기 전에 누르면 앱은 이미 받은 같은 날짜 일정으로 그리므로 가끔 실패했다. 이제 같은 날짜의 그 경기가 목록에 보이는지 확인한다. 실시간 점수가 오기 전에 "예정"이 비치는지는 0.15초 뒤 한 번만, 그것도 화면에 없는 문구로 확인했다. 이제 1.5초 뒤에도 행이 없는지 본다.

### 25-2. 매트릭스 측정 (64 → 44칸)

§18-2와 같은 방식이다.

- A: 예측 화면의 낱말 단위 줄바꿈을 뺌
- B: 좁아져도 점수를 윗줄로 올리지 않음
- C: 오류 카드의 버튼 높이가 36px
- D, E: 어두운 테마, 밝은 테마에서만 오류 카드의 대비 부족
- F, R, G: 1024px 이상, 390px, 320px에서만 경기 정보가 점수를 덮음
- H, I: 1280px 이상, 390px에서만 오류 카드가 화면을 벗어남
- J: 320px·기본 글자 크기에서만 오류 카드가 화면을 벗어남
- P: 운영자 데이터가 필요하다는 안내 대신 일반 오류를 보여 줌
- Q: "다시 불러오기"가 아무 일도 하지 않음
- S: 1024px 이상에서만 제목이 낱말 중간에서 끊김
- T: 390px의 어두운 테마와 1280px의 밝은 테마에서만 설명의 대비 부족
- U: 준비 중 응답을 끝없이 다시 요청, 인증 확인을 건너뜀, 마크다운 기호가 남음, 근거 부족 안내가 사라짐, 끝난 경기를 "예측"으로 표시, 실시간 점수보다 "예정"을 먼저 그림
- V: 준비 중 응답을 다시 요청하지 않음, 진행 중인 경기를 "예측"으로 표시, 순위 경쟁이 아닌 경기는 브리핑을 부르지 않음, 다른 경기로 옮겨도 처음 경기를 요청, 날짜를 UTC로 계산
- W: 브리핑 로딩 표시가 없음, 상세 오류 안내가 사라짐, 브리핑 문구가 잘림
- O: §25-1의 앱 수정을 모두 되돌린 앱
- K(대조군): 모서리, 자간, 여백만 조금 바꿈

| 스펙 | O | A | B | C | D | E | F | G | H | I | J | P | Q | R | S | T | U | V | W | K(대조군) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| prediction-coach-briefing | 7/22 | 5/22 | · | · | · | · | · | · | · | · | · | · | · | · | · | · | 8/22 | 6/22 | 6/22 | 0/22 |
| prediction-date-boundary | 1/2 | 1/2 | - | - | - | - | - | - | - | - | - | - | - | - | - | - | - | 1/2 | 1/2 | 0/2 |
| prediction-detail-stability | 1/1 | 1/1 | 1/1 | - | - | - | - | - | - | - | - | - | - | - | - | - | - | - | 1/1 | 0/1 |
| prediction-index-guest-design | 5/12 | 4/12 | - | 12/12 | 6/12 | 6/12 | - | - | 4/12 | 4/12 | 2/12 | 12/12 | 12/12 | - | 4/12 | 4/12 | · | · | · | 0/12 |
| prediction-live-inning-score | 2/6 | 2/6 | 1/6 | - | - | - | 1/6 | 1/6 | - | - | - | - | - | 1/6 | - | - | 1/6 | - | - | 0/6 |
| prediction-match-states-design | 12/12 | 11/12 | - | 12/12 | 6/12 | 6/12 | - | - | 4/12 | 4/12 | 2/12 | 12/12 | 12/12 | - | 4/12 | 4/12 | · | · | · | 0/12 |
| prediction-status-recovery | 1/1 | 1/1 | 1/1 | - | - | - | - | - | - | - | - | - | - | - | - | - | - | - | - | 0/1 |
| qa-prediction-deeplink-responsive | - | - | - | - | - | - | - | - | 4/8 | 4/8 | - | 8/8 | - | - | - | - | · | · | · | 0/8 |

- `-`는 그 빌드에서 실패한 칸이 없다는 뜻이고, `·`는 그 스펙이 보지 않는 결함이라 재지 않았다는 뜻이다. U, V, W는 줄인 칸으로는 모든 스펙에서 쟀다.
- `prediction-live-inning-score`는 처음에 결함이 없는 앱에서도 가끔 1/6이 실패했다. 위에 적은 요청 요구를 고친 뒤 결함이 없는 앱과 대조군에서 세 번씩 돌려 모두 통과했다. 표의 값은 고친 뒤에 다시 잰 것이다.
- 화면 크기로 도는 두 스펙은 320/16/밝음, 320/32/어두움, 390/16/어두움, 1280/32/밝음을 남겼다. `qa-prediction-deeplink-responsive`는 두 경로를 휴대폰과 데스크톱에서 테마를 엇갈려 한 번씩 본다.
- 나머지 다섯 스펙은 테스트마다 다른 동작이나 다른 화면 폭을 보므로 줄이지 않았다.

중계 배너는 측정이 끝난 뒤 main에 들어왔다. 합친 앱에서 `prediction-live-inning-score`가 바로 잡아 고쳤고, 위 표에는 들어 있지 않다.

줄인 44칸은 스펙·결함 쌍 50개를 50/50 다시 잡았고, 대조군은 0/44다.

### 25-3. CI 편입

`recovered-state-e2e`의 프로덕션 빌드 쪽에 8개를 더했다.

### 25-4. 남은 것

- 후보 21개가 남았다.
- §22-4의 `EmptyState`와 §18-4의 리포스트 메뉴 문제는 그대로다.

## 26. 공개 화면 스펙 8개 복구 (2026-12-26)

열 번째 묶음이다. 공개 프로필, 하단 메뉴, 첫 화면의 로그인 복구, 리더보드, 약관, 랭킹 공유를 본다. 8개 모두 고치지 않은 앱에서 통과했지만, 글자가 읽히는지는 보지 않았다.

### 26-1. 고친 결함

| 화면 | 결함 | 수정 |
|---|---|---|
| 공개 프로필 | 320px·글자 200%에서 이름("프로/필"), 자기소개, 오류 안내, "팔로우" 같은 단추 글자까지 낱말 중간에서 끊겼다 | 낱말 단위로 줄바꿈한다. 단추와 통계는 자리가 모자라면 다음 줄로 내리고, 자기소개 상자의 여백은 화면 너비에 맞춘다 |
| 공개 프로필(없는 사용자) | 어두운 테마에서 "존재하지 않거나 삭제된 사용자…"의 대비가 4.34로 기준(4.5)에 못 미쳤다 | 다른 안내와 같은 색을 쓴다 |
| 개인정보처리방침의 표 | 320px·200%에서 두 칸이 눌려 "Ama/zon"처럼 깨졌다 | 글자 크기에 견줘 표가 좁으면 칸을 위아래로 쌓는다 |
| 약관·개인정보처리방침, 랭킹 공유, 랜딩, 홈 일정 안내 | 큰 글자에서 낱말이 끊겼다 | 낱말 단위로 줄바꿈한다. 약관 제목은 화면 너비의 10%까지만 커진다 |
| 리더보드 | "데이터가 없습니다"가 기본 글자 크기의 320px에서도 끊겼다. "실시간 업데이트 대기 중"은 대비가 3.28이었다 | 안쪽 여백을 화면 너비에 맞추고, 대기 문구를 밝게 한다 |

스펙과 헬퍼도 고쳤다.

- 키보드 포커스 스펙을 뺀 7개가 낱말 끊김과 글자 대비를 본다. 리더보드와 약관, 랭킹 공유는 끝에 320px로 좁혀 다시 본다.
- `clippedControls.ts`에 `lowContrastText`를 더했다. 화면 안의 글자를 모두 찾아 반투명한 배경까지 섞은 색과 견준다. 이미지나 그라데이션 위의 글자는 재지 못하므로 건너뛴다.
- 띄어 쓴 곳이 없는 아이디와, 약관에서 한 줄보다 긴 낱말은 끊겨도 되는 것으로 적어 두었다.

### 26-2. 매트릭스 측정 (160 → 49칸)

§18-2와 같은 방식이다.

- A: 본문의 낱말 단위 줄바꿈을 뺌
- B: 자리가 모자라도 프로필의 단추와 통계를 다음 줄로 내리지 않음
- C: 단추와 하단 메뉴의 높이가 36px
- D, E: 어두운 테마, 밝은 테마에서만 글자의 대비 부족
- F, G: 390px, 1280px 이상에서만 본문이 화면을 벗어남
- H, I: 320px·기본 글자 크기, 1280px·200%에서만 본문이 화면을 벗어남
- J: 포커스가 옮겨 갈 때 상단·하단 메뉴에 가리지 않게 비켜 주는 여백이 없음
- L: 하단 메뉴 이름이 잘림
- P: 없는 사용자를 일반 오류로 안내, 게시글 "다시 시도"가 아무 일도 하지 않음, 랭킹 공유 오류의 이유를 숨김, 로그인 복구 중이라는 안내가 없음, 빈 리더보드 안내가 없음
- Q: 390px의 어두운 테마에서만 화면 아래쪽이 덮임
- R: 새로고침에 실패하면 이미 보이던 프로필을 지움, 게시글 오류를 "글 없음"으로 표시, 랭킹 공유 오류 안내가 없음, 로그인되어도 홈으로 옮기지 않음
- T: 휴대폰에서 문서의 끝이 하단 메뉴에 가림
- O: §26-1의 앱 수정을 모두 되돌린 앱
- K(대조군): 모서리, 자간, 여백만 조금 바꿈

| 스펙 | O | A | B | C | D | E | F | G | H | I | J | L | P | Q | R | T | K(대조군) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| public-bottom-nav-diagnostic | - | - | - | 8/8 | 4/8 | 4/8 | - | - | - | - | - | 8/8 | - | 2/8 | - | - | 0/8 |
| public-profile-keyboard-visual | - | - | 8/12 | - | - | - | 4/12 | 4/12 | - | - | 8/12 | - | - | 2/12 | 6/12 | 4/12 | 0/12 |
| public-profile-refetch-design | 6/12 | 6/12 | 2/12 | 12/12 | 6/12 | 6/12 | 4/12 | 2/12 | 2/12 | - | - | - | 12/12 | - | 12/12 | - | 0/12 |
| public-profile-responsive-visual | 41/84 | 40/84 | 16/84 | 72/84 | 36/84 | 36/84 | 28/84 | 28/84 | 14/84 | 14/84 | - | - | 24/84 | - | 12/84 | - | 0/84 |
| qa-leaderboard-empty-responsive | 4/4 | - | - | - | 2/4 | 2/4 | 2/4 | 2/4 | - | - | - | - | 4/4 | - | - | - | 0/4 |
| qa-legal-pages-responsive | 8/8 | 8/8 | - | - | 4/8 | 4/8 | 4/8 | 4/8 | - | - | - | - | - | - | - | 4/8 | 0/8 |
| qa-ranking-share-responsive | 8/8 | 8/8 | - | - | 4/8 | 4/8 | 4/8 | 4/8 | - | - | - | - | 8/8 | - | 8/8 | - | 0/8 |
| root-auth-bootstrap-design | 16/24 | 16/24 | - | - | 12/24 | 12/24 | 8/24 | 8/24 | 4/24 | 4/24 | - | - | 24/24 | - | 12/24 | - | 0/24 |

- `-`는 그 빌드에서 실패한 칸이 없다는 뜻이다.
- 화면 크기로 도는 스펙은 320/16/밝음, 320/32/어두움, 390/16/어두움, 1280/32/밝음을 남겼다. 프로필의 아바타 대체 그림과 로딩 화면은 배치 결함을 다른 상태와 똑같이 잡아 한 칸씩만 남겼다.
- 키보드 포커스 스펙은 글을 못 불러온 화면만 본다. 빈 화면의 단추를 모두 갖고 "다시 시도"가 더 있어, 빈 화면에서만 잡힌 결함이 없었다.
- 약관과 랭킹 공유는 두 문서, 두 오류가 화면 크기마다 서로 다른 테마를 맡는다.

줄인 49칸은 스펙·결함 쌍 66개를 66/66 다시 잡았고, 대조군은 0/49다.

### 26-3. CI 편입

`recovered-state-e2e`의 프로덕션 빌드 쪽에 8개를 더했다.

### 26-4. 남은 것

- 후보 13개가 남았다.
- 리더보드와 랜딩은 글자 크기를 px로 고정해, 브라우저에서 글자를 키워도 커지지 않는다. 레트로 전광판과 소개 화면의 디자인을 바꾸는 일이라 여기서는 고치지 않았다.
- §22-4의 `EmptyState`와 §18-4의 리포스트 메뉴 문제는 그대로다.

## 27. 가입·로고·경로 스펙 9개 복구 (2026-12-26)

열한 번째 묶음이다. 가입 화면, 팀 로고 대체 표시, 예측 일정, 스토브리그 요약, 주요 화면 경로를 본다. `signup-state-responsive-visual`은 12칸 모두 실패했다. 성공 문구가 #187에서 "회원가입이 완료되었습니다."로 바뀐 것을 스펙이 몰랐다. 나머지 8개는 고치지 않은 앱에서 통과했지만, 결함이 화면에 보이는데도 통과한 것이 많았다.

### 27-1. 고친 결함

| 화면 | 결함 | 수정 |
|---|---|---|
| 예측 일정 | 320px와 390px에서 글자를 200%로 키우면 "전력" 단추가 경기 상태와 홈팀을 덮었다. 320px에서는 기본 글자에서도 "홈" 배지가 단추 밑에 들어갔다 | 글자 크기에 견줘 줄이 좁으면 대진을 다음 줄 전체로 내린다. 320px에서는 배지를 팀명과 한 줄에 둔다 |
| 회원가입 결과 | 가입 단추는 양식 맨 아래, 결과 안내는 맨 위에 있다. 작은 화면에서는 실패 이유도 "인증 메일을 발송했습니다"도 화면 밖이었고, 성공하면 3초 뒤 로그인 화면으로 넘어갔다 | 결과가 나오면 안내가 보이는 자리로 화면을 옮긴다 |
| 회원가입 글자 | 320px·200%에서 "불안정합니/다", "시도해주세/요", "있으신가/요?"처럼 끊겼다 | 낱말 단위로 줄바꿈하고, 아이콘 옆 자리가 좁으면 글을 아이콘 아래로 내린다 |
| 스토브리그 요약 | 200%에서 "TRAD/E", "2099.11/.21"처럼 끊겼다. "현재 조건 기준 이동 건수"는 대비가 2.48이었다 | 안쪽 여백을 화면 너비에 맞추고, 글자색을 진하게 한다 |

스펙도 고쳤다.

- `signup-state-responsive-visual`은 단추를 누른 자리에서 스크롤하지 않아도 결과가 보이는지 확인한다. 단추 색이 바뀌는 도중에 대비를 재지 않도록 기다린다.
- `prediction-schedule-logo-*`는 "전력" 단추가 대진을 가리지 않는지 본다. 예전에는 로고 상자만 재서 단추에 덮인 홈팀을 놓쳤다.
- `offseason-list-findings-capture`는 화면만 찍고 아무것도 확인하지 않았다. 낱말 끊김, 대비, 화면 넘침을 확인한다.
- `url-capture`는 API 요청이 하나라도 있으면 통과했고, 가짜 응답이 처리한 요청은 보지 못했다. 이제 모든 요청을 보고, 화면에 필요한 요청이 나갔는지와 모두 앱 자신의 주소로 가는지 확인한다.
- `page-route-coverage`의 공지 테스트는 상세로 옮겨 간 뒤에 "일반 글은 목록에 없다"를 확인해 늘 통과했다. 목록에서 확인하도록 순서를 바꿨다.
- `p0-ui-qa`와 `team-logo-fallback-visual`은 낱말 끊김과 대비도 본다. 네이버 단추의 흰 글자는 네이버 지침이라 뺐다(`contracts/design-integrity-exceptions-v1.json`과 같은 예외).

### 27-2. 매트릭스 측정 (85 → 32칸)

- A: 본문의 낱말 단위 줄바꿈을 뺌
- B, C: 어두운 테마, 밝은 테마에서만 글자의 대비 부족
- D, E, F: 360~500px, 1024px 이상, 350px 이하에서만 본문이 화면을 벗어남
- G: 단추와 입력칸의 높이가 34px
- H: 200% 글자에서만 이름이 잘림
- I: 예측 일정의 줄 바꿈 수정을 끄고, 320px·기본 글자에서만 가입 안내와 팀명이 끊기거나 잘림
- J: 가입 결과로 화면을 옮기지 않음, KIA 로고 대체 글자가 넘침, 공지 목록에 일반 글이 섞임
- L: SSG 로고 대체 글자가 넘침
- P: LG 로고 대체 글자가 넘침, 일정 API 주소가 틀림, 가입 처리 중에 입력칸이 잠기지 않음
- O: 이 묶음의 앱 수정을 모두 되돌린 앱
- K(대조군): 모서리, 자간, 여백만 조금 바꿈

| 스펙 | O | A | B | C | D | E | F | G | H | I | J | L | P | K(대조군) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| offseason-list-findings-capture | 2/4 | 4/4 | 2/4 | 2/4 | - | - | - | - | 2/4 | - | - | - | - | 0/4 |
| p0-ui-qa | - | 3/9 | - | 9/9 | 6/9 | 3/9 | - | 6/9 | - | - | - | - | - | 0/9 |
| page-route-coverage | - | - | - | - | - | - | - | - | - | - | - | - | - | 0/9 |
| prediction-schedule-logo-other-responsive | 6/12 | - | 6/12 | 6/12 | 4/12 | 4/12 | 4/12 | - | 6/12 | 6/12 | - | 12/12 | - | 0/12 |
| prediction-schedule-logo-responsive | 6/12 | - | 6/12 | 6/12 | 4/12 | 4/12 | 4/12 | - | 6/12 | 6/12 | 12/12 | - | - | 0/12 |
| signup-helper-measurement | - | - | - | - | - | - | - | - | - | - | - | - | - | 0/1 |
| signup-state-responsive-visual | 12/12 | 12/12 | 6/12 | 6/12 | 4/12 | 4/12 | 4/12 | 12/12 | 4/12 | 4/12 | 12/12 | - | 12/12 | 0/12 |
| team-logo-fallback-visual | - | - | 12/24 | 12/24 | 12/24 | - | 12/24 | - | 12/24 | 6/24 | 8/24 | 8/24 | 8/24 | 0/24 |
| url-capture | - | - | - | - | - | - | - | - | - | - | - | - | 1/2 | 0/2 |

- `-`는 그 빌드에서 실패한 칸이 없다는 뜻이다.
- 가입과 일정 스펙은 320/16/밝음, 320/32/어두움, 390/16/어두움, 1280/32/밝음을 남겼다. 로고 스펙은 세 칸이 팀 하나씩을 맡는다.
- `prediction-schedule-logo-responsive`는 팀만 다르고 화면이 `…-other-…`와 같다. 이 스펙에서만 잡힌 것은 KIA 로고(J)뿐이라 한 칸만 남겼다. 이 칸이 놓치는 B, D, E, H는 `…-other-…`의 네 칸이 모두 잡는다.
- `p0-ui-qa`의 430px은 390px이 놓친 것을 하나도 잡지 못해 뺐다.
- 표의 page-route-coverage가 J를 놓친 것을 보고 공지 테스트의 순서가 틀린 것을 찾았고(§27-1), 고친 뒤에는 잡는다. `offseason-list-findings-capture`가 놓친 D와 F도 화면 넘침 단언을 더한 뒤 잡는다.
- 칸이 없는 기능 스펙은 따로 쟀다. R(공지에 일반 글이 섞임, 일기 화면이 다른 주소로 API 요청, 복구 토큰을 빈 값으로 보냄, 공유 예측을 수정할 수 있음, 약관과 개인정보 제목이 뒤바뀜, 북마크·404 단추가 다른 곳으로 감 등)에서 `page-route-coverage`는 9/9, `url-capture`는 1/2가 실패했다. `signup-helper-measurement`는 줄 수를 세는 헬퍼를 두 가지로 망가뜨렸을 때 모두 실패했다.

줄인 32칸은 처음 잡힌 결함을 모두 다시 잡았고, 대조군은 0/32다.

### 27-3. CI 편입

`recovered-state-e2e`의 프로덕션 빌드 쪽에 9개를 더했다.

### 27-4. 남은 것

- 후보 4개가 남았다. 모두 야구장 스펙이다: `stadium-gallery-image-responsive`, `stadium-seatmap-jamsil`, `stadium-seatmap-shared`, `stadium-seatmap`.
- §13-5의 후보 목록에 없던 스펙도 CI 밖에 남아 있다. 예를 들어 `landing-visual`과 `ranking-share-large-text-visual`은 실패한다. 후보를 마친 뒤 따로 정리한다.
- 전체 단위 테스트에서 `StadiumGuideRuntimeSeatMaps.test.ts`의 45개가 결과에 나오지 않을 때가 있다. 그 파일만 돌리면 모두 통과한다.

## 28. 야구장 스펙 4개 복구 (2026-12-27)

열두 번째이자 후보 목록의 마지막 묶음이다. 네 스펙 모두 고치지 않은 앱에서 통과했다. 그러나 구역 상세와 구역 목록은 아무 스펙도 읽지 않아, 9개 구장 모두에서 큰 글자 결함이 그대로 있었다.

### 28-1. 고친 결함

| 화면 | 결함 | 수정 |
|---|---|---|
| 구역 상세(하단 시트, 옆 패널) | 200%에서 구역 이름이 한 글자씩 세로로 쌓이고, 320px에서는 닫기 단추가 화면 밖으로 밀렸다 | 칸 너비를 글자 크기에 견줘, 좁으면 이름을 다음 줄 전체로 내리고 정보 칸을 한 줄로 바꾼다 |
| 창원 좌석도 | 확대 단추 묶음이 두 벌 겹쳐 있어, 320px에서는 확대 단추가 눌리지 않았다 | 지도 위에는 한 벌만 둔다. 전체화면은 그대로다 |
| 여러 구장의 확대 단추 | 휴대폰 200%에서 확대 단추가 지도 밖으로 잘렸다 | 화면 너비에 맞춰 줄이고 줄바꿈한다 |
| 구장 선택 칸 | 휴대폰 200%에서 고른 구장 이름이 잘렸다 | 글자와 여백을 화면 너비에 맞춘다 |
| 구역 찾기 목록 | 잠실, 대전, 사직, 수원에서 구역 이름이 "…"로 잘리거나 낱말이 끊겼다 | 줄바꿈하고 안쪽 여백을 줄인다 |
| 구역·장소 검색 칸 | 안내 문구가 잘렸다 | 안내 문구 크기를 화면 너비에 맞추고, 대구와 창원의 긴 문구는 줄인다 |
| 구장 위치 카드, 처음 방문 안내, 후보 비교 | 200%에서 구장 이름이 한 글자씩 쌓이거나 제목이 눌렸다 | 자리가 좁으면 줄바꿈한다 |
| 시야 사진 안내 | 어두운 테마에서 "+50 포인트"의 대비가 4.23이었다 | 글자색을 밝게 한다 |

스펙도 고쳤다.

- `stadium-seatmap`은 200% 글자에서 9개 구장을 돌며 구역 목록, 구역 상세, 구장 선택 칸을 읽고 닫기와 확대 단추를 누른다.
- `stadium-gallery-image-responsive`는 사진을 둘러싼 구역 상세와 확대 화면의 글자도 읽는다.
- `stadium-seatmap-shared`의 "다른 블록 선택 시 상세패널이 갱신된다"는 상세가 바뀌지 않아도 통과했다. 같은 이름이 지도 위 미리보기에도 나오기 때문이다. 상세 상자 안에서만 찾게 했다. 구역 이름과 등급 확인도 같다.
- "zoom-in 3회"는 최대 배율까지 누르지 않아 상한이 풀려도 통과했다. 끝까지 누르고 단추가 꺼지는지 본다.
- 영문 자료 상태 코드(`MANUAL_BASEBALL_DATA_REQUIRED` 등)는 한 낱말이라 끊김 검사에서 뺐다.

### 28-2. 매트릭스 측정 (55 → 39칸)

- A: 낱말 단위 줄바꿈을 뺌
- B, C: 어두운 테마, 밝은 테마에서만 글자의 대비 부족
- D, E, F: 360~500px, 1024px 이상, 350px 이하에서만 화면을 벗어남
- G: 닫기, 검색, 사진 단추의 높이가 34px
- H: 200% 글자에서만 이름이 잘림
- I: 구역 상세의 줄 바꿈 수정을 끔
- J: 대구 확대와 초기화가 동작하지 않음, 사진 실패 안내가 없음, 대전 지도가 흐림, 고척 시설 안내가 다른 탭을 엶
- L: 대구 최대 배율이 5배, 닫기가 동작하지 않음, 광주 확대가 동작하지 않음, 인천 지도 이름이 틀림, 대전 검색이 일부만 찾음
- P: 대구와 대전 필터가 거르지 않음, 잠실과 인천 확대가 동작하지 않음, 창원 단추가 겹침, 키보드 스크롤이 동작하지 않음
- Q: 잠실 층·위치·등급 필터와 대전 응원석 필터가 거르지 않음, 대구 축소 단추가 최소 배율에서도 켜짐
- R: 사직과 수원 지도를 불러오지 못함, 대구에서 다른 구역을 골라도 상세가 그대로임, 등급 표시 없음, 검색 결과 없음 문구에서 검색어가 빠짐
- S, U, W: 창원 단추 겹침, 인천 확대, 광주 확대를 하나씩만 넣음
- T: 구역 상세만 고치고, 구장 선택 칸과 구역 목록은 고치기 전
- O: 이 묶음의 앱 수정을 모두 되돌린 앱
- K(대조군): 모서리, 자간, 여백만 조금 바꿈

줄인 칸으로 잰 결과다.

| 스펙 | O | A | B | C | D | E | F | G | H | I | J | L | P | Q | R | K(대조군) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| stadium-gallery-image-responsive | 3/3 | 3/3 | 1/3 | 2/3 | 1/3 | 1/3 | 1/3 | 3/3 | 2/3 | 1/3 | 3/3 | - | 1/3 | - | - | 0/3 |
| stadium-seatmap | 3/4 | 3/4 | 1/4 | 2/4 | 1/4 | 1/4 | 1/4 | 2/4 | 3/4 | 3/4 | 3/4 | 3/4 | 3/4 | - | 4/4 | 0/4 |
| stadium-seatmap-jamsil | - | - | - | - | - | - | - | - | - | - | - | - | - | 4/6 | 2/6 | 0/6 |
| stadium-seatmap-shared | (4/26) | - | - | - | - | - | - | - | - | - | 4/26 | 4/26 | 6/26 | 3/26 | 9/26 | 0/26 |

- `-`는 그 빌드에서 실패한 칸이 없다는 뜻이다. S, U, W, T는 `stadium-seatmap`에서만 쟀고 모두 3/4가 실패했다.
- `stadium-seatmap-shared`의 O는 결함을 잡은 것이 아니다. 상세 상자를 가리키는 새 이름이 옛 앱에 없어서 실패한 것이라 §8의 탐지 수에서 뺐다.
- 사진 스펙은 320/32/밝음, 390/16/어두움, 1280/32/밝음을 남겼다. 뺀 9칸은 남긴 칸이 놓친 것을 하나도 잡지 못했다.
- 기능 테스트 7개를 뺐다. 대구의 초기 배율과 1회 확대는 "최대 배율까지" 테스트가, 잠실·광주·인천 확대는 9개 구장을 도는 테스트가(S, U, W로 하나씩 확인), 대구 지도 이름은 9개 구장 지도 테스트의 대구 칸이 똑같이 확인한다. `stadium-seatmap`의 잠실 기본 화면도 9개 구장 테스트에 들어 있다.
- 처음 측정에서 1280px 칸이 Q에서 한 번 실패하고 다음에는 통과했다. 원인을 보니 구역을 고르면 접히는 목록이 우연히 남아 있을 때만 대전의 잘린 이름을 잡은 것이었다. 구역을 고르기 전에 목록을 먼저 읽게 하자 잠실, 사직, 수원의 결함까지 드러났다(§28-1). T는 이 확인이 늘 동작하는지 본 것이다.
- 지도 이름 테스트의 잠실, 대구, 대전, 고척, 광주, 창원 칸은 이번 결함에서 실패하지 않았다. 구장마다 지도가 따로 있어 다른 칸이 대신하지 못하므로 남겼다.

줄인 39칸은 처음 잡힌 결함을 모두 다시 잡았고, 대조군은 0/39다.

### 28-3. CI 편입

`recovered-state-e2e`의 프로덕션 빌드 쪽에 4개를 더했다.

### 28-4. 남은 것

- §13-5의 후보는 모두 끝났다.
- 후보 목록에 없던 스펙은 아직 CI 밖에 있다. 따로 정리한다. `stadium-seatmap-incheon`(1/11)과 `stadium-seatmap-mobile-menu-layer`(1/1)는 이 변경 전의 앱에서도 똑같이 실패한다.
- 휴대폰에서 구장을 바꾸면 데스크톱 배치가 잠깐 그려졌다가 휴대폰 배치로 바뀐다. 이번에는 고치지 않았고, 스펙은 배치가 자리 잡을 때까지 기다린다.

## 29. 통과하지만 CI에 없던 스펙 27개 (2026-12-29)

후보 목록에 없던 CI 밖 스펙을 모두 돌려 보니 27개는 통과했고, 43개는 고쳐야 하며, 3개는 실제 서버가 있어야 한다. 이번에는 통과하는 27개만 다룬다. 통과한다고 결함을 잡는 것은 아니었다. 결함을 넣어 보니 읽지 않는 글자, 늘 참인 확인, 순서에 따라 결과가 바뀌는 확인이 나왔고, 스펙을 고치자 앱의 결함도 드러났다.

### 29-1. 고친 결함

| 화면 | 결함 | 수정 |
|---|---|---|
| 예측 일정 | 다음 날을 미리 불러오다 실패하는 중에 그 날짜를 누르면, 누른 요청까지 같이 실패로 끝났다 | 미리 불러오기를 이어받았다가 실패하면 직접 다시 부른다. 사용자가 부른 요청끼리는 지금처럼 하나로 합친다 |
| 순위 공유 | 카카오 스크립트를 받지 못하면 안내 없이 아무 일도 일어나지 않았다 | 실패로 처리해 안내 문구를 보인다 |
| 오프시즌 홈 | 200% 글자에서 "준PO", "한국시리즈", 구단 이름이 끊겼다 | 낱말 단위로 줄바꿈한다 |
| 로그인 | 320px, 200%에서 "잊으셨나요?"가 끊겼다 | 낱말 단위로 줄바꿈한다 |
| 메이트 신청 관리 | 200%에서 낱말이 끊기고 안내 상자와 단추가 눌렸다 | 겹친 여백을 줄이고 자리가 좁으면 줄바꿈한다 |
| 계정 설정, 시즌 기록 | 200%에서 "연동하기", "이동해요"가 끊겼다 | 낱말 단위로 줄바꿈한다 |

스펙도 고쳤다.

- 큰 글자에서 잘림, 끊김, 겹침을 읽는 확인을 `login-state`, `oauth-callback-states`, `mypage-account-read`, `mate-manage`, `stadium-gallery-query`, `qa-cheer-write`, `qa-offseason`, `oauth-mypage-loaded`, `root-auth-aware`에 더했다.
- `offseason`의 "최신순" 테스트는 단추 글자만 봤고 서버 자료가 이미 최신순이라, 정렬이 뒤집혀도 통과했다. 자료를 거꾸로 주고 순서를 본다. 금액 확인도 "억"이 아니라 두 금액을 본다.
- `chaos-timeout-and-network`는 먼저 뜨는 임시 오류 화면만 보고 끝나, 실제 오류 화면이 원문을 보여 줘도 통과했다. 실제 화면이 다 불러와진 뒤에 본다.
- `prediction-ranking-session-isolation`은 앞 사람의 응답이 늦게 온 적이 없었다. 브라우저가 같은 주소의 요청을 줄 세우기 때문이다. 응답을 받은 뒤 붙잡아 두었다가 다음 사람 화면이 뜬 다음에 놓는다.
- `qa-cheer-write`는 입력 칸이 창 밖으로 나가도 몰랐다. 창이 넘친 내용을 자르기 때문이다. 입력 요소가 창 안에 있는지 본다.
- `prediction-lazy-load`에는 실패하는 미리 불러오기 도중에 누르는 테스트를 더했고, 중계 폴링 테스트는 다음 응답까지 기다린 뒤 횟수를 센다.
- `block`은 늦게 뜬 바닥글이 단추를 밀어 누름이 빗나갈 때가 있어, 바닥글을 기다린다.
- `login-state`는 같은 서버의 요청까지 모두 가로채고 있었다. 이 스펙 다음 차례에 브라우저 연결이 멈춰 남은 스펙이 돌지 못하는 일이 14번 중 4번 있었다. 외부 요청만 가로채게 하자 27번 이어 돌려 한 번도 멈추지 않았다.

### 29-2. 매트릭스 측정 (266 → 155칸)

스펙마다 다른 결함을 한 빌드에 하나씩 모아 넣었다. 주요 내용이다.

- A: 줄바꿈을 막음, 제목이 잘림, 입력 칸 글자가 단추 밑으로 들어감, 차단한 사람에게도 팔로우 단추가 보임, 이전 테마 값을 옮기지 않음, 순서를 바꾸면 한 칸 밀림, 늦게 온 앞 사람의 응답을 받아들임
- B: 비밀번호 보기 단추가 어긋남, 단추 높이 36~38px, 미리 불러오기를 하지 않음, 원문 오류 노출, 안내 칸이 화면보다 넓음, 팔로워 수가 바뀌지 않음, 계정 연동 토큰이 빠짐
- C: 비밀번호 단추와 다시 시도 단추가 작음, 시즌 기록이 화면을 넓힘, 2025년 대진을 2026년 결과로 보임, 채팅방 접근 거부 안내가 없음, 옛 테마 값을 지우지 않음
- D: 오류 화면에 원문 노출, 로그인 뒤 돌아갈 곳을 잊음, 지난 경기와 다음 경기 안내가 뒤바뀜, 수원 구역을 골라도 확대하지 않음, 글 작성 도구 줄이 창보다 넓음
- E: 수원 비교에서 빼기가 동작하지 않음, 차단 목록의 아이디가 틀림, 사람이 바뀌어도 순위를 다시 부르지 않음, 글 입력 칸이 창보다 넓음
- F: 이적 순서가 뒤집힘, 이미 팔로우한 사람도 팔로우 전으로 보임, 어두운 배경색이 틀림, 다음 사람의 순위 화면이 뜨지 않음, 수원 비교가 4개까지 담김
- K(대조군): 간격과 여백만 조금 바꿈

줄인 칸으로 잰 결과다. 값은 실패한 테스트 수다.

| 스펙 | A | B | C | D | E | F | K(대조군) |
|---|---|---|---|---|---|---|---|
| auth-route-visual-capture | - | 2/2 | 1/2 | 1/2 | - | - | 0/2 |
| block | 1/5 | 1/5 | - | 1/5 | 1/5 | - | 0/5 |
| chaos-timeout-and-network | 2/7 | 2/7 | - | 2/7 | - | - | 0/7 |
| dm | 1/6 | 1/6 | 1/6 | - | - | - | 0/6 |
| follow | - | 1/4 | 1/4 | - | - | 2/4 | 0/4 |
| home-scheduled-tab | 2/5 | 2/5 | - | 1/5 | - | - | 0/5 |
| login-state-responsive-visual | 1/2 | 2/2 | - | 1/2 | - | - | 0/2 |
| mate-manage-responsive-visual | 1/2 | 2/2 | 2/2 | - | - | - | 0/2 |
| mypage | 2/32 | 2/32 | - | 1/32 | - | - | 0/32 |
| mypage-account-read-design | 2/2 | 2/2 | 2/2 | - | - | - | 0/2 |
| mypage-keyboard-focus-visibility | 2/2 | 2/2 | 2/2 | - | - | - | 0/2 |
| oauth-callback-states-design | 1/2 | - | 1/2 | 2/2 | - | - | 0/2 |
| oauth-mypage-loaded-visual | 2/2 | 2/2 | 2/2 | 2/2 | - | - | 0/2 |
| offseason | 1/13 | - | 3/13 | - | - | 1/13 | 0/13 |
| prediction-lazy-load | 5/18 | 8/18 | - | 1/18 | - | - | 0/18 |
| prediction-mobile-smoke | 1/11 | 1/11 | - | 1/11 | - | - | 0/11 |
| prediction-preview-card | 1/9 | 1/9 | 2/9 | - | - | - | 0/9 |
| prediction-ranking-reorder-ux | 1/2 | 1/2 | 1/2 | - | - | - | 0/2 |
| prediction-ranking-session-isolation | 1/1 | - | - | - | 1/1 | 1/1 | 0/1 |
| prediction-retry-stability | 1/1 | 1/1 | 1/1 | - | - | - | 0/1 |
| qa-cheer-write-responsive | 2/3 | - | - | 1/3 | 2/3 | - | 0/3 |
| qa-offseason-responsive | 1/4 | 1/4 | 1/4 | - | - | - | 0/4 |
| root-auth-aware-design | 2/2 | 1/2 | 2/2 | - | - | - | 0/2 |
| signup-password-reachability-design | 2/2 | 2/2 | 2/2 | - | - | - | 0/2 |
| stadium-gallery-query-responsive | 1/2 | 2/2 | 2/2 | - | - | - | 0/2 |
| stadium-seatmap-suwon | - | - | - | 5/8 | 1/8 | 2/8 | 0/8 |
| theme-migration | 2/6 | - | 1/6 | - | - | 1/6 | 0/6 |

- `-`는 그 빌드에 해당 스펙의 결함이 없거나, 넣은 결함을 다른 층이 흡수해 화면이 바뀌지 않았다는 뜻이다. 예를 들어 로그인 재설정 링크의 높이(C), 기기 테마 따르기와 이적 목록의 오류 원문(B)은 결함을 넣은 앱도 원래 앱과 똑같이 나왔다. 이런 결함은 탐지 수에 넣지 않았다.
- 칸을 줄인 13개 스펙은 남긴 칸이 위 결함을 모두 잡았다. 따라서 뺀 칸만 잡은 결함은 없다. 대체로 320px/200%/밝음과 1280px/어두움을 남겼다.
- `prediction-preview-card`는 폭 5개를 뺐다. 배치가 바뀌는 360, 768, 1024px은 남겼다.
- 나머지는 테스트마다 다른 동작을 확인하므로 줄이지 않았다.

### 29-3. CI 편입

`recovered-flow-e2e` 작업을 새로 만들었다. 18개는 프로덕션 빌드에서, 소스 모듈을 직접 불러오는 9개는 개발 서버에서 돈다.

### 29-4. 남은 것

- 고쳐야 통과하는 스펙 43개와 실제 서버가 필요한 3개는 아직 CI 밖에 있다. 43개 중 9개는 §30에서 고쳤다.
- 이 워크플로의 `paths`에는 `cypress/e2e` 스펙이 일부만 적혀 있다. 다른 스펙만 고친 PR에서는 UI QA가 돌지 않는다. 전부터 그랬고 이번에 바꾸지 않았다.

## 30. 고쳐야 통과하는 스펙 첫 묶음: 응원과 메시지 9개 (2026-12-30)

§29에서 남긴 43개 중 응원석, 챗봇 목록, 메시지 화면의 9개를 고쳤다.

### 30-1. 고친 결함

| 화면 | 결함 | 수정 |
|---|---|---|
| 메시지 대화 | 첫 불러오기가 503으로 실패하면 "첫 메시지를 보내 보세요" 빈 화면으로 바뀌었다 | 자료가 없는 실패를 빈 목록으로 저장하지 않는다. 오류 안내와 다시 시도 단추가 남는다 |
| 메시지함 | 불러오기 실패가 "대화가 없습니다"로 보였다 | 오류 안내와 다시 시도 단추를 보인다 |
| 챗봇 히스토리, 즐겨찾기 | 불러오기 실패가 "저장된 대화가 없습니다"로 보였다 | 오류 안내와 다시 시도 단추를 보인다 |
| 챗봇 히스토리, 즐겨찾기 | 200% 글자에서 목록이 들어갈 자리가 없었고, 데스크톱 삭제 단추가 44px보다 작았다 | 머리글 아래 전체가 하나로 스크롤된다. 단추를 44px로 키웠다 |
| 대화창 공통 | 창이 열리며 입력 칸이 초점을 잡았는데 닫기 단추로 옮겨, 첫 글자 뒤의 입력이 사라질 때가 있었다 | 창 안에서 이미 초점을 가진 요소를 그대로 둔다 |
| 밀어서 지우는 줄 | 키보드 초점이 가려진 단추로 가도 줄이 열리지 않아 초점이 보이지 않았다 | 가려진 단추가 키보드 초점을 받으면 줄을 연다 |
| 응원 글쓰기 | 200%에서 입력 칸과 도구 줄이 창 밖으로 나갔고, 이모지 창이 화면을 넘었고, 첨부 제거 단추가 작았다 | 자리가 좁으면 줄바꿈하고, 이모지 창 너비를 화면에 맞추고, 단추를 44px로 키웠다 |
| 응원 상세 | 200%에서 작성자, 댓글 입력, 오류 안내의 낱말이 끊기고 뼈대 화면이 넘쳤다 | 낱말 단위로 줄바꿈하고 자리가 좁으면 아래로 내린다 |
| 응원석 탭 | "인기"에 이어 "팔로우"를 빨리 누르면 나중 누름이 사라졌다. 앞 탭의 주소 반영이 대기 중인 전환을 취소했고, 검색어를 주소에 맞추는 처리가 이전 주소로 되돌렸다 | 탭을 눌러 바뀐 주소는 다음 전환을 취소하지 않는다. 검색어가 그대로면 주소를 건드리지 않는다 |
| 북마크 | 320px/200%에서 "게시글을", 데스크톱 옆 안내에서 "저장해보세요."가 끊겼다 | 낱말 단위로 줄바꿈한다 |

스펙도 고쳤다.

- 큰 글자에서 잘림, 끊김, 겹침을 읽는 확인을 북마크, 메시지함, 메시지 대화, 응원 상세, 응원 글쓰기에 더했다. 북마크의 낱말 끊김은 이 확인이 찾았다.
- `inbox-lifecycle`은 실패한 뒤 새로 고침으로만 회복을 확인했다. 이제 다시 시도 단추로 회복하는지 본다.
- `cheer-write-states`는 창이 열릴 때 초점이 글 입력 칸에 있는지 본다.
- `chatbot-saved-lists`는 화면을 찍으면 패널의 등장 애니메이션이 다시 돌아, 안내가 투명한 순간에 재고 있었다. 패널이 보인 뒤에 잰다.
- `cheer-defect-fix-regression`의 새 글 배너 테스트는 멈춘 시계를 응답보다 먼저 넘겨 가끔 실패했다. 글자가 나올 때까지 1ms씩 다시 넘긴다. 탭 테스트에는 "인기"가 주소에 반영되는 순간에 "팔로우"를 누르는 확인을 더했다.
- `cheer-linked-posts`와 `cheer-card-mobile-boundaries`에는 빠진 응답을 더했다. 메뉴는 그려진 직후에 Esc 처리를 등록하므로, 카드 스펙은 두 프레임 뒤에 Esc를 누른다.

### 30-2. 매트릭스 측정 (148 → 48칸)

스펙마다 다른 결함을 한 빌드에 하나씩 모아 넣었다. 주요 내용이다.

- A: 가려진 단추에 초점이 가도 줄이 열리지 않음, 실패를 빈 목록으로 보임, 제거 단추가 24px, 상세의 줄바꿈을 막음, 방장이 아니어도 응원석 공유가 보임
- B: 제목과 뼈대 화면이 화면보다 넓음, 낱말이 끊김, 챗봇 목록이 스크롤되지 않음, 초점이 닫기 단추로 옮겨 감, 마감된 모집이 모집 중으로 보임, 새 글 배너가 뜨면 피드를 다시 만듦
- C: 다시 시도 단추와 삭제 단추가 작음, 입력 칸이 낮음, 카드 본문의 낱말이 끊김
- D: 줄이 24px만 열림, 이름이 보이지 않음, 카드 단추 글자가 넘침, 글쓰기 창이 옆으로 밀림, 다른 모집에 글이 연결됨, 리포스트의 좋아요가 원글로 가지 않음
- E: 이모지 창이 화면보다 넓음, 댓글 입력 줄이 줄바꿈하지 않음, 목록이 화면보다 넓음, 금액의 쉼표가 빠짐, 새 글이 5개 이하면 배너가 뜨지 않음
- K(대조군): 간격, 모서리, 시간만 조금 바꿈

줄인 칸으로 잰 결과다. 값은 실패한 테스트 수다.

| 스펙 | A | B | C | D | E | K(대조군) |
|---|---|---|---|---|---|---|
| bookmarks-image-focus-design | 2/2 | 1/2 | 1/2 | 2/2 | - | 0/2 |
| chatbot-saved-lists-design | 2/2 | 1/2 | 1/2 | 1/2 | 1/2 | 0/2 |
| cheer-card-mobile-boundaries | 4/8 | 4/8 | 3/8 | 1/8 | - | 0/8 |
| cheer-defect-fix-regression | - | 1/20 | - | 1/20 | 1/20 | 0/20 |
| cheer-detail-states-design | 1/2 | 1/2 | 1/2 | 1/2 | 1/2 | 0/2 |
| cheer-linked-posts | 1/8 | 2/8 | - | 1/8 | 1/8 | 0/8 |
| cheer-write-states-design | 1/2 | - | 1/2 | 1/2 | 1/2 | 0/2 |
| dm-conversation-request-states-design | 2/2 | 1/2 | 1/2 | 1/2 | 1/2 | 0/2 |
| inbox-lifecycle-design | 2/2 | 1/2 | 1/2 | 1/2 | 1/2 | 0/2 |

- `-`는 그 빌드에 해당 스펙의 결함이 없거나, 넣은 결함을 다른 층이 흡수해 화면이 바뀌지 않았다는 뜻이다. 이런 결함은 탐지 수에 넣지 않았다. 글쓰기 창의 초점 결함(B)은 `cheer-linked-posts`가 잡고 `cheer-write-states`는 잡지 못했다.
- 칸을 줄인 7개 스펙은 320px/200%/밝음과 1280px/어두움을 남겼고, 남긴 칸이 위 결함을 모두 잡았다. 따라서 뺀 칸만 잡은 결함은 없다. 작은 단추 결함(A의 제거 단추, C)은 200% 글자에서 단추도 같이 커지므로 1280px 칸만 잡았다.
- `cheer-defect-fix-regression`의 탭 결함은 고치기 전 앱에서도 재현해 새 확인이 실패하는 것을 봤다.
- 나머지 두 스펙은 테스트마다 다른 동작을 확인하므로 줄이지 않았다.

### 30-3. CI 편입

9개를 모두 `recovered-flow-e2e`의 프로덕션 빌드 묶음에 넣었다.

CI에서 `cheer-linked-posts` 다음 차례에 브라우저가 연결되지 않아 남은 스펙이 돌지 못하는 일이 두 번 연속 있었다. 화면을 연 뒤 0.5초쯤에 스펙이 끝나면 로컬에서도 같은 멈춤이 났다. 프로덕션 빌드의 서비스 워커는 정적 파일을 뒤에서 다시 받는데, 스펙이 끝날 때 이 요청이 남아 있으면 다음 브라우저가 붙지 못하는 것으로 보인다. 같은 구간을 이어 돌린 결과다.

| 서비스 워커 | 이어 돌린 묶음 | 멈춘 묶음 |
|---|---|---|
| 켬 | 3 | 3 (11~14번째 스펙에서) |
| 끔 | 1 (스펙 40개) | 0 |

9개 스펙은 모두 서비스 워커를 끄고 돈다(`cypress/support/requestIsolation.ts`). 모든 요청을 가로채던 스펙은 앱의 정적 파일을 가로채지 않게 했다(이때의 제외 규칙은 실제로는 듣지 않았고 §32-3에서 고쳤다). 이 스펙들이 보는 화면은 서비스 워커와 관계가 없다.

### 30-4. 남은 것

- 고쳐야 통과하는 스펙 34개와 실제 서버가 필요한 3개는 아직 CI 밖에 있다. 이 중 메이트 6개는 §31에서 고쳤다.
- 댓글 삭제 단추와 신고 단추는 데스크톱에서 32px다. 다른 계약 테스트가 이 크기를 고정하고 있어 바꾸지 않았다.

## 31. 고쳐야 통과하는 스펙 둘째 묶음: 메이트 6개 (2026-12-31)

§30에서 남긴 34개 중 메이트 목록, 신청, 채팅, 좌석 시야 화면의 6개를 고쳤다.

### 31-1. 고친 결함

| 화면 | 결함 | 수정 |
|---|---|---|
| 메이트 채팅 | 사진이 정상으로 떠도 그 아래에 "첨부 이미지를 불러올 수 없습니다"가 늘 보였다. `flex`가 `hidden`을 이겼다 | 숨김이 풀렸을 때만 `flex`를 쓴다 |
| 메이트 채팅 | 200% 글자에서 안내 글이 잘리고 낱말이 끊겼고, 붙어 있는 입력 칸이 화면의 26%를 차지해 대화를 가렸다 | 여백을 화면 폭에 맞춰 줄이고 낱말 단위로 줄바꿈한다. 대화 칸이 15rem보다 좁으면 입력 칸을 고정하지 않는다 |
| 메이트 신청 | 320px에서 키보드로 "티켓 사진 업로드"에 가면 아래 신청 막대가 그 단추를 다 덮었다 | 입력 칸, 업로드, 다시 인증하기에 막대 높이만큼 스크롤 여백을 둔다 |
| 메이트 신청 | 모든 폭에서 낱말이 끊겼고, 200%에서 금액이 눌려 끊겼다 | 낱말 단위로 줄바꿈하고 금액은 자리가 좁으면 아래로 내린다 |
| 메이트 목록 | 빈 목록과 오류 안내의 낱말이 끊겼다 | 낱말 단위로 줄바꿈한다 |
| 좌석 시야 창 | 데스크톱에서 닫기 단추가 36px, 공유 단추가 32px였다 | 44px로 키웠다 |

스펙도 고쳤다.

- 큰 글자에서 잘림, 끊김, 겹침을 읽는 확인을 신청, 채팅, 목록, 로고, 좌석 시야에 더했다.
- 채팅은 사라진 선택자 대신 "마지막 안내가 가려지지 않는다"와 "입력 칸이 대화 위에서 화면의 25%를 넘지 않는다"를 본다. 정상 사진 한 장을 더해 실패 안내가 숨는지도 본다. 결함을 넣어도 스펙이 통과하는 것을 보고 앱의 사진 결함을 찾았다.
- 목록은 바뀐 하단 메뉴 선택자를 쓰고, 다시 시도와 만들기 단추가 44px인지 본다.
- 로고는 바깥 상자와 단추에 같은 시험용 이름이 있어 단추만 고르게 했다.
- 신청 접근 스펙에는 본인인증 상태 응답을 더했다. 신청 화면 스펙은 실제 팀 코드를 쓴다.

### 31-2. 매트릭스 측정 (188 → 34칸)

- A: 신청의 스크롤 여백을 없앰, 채팅 안내가 줄바꿈하지 않음, 목록 안내의 낱말이 끊김, 시야 창의 닫기 단추가 작음, 권한 없음을 삭제된 파티로 안내, 팀 로고가 32px
- B: 신청의 낱말이 끊김, 채팅 입력 칸이 계속 고정됨, 목록 오류를 빈 목록으로 보임, 사진 실패 안내가 없음, 신청 오류의 되돌아가기 단추가 작음, 1280px에서 두 열로 나뉨
- C: 신청 단추 글자가 넘침, 목록의 단추가 작음, 신청 오류 글이 줄바꿈하지 않음, 로고 대체 글자가 두 줄이 됨
- D: 링크가 든 신청 글을 막지 않음, 채팅 사진 실패 안내가 켜지지 않음, 불러오는 중 이름이 바뀜, 시야 안내의 낱말이 끊김, 없는 파티에서 계속 불러오는 중, 경기장 이름 칸이 좁음
- E: 신청에 실패하면 쓴 글이 지워짐, 채팅 머리글이 끊김, 뼈대 카드가 3개, 둘째 사진이 열리지 않음, 되돌아가기 단추에 키보드로 갈 수 없음, 로고 실패를 처리하지 않음
- F: 티켓 업로드와 채팅 보내기 단추에 키보드로 갈 수 없음, 목록의 단추 줄이 화면보다 넓음
- G: 티켓 분석 중 표시가 없음, 없는 파티 안내의 띄어쓰기가 사라짐, 채팅 입력 칸이 화면보다 넓음
- H: 채팅 사진 실패 안내가 늘 보임(고치기 전 코드), 신청의 불러오는 중 화면이 넘침, 1536px에서 두 열로 펴지지 않음
- K(대조군): 간격, 모서리, 그림자만 조금 바꿈

줄인 칸으로 잰 결과다. 값은 실패한 테스트 수다.

| 스펙 | A | B | C | D | E | F | G | H | K(대조군) |
|---|---|---|---|---|---|---|---|---|---|
| mate-apply-access-design | 2/6 | 3/6 | 3/6 | 2/6 | 6/6 | - | 2/6 | - | 0/6 |
| mate-apply-responsive-visual | 1/13 | 10/13 | 5/13 | 2/13 | 2/13 | 4/13 | 2/13 | 2/13 | 0/13 |
| mate-chat-responsive-visual | 2/4 | 2/4 | - | 2/4 | 2/4 | 4/4 | 2/4 | 2/4 | 0/4 |
| mate-compact-logo-responsive | 3/3 | 2/3 | 3/3 | 3/3 | 3/3 | - | - | 1/3 | 0/3 |
| mate-list-state-visual | 3/6 | 2/6 | 2/6 | 2/6 | 2/6 | 1/6 | - | - | 0/6 |
| mate-seat-gallery-responsive | 1/2 | 2/2 | - | 1/2 | 2/2 | - | - | - | 0/2 |

- `-`는 그 빌드에 해당 스펙의 결함이 없거나, 넣은 결함이 스펙이 여는 화면을 바꾸지 않았다는 뜻이다. 채팅의 다시 시도 단추 결함(C)은 다른 크기 규칙이 44px를 지켰다. 확대 창 안에서 초점이 빠지는 결함(C)은 `mate-seat-gallery-responsive`가 잡지 못했다. 이 스펙은 그 키보드 이동을 확인하지 않는다. 이런 결함은 탐지 수에 넣지 않았다.
- 320px/200%/밝음과 1280px/어두움을 남겼다. 신청 화면은 320px/100%에서만 키보드 초점이 신청 막대에 덮이므로 `form-keyboard` 한 칸을 더 남겼다. 이 칸만 A를 잡는다.
- 로고 스펙의 1536px/100%는 두 열 배치를 보는 유일한 칸이고, 이 칸만 H를 잡는다.
- 남긴 칸이 유효한 결함을 모두 잡았다. 전체 188칸은 고친 앱에서 한 번 돌려 모두 통과하는 것을 봤다. 결함 빌드는 남긴 칸으로만 쟀다.

### 31-3. CI 편입

6개를 모두 `recovered-flow-e2e`의 프로덕션 빌드 묶음에 넣었다. §30-3과 같이 서비스 워커를 끄고 돌고, 앱의 정적 파일은 가로채지 않는다.

### 31-4. 남은 것

- 고쳐야 통과하는 스펙 28개와 실제 서버가 필요한 3개는 아직 CI 밖에 있다. 이 중 관리자 4개는 §32에서 고쳤다.
- 메이트 신청과 채팅에는 하단 메뉴가 없는데, 붙어 있는 막대 아래에 메뉴 높이(88px)만큼 빈 자리가 남는다. 이번에는 바꾸지 않았다.

## 32. 고쳐야 통과하는 스펙 셋째 묶음: 관리자 4개 (2026-12-31)

§31에서 남긴 28개 중 관리자 화면의 4개를 고쳤다. `admin`은 고치지 않은 앱에서도 19개가 모두 통과했고, 나머지 셋은 320px/200%에서 실패했다.

### 32-1. 고친 결함

| 화면 | 결함 | 수정 |
|---|---|---|
| 신고·시야뷰 상세 창 | A를 열었다 닫고 B를 열면, 늦게 온 A의 응답이 B 창을 채웠다. 관리자가 다른 신고나 사진을 보고 B를 처리할 수 있었다 | 가장 최근 요청의 응답만 쓴다 |
| 신고·시야뷰 상세 창 | A를 처리하는 동안 창을 닫고 B를 열면, 처리 뒤 재조회한 A가 B 창에 들어갈 수 있었다 | 지금 열린 항목일 때만 다시 조회한다 |
| 신고·시야뷰 목록 | 필터를 빠르게 바꾸면 먼저 보낸 요청의 결과가 나중에 와서 목록을 덮을 수 있었다 | 가장 최근 요청의 응답만 쓴다 |
| 신고·시야뷰·구장 탭 | 여백이 글자 크기를 따라 커져 320px/200%에서 본문이 70px쯤만 남았고, 선택 칸의 글자와 낱말이 잘렸다 | 여백을 px로 두고 폰에서는 다른 관리자 탭과 같은 12px로 맞춘다 |
| 관리자 안내·상세 창 | 오류, 빈 목록, 상세 내용, 정책 안내의 낱말이 끊겼다. "이전", "다음"도 두 줄로 나뉘었다 | 낱말 단위로 줄바꿈하고 두 단추는 나누지 않는다 |
| 장소 삭제 확인 | 제목의 "삭제하시겠습니까?"가 320px/200%의 한 줄보다 길어 끊겼다 | "장소를 삭제할까요?"로 줄였다 |
| 신고 상세 | AI 위험도 분석과 메모 반영 단추가 36px였다 | 44px로 키웠다 |

상세 창의 늦은 응답은 고치기 전 코드에서 새 확인이 실패하는 것을 봤다. 재조회와 목록의 경우는 같은 방식으로 막았고, 화면에서 재현하는 확인은 없다(단위 테스트가 코드의 확인 위치를 본다).

스펙도 고쳤다.

- 세 디자인 스펙은 상태마다 낱말이 끊기거나 이름이 잘리는지 본다. 상세 창에서 이미 닫은 항목의 응답이 늦게 와도 내용이 바뀌지 않는지 본다. 긴 URL과, 상세 창에서 전문을 보여 주는 목록의 미리보기는 뺀다.
- `admin`은 클라이언트 에러 패널을 간격 클래스(`space-y-6`)로 찾고 있어 시험용 이름으로 바꿨다. 푸터를 재는 두 테스트는 화면을 줄인 직후 데스크톱 머리글이 남아 있을 때 재면 실패하므로, 모바일 머리글이 나온 뒤에 잰다.
- `splitWords`는 빗금과 붙임표처럼 가운뎃점에서도 줄이 바뀔 수 있다고 본다.

### 32-2. 매트릭스 측정 (디자인 스펙 36 → 6칸)

- A: 여백과 낱말 줄바꿈을 고치기 전으로 되돌림, 768px부터 클라이언트 에러 패널의 아래 여백이 없음
- B: 분석 단추와 표의 단추가 36px, 스토브리그 패널의 아래 여백이 모자람
- C: 밝은 테마에서 관리자 화면과 창이 밝은 색으로 나옴
- D: 조회 실패를 빈 목록으로 보임, 팀 로고 실패를 처리하지 않음
- E: 늦게 온 상세 응답을 그대로 씀, 구장의 불러오는 중 표시가 세로로 쌓이지 않음, 재조회 실패를 알리지 않음
- F: 상세 창의 낱말이 끊김, 삭제 확인 제목이 김, 스토브리그 패널이 화면보다 넓음
- G: 상세 오류와 사진 실패를 처리하지 않음, 구장 조회 실패 문구가 바뀜, 768px부터 머리글이 화면보다 넓음
- H: 폰에서 머리글이 화면보다 넓음, 1000px부터 클라이언트 에러 패널의 아래 여백이 없음
- K(대조군): 간격과 모서리만 조금 바꿈

줄인 칸으로 잰 결과다. 값은 실패한 테스트 수다.

| 스펙 | A | B | C | D | E | F | G | H | K(대조군) |
|---|---|---|---|---|---|---|---|---|---|
| admin | 1/19 | 4/19 | 1/19 | 1/19 | 1/19 | 2/19 | 6/19 | 7/19 | 0/19 |
| admin-reports-states-design | 1/2 | 1/2 | 2/2 | 2/2 | 2/2 | 1/2 | 2/2 | 1/2 | 0/2 |
| admin-seat-views-states-design | 1/2 | 1/2 | 2/2 | 2/2 | 2/2 | 1/2 | 2/2 | 1/2 | 0/2 |
| admin-stadiums-states-design | 1/2 | 1/2 | 1/2 | 2/2 | 1/2 | 1/2 | 2/2 | 1/2 | 0/2 |

- 디자인 스펙은 12칸 모두로 A~G와 K를 쟀다(이때는 화면을 저장하지 않았다). 여백과 낱말 결함은 200%에서만, 표 단추 크기는 1280px/100%에서만, 구장 창의 색은 밝은 테마에서만 잡힌다. 320px/200%/밝음과 1280px/100%/어두움을 남기면 모두 잡힌다. 390px만 잡은 결함은 없었다.
- `admin`은 테스트마다 다른 동작을 보므로 테스트는 그대로 두고 안의 반복만 줄였다. 탭 화면은 네 벌 중 데스크톱과 밝은 테마 폰, 태블릿 아래 여백은 네 벌 중 1023px/200%를 남겼다. 나눠서 재니 남긴 것이 다른 것이 잡은 결함을 모두 잡았다.

### 32-3. 정적 파일 제외 규칙

§30과 §31에서 "앱의 정적 파일은 가로채지 않는다"고 한 `EXCEPT_LOCAL_STATIC_FILES`가 실제로는 아무것도 빼지 못하고 있었다. Cypress는 정규식을 전체 주소에 대 보고, 맞지 않으면 경로만으로 한 번 더 대 본다. 경로만으로는 규칙이 늘 참이었다. `/login`을 한 번 열어 재니 고치기 전에는 정적 파일 34개가 가로채기를 거쳤고, 고친 뒤에는 0개다.

이번 작업 중에도 다시 연 관리자 화면에서 자바스크립트 파일 응답이 끝까지 오지 않아 한 번 멈췄다. 고친 뒤 이 묶음을 돌리는 동안에는 나타나지 않았고, 디자인 스펙 한 칸은 23~34초에서 12~25초가 됐다. 이 규칙을 쓰는 기존 스펙 13개도 다시 돌려 모두 통과했다. `mate-compact-logo-responsive`는 로고를 일부러 막는 일을 이 규칙 안에서 하고 있어 따로 뗐다.

### 32-4. CI 편입

4개를 모두 `recovered-admin-e2e`의 프로덕션 빌드 묶음에 넣었다. 서비스 워커를 끄고 돈다.

### 32-5. 남은 것

- 고쳐야 통과하는 스펙 24개와 실제 서버가 필요한 3개는 아직 CI 밖에 있다. (24개 중 8개는 §33에서 넣었다.)
- 1280px에서 구장 표가 칸 너비의 합(1216px)보다 좁아 오른쪽의 수정·삭제 단추가 가려진다. 옆으로 밀면 보인다. 이번에는 바꾸지 않았다.

## 33. 고쳐야 통과하는 스펙 넷째 묶음: 마이페이지와 프로필 8개 (2026-12-31)

§32에서 남긴 24개 중 마이페이지와 프로필의 8개를 고쳤다. 고치지 않은 앱에서는 8개 모두 실패했다.

### 33-1. 고친 결함

| 화면 | 결함 | 수정 |
|---|---|---|
| 배지 도감 | 통계를 불러오지 못하면 배지 5개를 모두 "미획득", 기록을 0회로 보였다 | "배지를 불러오지 못했어요"와 "다시 시도"를 보인다 |
| 내 정보 수정 | 저장이 끝나기 전에 다른 화면으로 가면, 저장이 끝난 순간 마이페이지로 끌려왔다 | 화면을 떠났으면 이동하지 않는다. 저장과 완료 안내는 그대로다 |
| 팔로워·팔로잉 목록 | 320px/200%에서 팔로우 단추가 이름을 덮어 이름의 폭이 0이었다 | 자리가 모자라면 단추를 다음 줄로 내리고 이름은 두 줄까지 보인다 |
| 차단 관리 | 320px/200%에서 "차단 해제"가 한 글자씩 네 줄로 섰고 이름이 말줄임으로 잘렸다 | 폰의 좌우 여백을 px로 두고 이름은 줄바꿈한다 |
| 팔로워·팔로잉의 오류·빈 목록 | 320px/200%에서 낱말이 끊겼다 | 낱말 단위로 줄바꿈한다 |
| 프로필 불러오는 중 | 320px/200%에서 화면이 옆으로 넘쳤다 | 자리 표시를 화면 너비에 맞춘다 |
| 차단 해제, 팔로우, 비밀번호 저장·취소, 메시지 보내기, 목록의 닫기·다시 시도 | 데스크톱에서 높이나 폭이 36~43px였다 | 44px로 맞췄다. 같은 크기 규칙을 쓰는 차단 확인 창과 팔로우 메뉴, 마이페이지 빈 화면의 단추도 함께 맞췄다 |
| 사용자 프로필 창 | 닫기 단추에 이름이 없었다 | "닫기"를 붙였다 |

스펙도 고쳤다.

- `mypage-badges-design`은 실패한 뒤에 "미획득" 배지가 그려지기를 기다렸다. 이제 오류 안내가 있고 배지와 숫자가 없는지 보고, "다시 시도"로 도감이 열리는지 본다.
- `profile-role-dialog-design`은 목록의 이름이 가려지거나 잘리지 않는지, "팔로우"가 한 줄인지도 본다.
- `mypage-blocked-users-design`과 `profile-role-dialog-design`은 상태마다 낱말이 끊기는지 본다. 결함을 재고 나서 화면을 보다가 "차단 해제"가 네 줄로 선 것을 찾았고, 두 스펙 모두 통과하고 있었다. 확인을 더하니 고치기 전 앱에서 실패했다. 아래 표는 이 확인을 넣기 전에 잰 값이고, 고친 앱과 대조군은 넣은 뒤 다시 재서 실패가 없다.
- `profile`은 개발 빌드에만 있는 시험용 이름으로 단추를 찾고 있어 접근성 이름으로 바꿨다. 저장 중에 떠나는 경우를 새로 넣었고, 고치기 전 앱에서 실패하는 것을 봤다.
- `profile-legacy-alias-*`는 나중에 생긴 활동 요약 요청을 몰라 실패했다. 응답을 더했다.
- `diary`는 어두운 테마의 색을 보는데 기본 테마가 밝게 바뀌어 있었다. 테마를 지정했다.
- `mypage-blocked-users-design`의 다시 시도 단추는 43.99997px로 재져 실패했다. 같은 스펙의 다른 단추처럼 43.99px부터 통과로 본다.

### 33-2. 매트릭스 측정 (디자인 스펙 120 → 20칸)

- A: 큰 글자용 줄바꿈과 너비 제한을 고치기 전으로 되돌림, 배지 설명을 한 줄로 자름. B: 데스크톱 단추가 36px
- C: 조회 실패를 빈 목록·미획득·없는 사용자로 보임, 떠난 뒤에도 이동함
- D: 어두운 테마에서만 단추가 36px이고 제목이 화면보다 넓음, 마이페이지 바탕색이 밝음. E: 같은 단추와 제목 결함이 밝은 테마에서만 남
- F: 폰에서만 본문이 화면보다 넓음. H: 1024px부터만 본문이 화면보다 넓음
- G: 눈 모양 단추를 Tab으로 갈 수 없음, 얻은 배지를 미획득으로 보임, Esc로 창이 닫히지 않음, 차단 해제가 눌리지 않음, 저장한 소개가 프로필에 반영되지 않음, 직관 결과가 저장되지 않음
- I: 티켓의 열이 채워지지 않음, 팔로우하지 않아도 메시지 단추가 켜짐. J: 경기 없이 저장됨, 잘못된 주소로 글을 부름. L: 고른 기록을 강조하지 않음, 빈 소개 안내가 없음
- K(대조군): 간격과 모서리만 조금 바꿈

줄인 칸으로 잰 결과다. 값은 실패한 테스트 수다. `-`는 결함이 그 화면을 바꾸지 않았거나 재지 않았다는 뜻이다.

| 스펙 | A | B | C | D | E | F | G | H | I | J | L | K(대조군) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| diary | - | - | - | 1/11 | - | - | 3/11 | - | 1/11 | 1/11 | 1/11 | 0/11 |
| profile | - | - | 2/11 | - | - | - | 1/11 | - | 1/11 | 2/11 | 1/11 | 0/11 |
| mypage-badges-design | 1/2 | - | 2/2 | 1/2 | 1/2 | 1/2 | 2/2 | 1/2 | - | - | - | 0/2 |
| mypage-blocked-users-design | 1/2 | 1/2 | 2/2 | 1/2 | 1/2 | - | 2/2 | 1/2 | - | - | - | 0/2 |
| mypage-password-design | 2/4 | 2/4 | - | 2/4 | 2/4 | 2/4 | 4/4 | 2/4 | - | - | - | 0/4 |
| profile-role-dialog-design | 4/8 | 4/8 | 8/8 | 4/8 | 4/8 | 4/8 | 8/8 | 4/8 | - | - | - | 0/8 |
| profile-legacy-alias-design | 1/2 | - | 2/2 | 1/2 | 1/2 | 1/2 | - | 1/2 | - | - | - | 0/2 |
| profile-legacy-alias-recheck-local | 1/2 | - | 2/2 | 1/2 | 1/2 | 1/2 | - | 1/2 | - | - | - | 0/2 |

- 디자인 스펙은 12가지 화면 조건 모두로 A~F와 H를 쟀다(이때는 화면을 저장하지 않았다). 팔로워 목록은 200%에서만, 프로필의 불러오는 중 화면은 320px/200%에서만, 데스크톱 단추는 1280px/100%에서만 잡혔다. 320px/200%/밝음과 1280px/100%/어두움이 다른 칸이 잡은 결함을 모두 잡았고, 390px만 잡은 결함은 없었다.
- 방문자, 본인, 팔로우 중, 차단의 네 역할과 비밀번호 변경·설정은 보는 단추가 달라 그대로 뒀다.
- 첫 대조군은 배지 설명 칸을 4px 넓혔는데 "(10경기+)"가 두 줄로 끊겨 스펙이 실패했다. 실제 결함이라 대조군을 모서리 변경으로 바꾸고 다시 쟀다.

### 33-3. CI 편입

8개를 모두 `recovered-e2e`의 프로덕션 빌드 묶음에 넣었다. 서비스 워커를 끄고 돈다.

### 33-4. 남은 것

- 고쳐야 통과하는 스펙 16개와 실제 서버가 필요한 3개는 아직 CI 밖에 있다. (16개 중 5개는 §34에서 넣었고 1개는 CI 대상이 아니다.)
- 시즌 로그는 조회에 실패해도 "0회 · 승률 0%"로 보인다. 배지와 같은 종류의 결함이지만 이 묶음의 스펙이 보는 화면이 아니라 고치지 않았다. (나중에 고쳤고 `mypage-season-log-read-states`가 지킨다.)
- `profile-legacy-alias-recheck-local`은 `profile-legacy-alias-design`과 같은 화면을 더 느슨하게 봤고 따로 잡는 결함이 없었다. (나중에 지웠다.)

## 34. 고쳐야 통과하는 스펙 다섯째 묶음: 예측과 순위 (2026-12-31)

§33에서 남긴 16개 중 예측과 순위의 6개를 봤다. 5개를 고쳐 넣었고 `prediction-coach-reference-capture`는 넣지 않았다. 이 스펙은 저장소 밖의 시안 HTML을 찍는 도구이고 앱을 열지 않는다. 앱 쪽 확인은 `prediction-coach-visual`이 CI에서 한다.

### 34-1. 고친 결함

앱의 결함은 공유된 시즌 순위 예측 화면에 있었다. 같은 부품을 쓰는 순위예측 탭도 함께 고쳐진다.

| 화면 | 결함 | 수정 |
|---|---|---|
| 시즌 결과 | 320px에서는 기본 글자 크기에서도 틀린 팀의 이름이 "합…"처럼 한 글자만 남았다. 200%에서는 이름, 차이, 실제 순위가 모두 사라졌다 | 자리가 모자라면 결과를 이름 아래로, 그래도 모자라면 이름을 다음 줄로 내린다 |
| 예상 순위 | 320px/200%에서 팀 이름이 "키움 …"으로 잘렸다 | 이름을 낱말 단위로 줄바꿈한다 |
| 정확도 요약 | 320px/200%에서 네 숫자가 칸 밖으로 나갔다 | 좁으면 한 줄에 하나씩 놓는다 |
| 6~10위 숫자, "실제 7위" | 밝은 테마에서 대비가 2.56:1이었다 | 진한 회색으로 바꾼다 |
| 요약 복사 | 단추 높이가 44px보다 작았다 | 44px로 맞춘다 |

스펙도 고쳤다.

- `ranking-share-large-text-visual`은 낱말 끊김, 글자 대비, 요약 복사 단추의 크기도 본다. 6~10위 숫자의 대비 결함은 이 확인으로 찾았다.
- `leaderboard-guest-large-text-visual`은 320px에서도 프로필 사진을 기다렸다. 360px 미만에서는 닉네임 자리를 넓히려고 사진을 일부러 숨기므로, 그 폭에서는 숨겨졌는지 본다.
- 예측 스펙 셋은 "2월 3일 정오"를 실행하는 컴퓨터의 시간대로 정했다. UTC에서는 한국 시간 21시라 경기가 이미 시작돼 투표 단추가 없었다. 한국 시간으로 고정했다.
- `prediction`은 화면이 첫 요청을 보낼 때까지 가짜 시계를 돌리는데, 나중에 생긴 쪽지 개수 요청을 화면의 요청으로 셌다. 그러면 시계가 일찍 멈춰 가끔 불러오는 중에서 끝나지 않았다. 경기나 예측 요청이 나갈 때까지 돌린다. 재시도를 끄고 세 번 돌려 모두 통과했다.
- `prediction`의 첫 요청 횟수 확인은 화면이 그려지기 전에 세고 있어, 같은 경기를 다시 불러오는 결함을 놓쳤다. 투표 단추가 보인 뒤에 센다.
- `prediction-range-recovery`는 바뀐 안내 문구를 몰랐다.
- `prediction-ranking-deferred`는 순위예측 코드가 전혀 내려오지 않기를 기다렸다. 앱은 2.5초 뒤에 미리 받는다. 이제 그보다 일찍 받지 않는지, 통계 요청이 탭을 열기 전에는 없고 연 뒤에는 있는지 본다.

### 34-2. 매트릭스 측정 (디자인 스펙 24 → 4칸)

- A: 순위 줄과 요약을 고치기 전으로 되돌림, 순위표의 이름을 한 줄로 자름. B: 단추가 36px
- C: 조회 실패를 빈 목록으로 보임
- D: 어두운 테마에서만 단추가 36px이고 글자가 흐리고 이름이 잘림. E: 같은 결함이 밝은 테마에서만 남
- F: 폰에서만 줄이 화면보다 넓음. H: 1024px부터만 줄이 화면보다 넓음
- G: 순위예측 코드를 바로 받음, 처음 받은 경기를 버리고 다시 부름, 투표한 뒤 현황을 새로 부르지 않음, 규칙 창이 닫히지 않음, 공유된 순위의 차례가 바뀜
- I: 탭을 열기 전에 통계를 부름, 오류 안내가 개발자용 문구임, 연기된 경기의 투표가 열림. J: 경기 조회 실패를 "예정된 경기 일정이 없습니다"로 보임
- K(대조군): 간격과 모서리만 조금 바꿈

줄인 칸으로 잰 결과다. 값은 실패한 테스트 수다. `-`는 결함이 그 화면을 바꾸지 않았거나 재지 않았다는 뜻이다.

| 스펙 | A | B | C | D | E | F | G | H | I | J | K(대조군) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| prediction | - | - | - | - | - | - | 2/51 | - | 2/51 | 1/51 | 0/51 |
| prediction-range-recovery | - | - | - | - | - | - | - | - | 1/6 | 1/6 | 0/6 |
| prediction-ranking-deferred | - | - | - | - | - | - | 1/1 | - | 1/1 | - | 0/1 |
| leaderboard-guest-large-text-visual | 1/2 | 2/2 | 2/2 | 1/2 | 1/2 | 1/2 | 2/2 | 1/2 | - | - | 0/2 |
| ranking-share-large-text-visual | 2/2 | 2/2 | 2/2 | 1/2 | 1/2 | 1/2 | 2/2 | 1/2 | - | - | 0/2 |

- 두 디자인 스펙은 12가지 화면 조건 모두로 A~I와 K를 쟀다. 320px/200%/밝음과 1280px/100%/어두움이 다른 칸이 잡은 결함을 모두 잡았고, 390px만 잡은 결함은 없었다.
- 예측 스펙 셋은 화면 조건을 나눠 돌지 않아 줄일 칸이 없다.

### 34-3. CI 편입

5개를 `recovered-e2e`의 프로덕션 빌드 묶음에 넣었다. 서비스 워커를 끄고 돈다. `prediction`은 기존대로 CI에서 두 번까지 다시 시도한다.

### 34-4. 남은 것

- 고쳐야 통과하는 스펙 10개와 실제 서버가 필요한 3개는 아직 CI 밖에 있다. (10개 중 9개는 §35에서 넣었고 1개는 CI 대상이 아니다.)

## 35. 고쳐야 통과하는 스펙 여섯째 묶음: 공개 화면, 인증, 구장 (2026-12-31)

§34에서 남긴 10개를 모두 봤다. 9개를 고쳐 CI에 넣었다. `oauth-native-key-calibration`은 기대값만 바로잡고 넣지 않았다. 정적 파일에 단추 하나를 놓고 Cypress의 키 입력을 재는 스펙이라 앱의 결함을 잡을 수 없다.

### 35-1. 고친 결함

| 화면 | 결함 | 수정 |
|---|---|---|
| 공지사항 | 쪽 번호를 누르면 화면은 맨 위로 가는데 키보드 초점은 아래 쪽 번호에 남았다. 폰의 큰 글자에서는 하단 메뉴에 가리거나 화면 밖이었다 | 초점도 맨 위 "공지사항" 제목으로 옮긴다 |
| 약관·개인정보처리방침 | 폰의 큰 글자에서 제목이 "기술적 / ·관리적"으로 나뉘어 가운뎃점이 줄 맨 앞에 왔다 | 가운뎃점을 앞말에 붙인다 |

나머지는 앱이 의도대로 바뀐 뒤 스펙이 따라오지 못한 것이다.

- `landing-visual`: 움직임을 줄인 설정에서는 티커가 멈춰 있어 일시정지 단추를 숨긴다. 그 설정에서는 숨겨졌는지 본다. 단추의 크기는 움직임을 켠 `landing-preview-responsive-visual`이 본다.
- `landing-preview-responsive-visual`: 티커 단추는 `aria-pressed` 대신 이름을 바꿔 상태를 알린다. 이름으로 본다.
- `signup-helper-copy-regression`: 비밀번호 보기 단추가 폰에서도 입력칸 안에 들어간다(#208). 겹침을 막는 대신 단추가 입력한 글자를 가리는지 본다.
- `public-navbar-lazy-load`: 챗봇 탭의 이름은 "BEGA"다. 메뉴 코드를 미리 받는지는 상단바가 그려지기 전에 세고 있어 결함을 놓쳤다. 상단바가 보인 뒤에 센다.
- `stadium-seatmap-incheon`: 로그인한 뒤 보던 구장(`/stadium/INCHEON`)으로 돌아온다.
- `stadium-seatmap-mobile-menu-layer`: 메뉴 내용이 내려오기 전에 재고 있었다. 링크가 나타난 뒤에 잰다.
- `theme-page-visual`: 새로 생긴 조회 7개(쪽지 개수, 구단 이적 요약, 응원 결과, 주간 요약, 라이벌, 연승, 오늘의 구장)에 가짜 응답이 없었다. 채워서 새 카드도 함께 본다.

### 35-2. 매트릭스 측정

- A: 이번에 고친 앱 코드를 되돌림, 티커와 비밀번호 단추가 작음, 하단 메뉴 이름을 한 줄로 자름, 인천 좌석도가 확대되지 않음, 좌석 시트가 메뉴 위로 올라옴
- B: 폰에서만 본문이 화면보다 넓음, 메뉴 코드를 바로 받음, 메뉴가 좌석 시트 아래에 깔림, 로그인한 뒤 홈으로 감
- C: 어두운 테마에서만 단추가 36px이고 제목의 낱말이 끊기고 바닥글이 넓음. D: 같은 결함이 밝은 테마에서만 남
- E: 1024px부터만 본문이 화면보다 넓음. F: 큰 글자에서만 넓음
- G: 티커와 자동 전환이 멈추지 않음, 비밀번호가 보이지 않음, 공지를 키보드로 고를 수 없음, 약관 제목 단계가 건너뜀, 하단 메뉴 글자가 커지지 않음, 좌석도 두 번 누르기가 듣지 않음
- L: 메뉴 링크가 눌리지 않음, 메뉴 코드를 미리 받음, 챗봇 탭의 이름이 "열기"뿐임
- K(대조군): 글자 간격과 모서리만 조금 바꿈

줄이기 전 조합으로 잰 결과다. 값은 실패한 테스트 수다. `-`는 재지 않았다는 뜻이다.

| 스펙 | A | B | C | D | E | F | G | L | K(대조군) |
|---|---|---|---|---|---|---|---|---|---|
| landing-visual | 0/36 | 7/36 | 0/36 | 0/36 | 5/36 | 4/36 | 1/36 | - | 0/36 |
| landing-preview-responsive-visual | 12/12 | 8/12 | 6/12 | 6/12 | 4/12 | 4/12 | 12/12 | - | 0/12 |
| legal-heading-semantic-design | 4/24 | 16/24 | 12/24 | 12/24 | 8/24 | 8/24 | 24/24 | - | 0/24 |
| notice-native-keyboard-design | 12/12 | 8/12 | 6/12 | 6/12 | 2/12 | 4/12 | 12/12 | - | 0/12 |
| signup-helper-copy-regression | 12/12 | 8/12 | 6/12 | 6/12 | 2/12 | 4/12 | 12/12 | - | 0/12 |
| public-navbar-lazy-load | 1/2 | 1/2 | 0/2 | 0/2 | 0/2 | 0/2 | 1/2 | 2/2 | 0/2 |
| stadium-seatmap-incheon | 2/11 | 1/11 | 0/11 | 0/11 | 0/11 | 0/11 | 1/11 | - | 0/11 |
| stadium-seatmap-mobile-menu-layer | 1/1 | 1/1 | 0/1 | 0/1 | 0/1 | 0/1 | 0/1 | 1/1 | 0/1 |
| theme-page-visual | - | 80/100 | 50/100 | 50/100 | 20/100 | 40/100 | - | - | 0/100 |

- 0인 칸은 그 결함이 그 스펙의 화면을 바꾸지 않은 경우다. §8의 결함 수는 하나라도 잡은 결함만 센다.
- 320px/200%/밝음과 1280px/200%/어두움이 다른 칸이 잡은 결함을 모두 잡았다. 1280px의 결함 E는 공지와 회원가입에서 200%에서만 보여 100% 칸 대신 200% 칸을 남겼다. 약관은 두 문서를 각각 이 두 조건으로 본다.
- `theme-page-visual`은 열 화면 모두에서 320px/200%/밝음과 1280px/100%/어두움이 다른 칸이 잡은 결함을 모두 잡았다. 결함이 있는 칸마다 오래 기다려, 결함 C~F와 대조군은 기다리는 시간을 4초로 줄여 쟀다.
- 상단바와 구장 스펙은 화면 조건을 나눠 돌지 않아 줄일 칸이 없다.

### 35-3. CI 편입

9개를 `recovered-flow-e2e`의 프로덕션 빌드 묶음에 넣었다. 서비스 워커를 끄고 돈다.

### 35-4. 남은 것

- 고쳐야 통과하는 스펙은 이제 없다. 실제 서버가 필요한 3개(`chatbot-real`, `security-surface-real`, `websocket-real`)와 앱을 검사하지 않는 도구 2개(`oauth-native-key-calibration`, `prediction-coach-reference-capture`)만 CI 밖에 있다.

## 36. CI 대기 시간 (2027-01-01)

최근 실행 16번의 시간을 쟀다. PR이 기다리는 시간은 `recovered-state-e2e`(21~29분)가 정하고, 나머지 작업은 모두 16분 안에 끝났다.

- `recovered-state-e2e`에 몰려 있던 메이트·마이페이지·예측·구장 스펙을 `recovered-mate-prediction-e2e`로 나눠 동시에 돌린다. 도는 스펙은 그대로다.
- `recovered-flow-e2e`는 9~15분을 오간다. 느린 실행에서는 스펙이 대부분 약 1.4배씩 고르게 느려지고 고정 시간을 기다리는 `chaos-timeout-and-network`만 그대로였다. 코드가 아니라 배정된 CI 서버의 속도 차이로 본다.
- 이 작업에서 가장 오래 걸리는 `mypage`(1분 30초~2분 30초)는 프로덕션 빌드로 돌려도 빨라지지 않아(로컬 2분 27초, 개발 서버 2분 31초) 그대로 뒀다.
- 나눈 뒤 첫 CI에서 `mate-manage-delete-entry`가 외부 요청 `rr2---sn-….gvt1.com` 때문에 실패했다. Electron이 켜질 때 맞춤법 사전을 `redirector.gvt1.com`에서 받는데, 응답이 늦으면 그 실행의 첫 스펙에 외부 요청으로 잡힌다. 늦은 응답을 흉내 내 같은 실패를 재현했고, `scripts/ci-cypress-included.sh`에서 그 주소를 막았다.
