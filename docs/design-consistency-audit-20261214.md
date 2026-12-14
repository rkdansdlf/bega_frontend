# BEGA 프론트엔드 정합성·AI Slop 감사 — 2026-12-14

## 1. 요약

- **작업 전 상태**:
  - 이 감사는 origin/main `84eccbf46`을 기준으로 했다.
  - 깨끗한 checkout에서 tsc, OpenAPI 타입 검사, AI 스트림 타입 검사, build, bundle guard가 모두 통과했다.
  - unit은 2,930건 중 2건이 실패했다. 두 건 모두 환경 문제다(아래 6절).
- **핵심 발견**: 야구 도메인 정합성 결함 3건(P0)이다. 미확정·중단 경기와 비시즌 시즌 연도를 사용자에게 틀리게 보여 준다.
  - 홈 경기 카드: `SUSPENDED`·`DELAYED` 경기에 부분 점수가 있으면 "종료", 승/패 색상, "결과 보기"를 표시했다.
  - 예측 화면(`getGameStatus`)과 일정 미리보기: `UNRESOLVED_MISSING`·`SUSPENDED`·`DELAYED`를 "경기 종료"/"경기 진행중"/"예정"으로 표시했다.
  - 비시즌 페이지: 2025 시즌으로 하드코딩되어 있었다. 2026-12-14에 실제 로컬 백엔드로 접속하면 "2026 시즌 · 시즌 진행 중"이 표시됐다.
- **수정**: 위 3건을 고쳤다. 같은 화면의 장식성 slop도 제거했다.
  - 클릭할 수 없는 카드의 hover 효과
  - glow blob, 정적 아이콘의 pulse
  - 근거 없는 "Breaking" 배지, 이모지
- **남은 위험**:
  - `fetchLeagueStartDates`의 silent fallback (OPEN-1, 후속 커밋에서 FIXED)
  - 프로덕션에서 쓰이지 않는 중복 카드 컴포넌트 (OPEN-2, 후속 커밋에서 FIXED)
- **판정**: APPROVE WITH CONDITIONS. 코드 수정과 로컬 검증은 끝났다. 변경은 worktree 브랜치에 커밋하지 않은 상태로 있고, push·PR·배포는 하지 않았다.

## 2. 저장소 검증

| 항목 | 값 |
|---|---|
| 기준 HEAD / origin/main | `84eccbf462437894ee6d10a6b643f83274d11a03` |
| 작업 브랜치 | `claude/consistency-audit-design-hardening` (격리 worktree) |
| 기존 checkout | `fix/bug-audit-phase2-and-password-reset`. 다른 작업자의 미커밋 변경 101건이 있어 건드리지 않았다. 공용 `node_modules`는 symlink로 읽기만 했다. |
| 이전 PR 반영 | FE #134·#137·#138·#139·#140, BE #74·#75·#77, AI #41·#47 모두 MERGED. FE main에 포함되어 있다. |
| 회귀 확인 | 비밀번호 재설정 토큰 fragment 처리(`passwordResetToken.ts`) 유지 |
| | Kakao InfoWindow `escapeHtml`(`kakaoMap.ts:22`) 유지 |
| | 주변 검색 stale callback 가드(`useStadiumGuide.ts:80-118`) 유지 |
| | SEO 82/82 통과 |
| | OpenAPI 생성 타입이 백엔드 main 계약과 일치 |
| 열린 PR | FE #142, #143 (같이가요). 이번 변경과 겹치는 파일이 없다. |

## 3. 발견 사항

| ID | 심각도 | 분류 | 위치 | 내용 | 근거 | 상태 |
|---|---|---|---|---|---|---|
| F-01 | P0 | Domain Consistency | `src/components/home/HomeGameCard.tsx` | SUSPENDED/DELAYED → UNKNOWN 처리. 점수가 있으면 "종료"·승패 색·"결과 보기", 0:0이면 "무승부"를 표시했다. 알 수 없는 상태도 같은 경로를 탔다. | 브라우저 before/after (mock fixture). `HomeGameCard.status.test.tsx`는 수정 전 5건 실패, 수정 후 8건 통과. | FIXED |
| F-02 | P0 | Domain Consistency | `src/utils/predictionStatus.ts` | UNRESOLVED_MISSING·SUSPENDED·DELAYED가 점수가 있으면 COMPLETED("경기 종료"), 시작 시각이 지나면 "경기 진행중"으로 판정됐다. | `predictionStatus.test.ts` 신규 6건이 수정 전 6건 모두 실패 | FIXED |
| F-03 | P1 | Domain Consistency | `src/utils/predictionSchedulePreviewModel.ts` | F-02 수정 후 일정 미리보기가 위 상태를 "예정 3:1"로 표시했다. 독립 리뷰에서 발견했다. | 신규 테스트 3건 | FIXED |
| F-04 | P0 | Domain Consistency | `OffSeasonHome.tsx` 외 4개 파일 | 시즌 연도가 2025로 하드코딩되어 있었다(메타·순위 2025, 이적 필터 2024-11-01, 개막 2026-03-28). 2026-12에 "2026 시즌 · 시즌 진행 중", "2025-26 스토브리그"가 표시됐다. 내부적으로도 연도가 서로 맞지 않았다. | 실제 로컬 백엔드 before/after. 요청이 `metadata?year=2026`, `rankings/2026`으로 바뀐 것을 확인했다. | FIXED |
| F-05 | P2 | Interaction Slop | `OffSeasonHomeNewsRuntime.tsx` | 클릭할 수 없는 이적 카드에 hover 이동·그림자·제목색 변경·장식 blob 확대(150%)가 있었다. 링크처럼 보이는 착시를 준다. | 코드상 onClick·링크 없음 | FIXED |
| F-06 | P2 | Visual/Content Slop | `OffSeasonHomePrimaryRuntime.tsx`, `OffSeasonHomeNewsRuntime.tsx`, `OffSeasonList.tsx` | blur-3xl glow, 정적 아이콘 pulse, ⚾ 이모지가 있었다. 비어 있는 목록에도 고정 "Breaking" 배지가 붙었다. 영문 "Stove League Tracker"는 연도도 틀렸다. | 스크린샷 | FIXED |
| F-07 | P2 | Accessibility | `HomeGameCard.tsx` | LIVE 경기 aria-label이 "1 패, 2 승"으로 승패를 읽었다. 기존 결함이다. | 신규 테스트 | FIXED |
| F-08 | P3 | Domain Consistency | `HomeGameCard.tsx` | `gameStatusKr`가 원본 코드("SUSPENDED")와 같으면 그대로 노출될 수 있다. 백엔드 main은 한글로 매핑하므로 방어 코드로만 넣었다. | 신규 테스트 | FIXED |
| OPEN-1 | P1 | API Contract / Priority 0 | `src/api/home.ts`, `src/utils/home.ts`, `src/components/HomeRuntime.tsx` | 리그 시작일 조회가 실패하면(`MANUAL_BASEBALL_DATA_REQUIRED` 포함) 연도만 바꾼 기본 날짜(03-22·10-06·10-26)로 대체했다. 홈 bootstrap이 409로 실패하면 이 추정 날짜로 포스트시즌·한국시리즈 탭을 띄웠고, 이 값을 서버 데이터처럼 localStorage에 저장했다. 또 서버가 포스트시즌 시작일을 null로 주면 실제 값도 캐시에 저장되지 않았다. | 실제 로컬 백엔드(league-start-dates 409)로 수정 전: 탭 4개, 저장값 `2026-03-22/10-06/10-26` → 수정 후: 탭 2개(정규시즌·예정경기), 저장값 없음, manual-data 안내 유지. 신규 테스트 7건(API 2건은 수정 전 코드에서 실패 확인) | FIXED |
| OPEN-2 | P3 | Code Slop | `src/components/GameCard.tsx`, `src/components/ScheduledGameCard.tsx` | 프로덕션 importer가 없다. 테스트와 visual-qa에서만 참조한다. FE #135는 이 미사용 `GameCard`만 고쳤다. | 두 파일과 `GameCard.test.tsx` 삭제. visual-qa 어댑터 2개(`home.game-card-default`, `home.scheduled-game-card`), 상태 계약 5건, 분류 6건, page profile glob, `mobileUiuxBatch` 단언 1개를 같이 지웠다. 홈 카드 하네스는 이미 `HomeGameCard`에 있다. 시나리오 수 기대값 93857→93605, 컴포넌트 수 511→509는 지운 두 컴포넌트 몫(252개, 2개)과 정확히 일치함을 이전 커밋 기준으로 확인했다. tsc 0, unit 2946/2944(실패 2건은 기존 경로 문제), visual-qa inventory·states·contract, build, bundle:guard 통과 | FIXED |
| OPEN-3 | P3 | Code Slop | `src/utils/prediction.ts`, `src/utils/homeSeasonLogic.ts` | `prediction.ts` 아래쪽에 `predictionStatus.ts`·`predictionDates.ts`와 중복된 경기 상태·날짜 함수 10개(KST 미적용 `getGameStatus` 포함)가 남아 있었고, `resolveRankingSeasonYear`·`getInitialRankingSeasonYear`(11~12월에 전년도 반환)도 importer가 없었다. | 전부 제거(356줄). 유일한 타입 import(`AdvancedMatchCard`의 `GameStatusCode`)는 동일한 `predictionStatus` 타입으로 교체. tsc 0, unit 2960/2958(실패 2건은 기존 경로 문제), inventory·build·bundle:guard 통과 | FIXED |
| OPEN-4 | P3 | Design System | 여러 파일 | `uiux:policy:check`가 style drift 159건으로 실패한다. 거의 전부(134줄)가 `bf94d5573`이 `p-3` 같은 토큰을 `p-[12px]` 같은 px 고정값으로 바꾸면서 생겼다. | 정확히 같은 값의 토큰이 있는 115건(178곳)을 치환했다(Tailwind 4px 단위, `--touch-target-min`, `--space-*`, `--font-body-size`). 390px `/terms`에서 하단 탭바 좌우 8px·목록 왼쪽 여백 24px가 그대로임을 확인했다. 남은 44건은 오퍼레이터 결정에 따라 정리했다. `--space-4`(0.25rem)·`--space-12`(0.75rem) 토큰을 추가해 4px·12px 계열 51곳을 바꾸고, 12px radius는 기존 `--radius-base`로 바꿨다. 토큰이 없는 일회성 값 7종(Mate.css 6px·2px는 main #154가 `theme()`로 바꿔 예외에서 뺐다)과, PR #147과 겹치는 Navbar·PublicNavbar의 style 줄·라벨 값은 사유와 담당자를 적어 기준선 예외로 등록했다. drift 0, `uiux:policy:test` 24/24, 390px `/login`에서 계산값(4px·12px)이 그대로임을 확인했다. | FIXED |

## 4. 디자인 변경

- **경기 카드 상태**:
  - 중단·지연은 연기·취소와 같은 amber "변동" 계열로 표시한다.
  - 점수는 COMPLETED/DRAW/LIVE일 때만 결과로 취급한다.
  - 대가: 중단 경기의 부분 점수가 홈 카드에서 숨겨진다. 확정되지 않은 승패를 단정하지 않으려고 이 방식을 택했다.
- **비시즌 개막 카드**:
  - 그라데이션과 glow를 기존 토큰 `bg-primary-deep`(#173b34)으로 바꿨다.
  - 개막일은 오퍼레이터가 확인한 맵(`KBO_VERIFIED_OPENING_DAYS`)에 있을 때만 D-day를 표시한다. 없으면 "개막일 미정"을 표시한다. 추정 날짜는 쓰지 않는다(Priority 0).
- **스크린샷** (`docs/design-consistency-evidence/20261214/`):
  - `home-game-card-status-390-{before,after}-mock.jpg`: mock fixture, 390px, light
  - `home-game-card-offseason-news-1440-dark-after-mock.png`: mock, 1440px, dark
  - `offseason-390-dark-{before,after}-local-backend.jpg`: 로컬 백엔드 실데이터. 2026-12-14 기준, 390px, dark.

## 5. 정합성 매트릭스 (이번 범위)

판정 기준: 직접 실행했거나 화면을 본 것만 PASS로 적었다. 보지 않은 항목은 UNVERIFIED다.

| 페이지 | API | 토큰 | 컴포넌트 | 레이아웃 | 모바일 | 다크 | A11y | 상태 |
|---|---|---|---|---|---|---|---|---|
| 홈 경기 카드 | PASS (상태 계약 대조) | PASS | PASS | PASS | PASS 390 | PASS 1440 | PASS aria 테스트 | PASS |
| 예측 상태·일정 미리보기 | PASS | — | UNVERIFIED (브라우저 미확인) | UNVERIFIED | UNVERIFIED | UNVERIFIED | — | PARTIAL |
| 비시즌 홈 | PASS (year=2026) | PASS | PASS | PASS | PASS 390 | PASS | PASS | PASS |
| 비시즌 목록 | — | PASS | — | UNVERIFIED | UNVERIFIED | UNVERIFIED | — | PARTIAL |
| 그 외 페이지 | 감사 범위 밖 | | | | | | | UNVERIFIED |

## 6. 테스트·성능 근거

실행 환경과 조건:
- Node v24.22.1(Zed 번들)로 실행했다. 프로젝트 요구는 Node 22다. Node 22로 재현하지는 않았다.
- build는 CI와 같은 `VITE_*` 값으로 실행했다.
- OpenAPI 검사에는 백엔드 origin/main의 `contracts/openapi.json`을 썼다.

| 검사 | Baseline (origin/main) | Final | 비고 |
|---|---|---|---|
| tsc --noEmit | 0 errors | 0 errors | |
| api:types:check | up to date | up to date | |
| test:api-contract | 5/5 | 5/5 | |
| test:seo | 82/82 | 82/82 | |
| unit (`test:unit`과 같은 glob) | 2930 중 2928 통과, 2 실패 | 2955 중 2952 통과, 3 실패 | 실패 내역은 아래 |
| visual-qa:contract:check | — | valid | |
| uiux:policy:check | 실패 (drift 159) | 실패 (drift 159, 동일) | 기존 |
| build | 성공 | 성공 | |
| bundle:guard | 153 budgets ok | 153 budgets ok | 예산은 바꾸지 않았다 |

unit 실패 3건:
- 2건(`MyPageConnectionContract.test.ts`): 테스트가 `../bega_backend`를 checkout 기준 상대 경로로 읽는다. 격리 worktree 옆에는 그 폴더가 없다. 백엔드 main 소스를 해당 경로에 두면 4/4 통과한다.
- 1건(`MateListControlLeaves.mobile.test.tsx`): flaky다. origin/main에서 단독으로 4번 돌리면 1번 실패한다.
- 신규 테스트는 25건이다.

- **E2E (Cypress/Playwright)**: 실행하지 않았다. UNVERIFIED.
- **Firefox/WebKit**: 실행하지 않았다. BLOCKED. 브라우저 검증은 Chromium 기반 앱 내 브라우저만 썼다.
- **Lighthouse/CWV**: 측정하지 않았다.

## 7. 남은 작업

| 우선순위 | 항목 | 원인 | 후속 작업 | 소유 | 완료 조건 |
|---|---|---|---|---|---|
| P1 | 2027 개막일 | 데이터가 없다 | 확정되면 `KBO_VERIFIED_OPENING_DAYS`에 추가 | 오퍼레이터 | D-day 표시 |
| P2 | E2E·다중 브라우저 | 이번 세션에서 실행하지 않음 | `test:e2e:*`, Playwright 실행 | FE | CI 통과 |
| P3 | 테스트 환경 경로 | worktree에서 백엔드 경로를 찾지 못함 | `BACKEND_ROOT` env 등으로 경로 주입 | FE | worktree에서 통과 |

## 8. 최종 판정

**APPROVE WITH CONDITIONS**

- 코드 수정: 완료
- 독립 검증: 별도 리뷰 에이전트가 수행했다. 7건을 지적했고, 그중 1건(백엔드 라벨 누락)은 오래된 로컬 백엔드 브랜치를 근거로 한 오탐이었다(방어 코드만 F-08로 추가). 5건을 수정했고, 1건(중복 `getGameStatus`)은 OPEN-3으로 기록했다.
- 배포: 하지 않았다.
- 조건: CI의 E2E·브라우저 매트릭스 통과. (OPEN-1은 사용자 승인 후 수정 완료)
