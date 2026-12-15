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
  - "compact at 200%" 테스트(스크롤 후 캡슐 폭 1180 > 1100): 간헐 실패다. 단독 실행은 main과 브랜치 각 3회 모두 통과, 전체 실행에서는 main 3회 중 1회, 브랜치 9회(CI 2회 포함) 중 4회 실패했다. 실패 화면은 스크롤한 뒤 페이지가 맨 위로 돌아가 있었다. 캡슐 폭은 두 트리에서 같다(펼침 1180, 축소 1040). 원인은 아직 찾지 못했고 테스트는 그대로 두었다.
- CI는 Cypress 스펙 246개 중 약 22개만 실행한다. 통과 수 2천여 건이 화면 범위를 대표하지 않는 이유다.
- `uiux:policy:check`가 main에서 실패하던 62건은 같은 값의 Tailwind 토큰으로 바꾸거나 사유와 담당을 적어 기준선에 올려 해결했다.
- 규칙은 한 줄 라벨, 초록 계열 브랜드 색 등 범위를 좁혀 오탐을 막았다. 여러 줄 카드의 정렬이나 중립색 일관성은 아직 판정하지 않는다. 이 공백은 픽셀 비교가 일부 메우지만, 기준 이미지에 없는 화면과 상태는 여전히 보지 못한다.
