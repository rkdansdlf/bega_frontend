# 디자인 정합성 재검증 — 2026-11-28 (2026-11-29 업데이트)

## Home 정상 표시 합성 상태

- 기존 Home 합성 fixture를 사용한 반응형 테스트가 14/14 통과했습니다. 320/390/1280px, 16/32px 글자, 라이트/다크와 모바일·데스크톱 보조 패널 배치를 확인했습니다.
- 320/390px에서 실제 순위 행을 고정 하단 메뉴 위로 스크롤할 수 있는지 추가 확인했습니다. 16/32px, 두 테마 모두 8px 안전 여유 기준을 통과했고 관측 여유는 11.84–12.25px였습니다.
- 임시 네트워크 가드는 모든 테스트에서 외부 요청 0건·쓰기 요청 0건을 기록했습니다. 실제 백엔드, DB, 외부 야구 데이터, 사용자 데이터는 사용하지 않았습니다.
- [전체 검증 기록과 캡처](artifacts/home-normal-state-current-20261128-r1/README.md)

## Home 경기 카드 메타데이터 current-source 재검증 — 2026-11-29

- 320/390/1280px × 16/32px 글자 × light/dark 합성 Cypress 회귀가 **12/12 통과**했습니다. 긴 구장·리그 표시의 줄바꿈과 잘림, 화면 넘침, 선택 가능 카드의 접근성 이름, 종료 경기 점수·승패 정보를 확인했습니다.
- 종료 경기 접근성 검증은 test wrapper가 아니라 실제 버튼 역할 카드 요소를 대상으로 합니다. 화면 캡처 12개와 조건 기록 12개를 저장했습니다.
- Home API는 합성 응답만 사용했고 쓰기·미등록 API 요청은 0건입니다. Pretendard CDN 요청은 기대된 외부 요청으로 별도 기록하면서 실제 fetch는 차단했습니다. [최신 증거와 재현 명령](artifacts/home-game-card-metadata-recheck-20261129-final3/README.md)

## 승인 대기 UI 문제

- 32px 글자에서 Home 순위 카드의 팀명이 모바일과 데스크톱 모두 말줄임 처리됩니다. 320px에서는 팀명 영역이 0px, 390px에서는 17–18px, 1280px에서도 0px로 측정됐습니다. 두 테마에서 재현됐습니다.
- DOM 측정과 대표 캡처는 위 증거 자료에 저장했습니다. 제품 코드는 변경하지 않았습니다. 팀명과 순위 수치를 유지하면서 순위 행을 재배치하는 프런트 수정과 합성 회귀 테스트가 필요하며, 구현 범위 승인 후 진행합니다.
- 2026-11-28 재확인에서 Home 순위 컴포넌트·컨테이너와 해당 Cypress spec의 현재 SHA-256이 증거 자료의 측정 입력과 일치했습니다. 이 잘림 판정은 현재 소스에도 적용됩니다.
- 브라우저 주입 CSS 후보를 320/390/1280px × 32px 글자 × 양 테마에서 비교했고 **6/6** 통과했습니다. 팀명 영역은 67–68px(320px), 137–138px(390px), 162–163px(1280px)로 확보됐고, 단어 중간 줄바꿈·가로 넘침·데이터 변경은 없었습니다. 후보 CSS는 테스트에서만 주입됐으며 제품 코드는 그대로입니다. 제품 적용은 승인 대기입니다. [후보 전후 캡처와 측정](artifacts/home-ranking-label-layout-candidate-20261128-r4/README.md)
- 최신 rebuilt bundle에서도 같은 합성 후보를 **6/6** 재검증했습니다. 기준 캡처에서 이름 상자는 320/1280px에서 0px, 390px에서 17–18px이었고, 주입 후보에서는 67–68px, 162–163px, 137–138px였습니다. 12개 최신 캡처와 조건 기록은 [Home 후보 rebuilt-bundle 재검증](artifacts/home-ranking-label-current-20261129-r2/README.md)에 저장했습니다. 후보는 Cypress 안에서만 적용했으며 제품 수정 승인은 여전히 대기 중입니다.
- 2026-11-29 r7-agent에서 기록한 **6/6** 후보는 팀명 폭만 검사했고 행 안의 세로 잘림은 검사하지 않았습니다. 1280px 캡처를 재검토해 고정 65px 행에서 이름·승률 내용이 겹치는 문제를 확인했습니다. 이 후보는 완전한 레이아웃 통과 근거로 사용하지 않습니다.
- 2026-11-30에 row bounds·통계와 팀명 겹침·다음 행 겹침을 Cypress에 추가했습니다. 첫 후보는 1280px 양 테마에서 고정 65px 행에 잘려 **4/6**으로 실패했습니다. 브라우저 주입 후보에 자동 높이와 세로 여백을 반영한 뒤 **6/6** 통과했습니다. 마지막 행의 도달성 검사에서 숨겨진 중복 행을 선택하는 테스트 오류를 고친 뒤, 마지막 팀명을 모바일 하단 메뉴 위로 스크롤하고 중심 hit-test가 되는지도 **6/6** 확인했습니다. 12개 캡처와 6개 조건 기록은 [최신 후보 재검증](artifacts/home-ranking-label-current-20261130-r2/README.md)에 저장했습니다. 1280px 행은 225–257px로 커져 데스크톱 밀도가 낮아집니다. 제품 CSS 적용은 이 밀도 절충을 포함한 별도 승인 대기 중입니다.

## 전체 인수 상태

The latest rebuilt current-worktree bundle scan passed **684/684** representative route/viewport/state scenarios with zero affected scenarios, issues, or scan errors across all 38 scoped route patterns, 320/390/768/1280px viewports, light/dark themes, 16/32px root text, and seven supported targeted states. The latest evidence is the [r6 scan artifact](artifacts/sitewide-visual-qa-current-20261129-r6/README.md), with 1,475 app/build/scanner source hashes and 553 isolated bundle hashes verified. This remains geometry/route-load evidence rather than full route-specific acceptance. Connected normal-data rendering, approved-reference parity, uncovered guest/state combinations, and route-specific findings remain open. The overall design consistency goal is **ACTIVE / INCOMPLETE**.

## Latest current-worktree route geometry scan — 2026-11-29 (r6)

- The rebuilt latest worktree passed **684/684** scenarios across 38 scoped route patterns, with zero affected scenarios, zero issues, and zero scan errors: 608 base route/viewport/theme/text combinations plus 76 supported targeted-state combinations.
- The isolated Vite build transformed 5,792 modules and produced 553 files. It used 320×844, 390×844, 768×1024, and 1280×900; light/dark; and 16/32px root text. Source and bundle manifests cover 1,475 source/build/scanner inputs and all 553 output files.
- The scan used a loopback preview at `127.0.0.1:5323`, a proxy to closed port 9, and `VISUAL_QA_ALLOW_API=0`; off-origin requests were blocked. It wrote JSON/HTML only, no screenshots. The preview was stopped after the run.
- The isolated Vite build succeeded; the full `npm run build` bundle-size budget gate was not run. This generic geometry scan does not clear component-level findings, route-specific state/focus acceptance, pending implementation approvals, connected normal-data presentation, or approved-reference parity. [r6 report, source/bundle hashes, commands, and checksums](artifacts/sitewide-visual-qa-current-20261129-r6/README.md).

## Latest current-worktree route geometry scan — 2026-11-29 (r7-agent)

- Rebuilt and scanned the current worktree after 9 of 1,475 r6 source fingerprints no longer matched. The refreshed scan passed **684/684** scenarios across all 38 scoped route patterns: 608 base route/view combinations plus 76 supported targeted-state combinations; zero affected scenarios, issues, or scan errors.
- The isolated Vite build transformed 5,794 modules and emitted 553 files. SHA-256 manifests now match all 1,475 current source inputs, all 553 bundle files, and the saved JSON/HTML reports.
- The scan used 320×844, 390×844, 768×1024, and 1280×900; light/dark themes; 16/32px root text; a loopback preview at `127.0.0.1:5324`; a proxy to closed port 9; and `VISUAL_QA_ALLOW_API=0`. It generated JSON/HTML only, no screenshots. Closed-proxy WebSocket attempts were logged as `ECONNREFUSED`; the scanner recorded no route or scan errors. No backend, database, provider, production service, external baseball data, real account, or user data was used.
- This geometry scan does not establish route-specific loading/normal/empty/error/fallback states, detailed keyboard/focus acceptance, native browser zoom/safe-area behavior, connected normal-data presentation, or approved-reference parity. The full `npm run build` bundle-size budget gate was not run. Overall design acceptance remains **ACTIVE / INCOMPLETE**. [r7-agent report, source/bundle hashes, commands, and checksums](artifacts/sitewide-visual-qa-current-20261129-r7-agent/README.md).

## Previous current-worktree route geometry scan — 2026-11-29 (r4)

- The scan passed **684/684** scenarios: 608 base route/viewport/theme/text combinations across all 38 scoped routes plus 76 supported targeted-state combinations. The report records zero affected scenarios, zero issues, and zero scan errors.
- The isolated current-worktree Vite build transformed 5,792 modules and produced 552 files. Coverage used 320×844, 390×844, 768×1024, and 1280×900; light/dark; 16/32px root text; and seven supported width-scoped states.
- The scan used loopback preview `127.0.0.1:5320`, a closed-port proxy target (port 9), synthetic fixtures, and `VISUAL_QA_ALLOW_API=0`. It wrote JSON/HTML reports only and no screenshots. The preview was stopped after the scan.
- The isolated Vite build succeeded; the full `npm run build` bundle-size budget gate was not run in this scan. Generic route geometry does not clear component-level findings, keyboard/focus acceptance, page-specific state gaps, pending implementation approvals, connected normal-data presentation, or approved-reference parity. [r4 report, coverage, reproduction command, source hashes, and bundle hashes](artifacts/sitewide-visual-qa-current-20261129-r4/README.md).

## Previous current-bundle representative scan — 2026-11-29 (r3)

- The scan passed **684/684** scenarios: 608 base route/viewport/theme/text combinations across 38 scoped routes, plus 76 supported targeted-state combinations. It recorded zero affected scenarios, issues, or scan errors.
- The served `dist/` tree contained 558 files with canonical SHA-256 `0dcd186ded60a8d4328b9ce1466ceb4879651f1b6b7a59b9f6fc226a33febea7`, matching the current Admin stadium/place r3 evidence. Coverage used 320×844, 390×844, 768×1024, and 1280×900; light/dark; 16/32px root text; and seven width-scoped states.
- Vite client compilation completed during preview startup, but the overall frontend build command exited nonzero at the bundle-size guard for existing CSS/chunk/route budgets; this scan is not a full build pass.
- The scan used a loopback-only preview at `127.0.0.1:5318`, a closed-port proxy target (port 9), synthetic fixtures, and `VISUAL_QA_ALLOW_API=0`. It wrote JSON/HTML reports but no screenshots. The preview was stopped after the run.
- This generic scan does not clear component-level findings, keyboard/focus acceptance, page-specific state gaps, pending implementation approvals, connected normal-data presentation, or approved-reference parity. [r3 report, exact coverage, reproduction command, and integrity manifests](artifacts/sitewide-visual-qa-current-20261129-r3/README.md).

## Previous representative scan — 2026-11-29 (r2)

- The current production Vite client compiled successfully and the representative scan passed **684/684** scenarios: 38 route patterns, four viewport profiles (320×844, 390×844, 768×1024, 1280×900), two themes, two root text sizes, and seven supported targeted states. There were zero affected scenarios, findings, or scan errors.
- The scanned `dist/` tree contained 558 files with SHA-256 `066df363fe1abc1ba628b6424b601fc90602fc90ab12dee9a778ed44853866a9`. The previous 3,028-scenario artifact is retained as broader historical coverage for a different bundle fingerprint.
- The scan used a loopback-only preview and a closed-port API proxy with API access disabled and synthetic fixtures. It emitted JSON/HTML reports but no screenshots; route-specific visual captures remain linked from the acceptance matrix.
- This scan does not clear known component-level findings such as text clipping that the generic geometry probe does not identify, nor pending implementation approvals. [Coverage, commands, and integrity manifests](artifacts/sitewide-visual-qa-representative-current-20261129-r2/README.md).

## Previous expanded sitewide geometry scan — 2026-11-29

- The earlier static bundle scan covered **3,028 scenarios**: 38 scoped route patterns, 18 viewport profiles, both themes, 16/32px root text, and seven supported targeted UI states. Every scenario passed with zero issues and zero scan errors on that bundle.
- The production Vite build compiled successfully, but `npm run build:base` exited at `bundle-guard` on current-worktree CSS, chunk, and route-size budget diagnostics, before SEO prerender/sitemap steps. A direct production Vite build supplied the static bundle used for the scan.
- The preview and API proxy were loopback-only; the proxy target was closed port 9, API access was disabled, and fixtures were synthetic. No backend, DB, provider, production service, external baseball data, or real user data was used.
- These generic checks do not replace route-specific state/focus/fallback acceptance, nor do they resolve known page-level findings. [Historical report, scope, commands, and integrity files](artifacts/sitewide-visual-qa-expanded-current-20261128-r1/README.md).

## Stadium Guide current-source states

- Static production bundle compilation passed, followed by Cypress **12/12** across 320/390/1280px × 16/32px × light/dark synthetic conditions.
- All 12 condition records report zero visual findings. The checks cover copy clipping/bounds, horizontal overflow, 44px control size and reachability, and stadium/place error-to-empty/data/search recovery.
- 324 captures and per-condition records are saved in [the Stadium verification artifact](artifacts/stadium-state-current-20261128-r1/README.md). Every condition ended with zero unmocked writes. The preview was loopback-only and all fixture data was synthetic.

## Stadium SeatView gallery current-source recheck

- Cypress passed **12/12** synthetic image states and **12/12** synthetic query states across 320/390/1280px × 16/32px × light/dark. Broken-image fallback, failed-image lightbox, and 503-versus-healthy-empty display had zero recorded findings.
- Short-height and focus regression passed **16/16** in WebKit and **16/16** in Chromium, including 320×480, keyboard scrolling through failure copy, focus containment/restoration, and accessible fallback. The runs saved 192 screenshots total; application/browser writes and page errors were zero. Synthetic auth reissue requests were intercepted and counted separately.
- The isolated Vite build compiled 5,791 modules. API and image outcomes were synthetic; off-origin requests were blocked. No backend, database, provider, production service, real image or user data was used.
- This verifies current synthetic UI behavior, not connected image delivery or approved-reference parity. [Run details, captures, condition records, commands, and hashes](artifacts/stadium-gallery-current-20261128-r1/README.md)

## Admin Offseason desktop enlarged-text filter

- The filter component matches the prior successful fix. The Cypress spec had changed since that earlier record, so the approved 12-condition matrix was rebuilt and rerun against current source on 2026-11-28: **12/12 passed** across 320/390/1280px × 16/32px × light/dark requests.
- At 1280px / 32px, all six filter groups occupy separate full-width rows. Search text space is 866px; the section/team selected-option measurements also pass. Loading, 503 failure, healthy-empty, populated, cached-data-after-failure, and recovery states were checked with synthetic fixtures.
- No new product edit was needed. The recheck recorded zero findings, zero mutation requests, and zero unexpected API/auth reads; see [the current Admin Offseason recheck artifact](artifacts/admin-offseason-current-recheck-20261128-r1/README.md).
- After the additional desktop enlarged-text approval, reran the current-source 12-condition Cypress matrix: **12/12 passed**. The fresh run again measured 866px of search text space and 890px available in each selector, with zero findings or writes. The new [evidence bundle](artifacts/admin-offseason-filter-zoom-current-20261128-r1/README.md) includes all 108 captures and 12 condition records; [the 1280px / 32px light capture](artifacts/admin-offseason-filter-zoom-current-20261128-r1/admin-offseason-read-states-design.cy.ts/offseason-1280-32-light-populated-filters.png) shows the reflow.
- A prior current-component rerun passed 12/12 after unrelated Offseason state/spacing changes. Its capture folder was later reused and is now marked superseded; use the clean r4 run below for the current evidence.
- After the latest desktop enlarged-text approval, reran all 12 conditions against the live worktree via a loopback-only Vite dev server. The issue did not reproduce: at 1280px / 32px, search text space measured 866px, both selectors had 890px for their selected labels, and the six filter groups occupied six distinct rows in both themes. This responsive reflow was already present, so no additional source edit was needed. All records show zero findings, mutations, and unexpected API/auth reads; [r3 captures and condition records](artifacts/admin-offseason-filter-zoom-current-20261128-r3/README.md).
- Repeated that matrix in a clean, isolated `r4` evidence directory: **12/12 passed** again, with 108 screenshots and 12 condition records. The source hashes match the documented responsive component and test; no product edit was needed. [Isolated r4 evidence and checksums](artifacts/admin-offseason-filter-zoom-current-20261128-r4/README.md). The reused `r2` directory contains mixed captures and is explicitly marked superseded.
- Freshly reran the approved matrix against the current worktree: **12/12 passed**. At 1280px / 32px, both themes show six full-width filter rows, 866px search text space, and 890px available in each selector; zero findings, mutation requests, and unexpected API/auth reads were recorded. No additional product edit was needed. [Fresh r6 captures, condition records, reproduction command, and hashes](artifacts/admin-offseason-filter-zoom-current-20261128-r6/README.md).
- After the desktop enlarged-filter approval, reran the same current-source matrix once more: **12/12 passed** with 108 captures. The 1280px / 32px measurements again show 866px for search text and 890px per selector, with six distinct rows in both themes. No product edit was needed; all records report zero findings, writes, and unexpected reads. [Fresh r7 evidence and checksums](artifacts/admin-offseason-filter-zoom-current-20261128-r7/README.md).
- On 2026-11-29, the approved matrix was rerun against the current static bundle: **12/12 passed** with 108 captures and 12 condition records. At 1280px / 32px, both themes again show six full-width rows, 866px of search text space, and 890px per selector; findings, writes, and unexpected reads are all zero. The responsive filter grid already present in the worktree satisfies the approved reflow, so no additional product edit was needed. [Fresh 11/29 evidence](artifacts/admin-offseason-filter-desktop-20261129-current/README.md).

## Notification popover current-source state and browser recheck

- The popover's 320px / 32px layout overlapped the mobile dock by 31.80px. The notification menu now uses the fixed dock as its bottom boundary, and its vertical position stays within the viewport after scrolling.
- After the fix, Cypress passed **57/57** across populated/empty/loading/error, short-height and resize conditions. Exact-size Chromium/WebKit browser verification passed **20/20** across 320×480/844, 390×480/844 and 1280×900, 32px root text, both themes, with no dock overlap, horizontal overflow, unreachable notification rows or page errors. Minimum measured clearance above the dock is 16px.
- Cypress standard-height PNGs remain 633px tall, so the exact-size Playwright captures are the visual review evidence. API calls were intercepted, and no backend, real data or external service was used.
- [Run details, commands, captures and hashes](artifacts/notification-popover-goal-current-20261128-r1/README.md)

## Current-source sitewide geometry sweep

- Rebuilt the current frontend and scanned 520/520 scenarios: 38 configured route entries × 320/390/1280px × light/dark × 16/32px, plus 64 registered interaction states. Result: 0 affected, 0 geometry issues, 0 scan errors.
- The route sweep covers shared page geometry; it does not replace page-specific loading/normal/empty/error/fallback, detailed keyboard, native zoom/safe-area, or design-reference acceptance. Admin content remains covered by targeted Admin checks.
- `/oauth/callback?state=visual-qa` passed at the `/oauth/callback` pathname. The scanner records `window.location.pathname` only, so the query is omitted from `actualPath`; OAuth state processing is not covered by this geometry scan. `/mypage/@testuser` passed after the intentional legacy redirect to `/profile/@testuser`, which is asserted by the route contract test.
- [Current-source sitewide report and evidence](artifacts/sitewide-visual-qa-current-20261128-r1/README.md)

## Post-notification current-source geometry recheck (r2)

- After the notification popover boundary/scroll fix, rebuilt the frontend into an isolated temporary directory and reran the same sitewide scanner against the current source. All **520/520** scenarios passed: 38 route entries × 3 viewport sizes × 2 themes × 2 root text sizes, plus 64 registered interaction-state runs. The report records **0 affected scenarios, 0 geometry issues, and 0 scan errors**.
- The coverage includes Home, auth, prediction, Mate, cheer, stadium, leaderboard, notices/legal pages, My Page, profile/messages, and Admin routes, plus public/authenticated mobile menus, Mate filter, My Page ticket/chatbot/stats states, and Stadium seat-map states.
- The preview listened only on `127.0.0.1:5301`; synthetic API fixtures were intercepted and the API proxy target was the closed loopback port 1. No backend, database, provider, production service, real account/user data, external baseball data, or write operation was used. The scanner created no issue screenshots.
- The sweep confirms shared geometry did not regress after the notification fix. It does not close the previously recorded Home ranking team-label finding, and it does not cover every page-specific content/state, detailed keyboard flow, native zoom/safe areas, connected normal data, or approved-reference parity. Overall design acceptance remains **ACTIVE / INCOMPLETE**.
- [r2 scanner report, reproduction steps, and integrity hashes](artifacts/sitewide-visual-qa-current-20261128-r2/README.md)

## Tablet and wide-desktop current-source geometry sweep (r3)

- Verified the r2 source-input manifest against the current worktree (**1455/1455 hashes**) and reused that isolated production bundle. Expanded the full scan to six widths: 320×844, 390×844, 768×1024, 1024×900, 1280×900, and 1440×900, with light/dark and 16/32px root text.
- All **1004/1004** scenarios passed: 38 route entries × 6 viewports × 2 themes × 2 text sizes (912 route scenarios), plus 92 registered interaction-state runs. The report records 0 affected scenarios, 0 geometry issues, and 0 scan errors.
- The wider matrix exercised Admin and Offseason routes at tablet and large-desktop widths, in addition to the previously covered mobile/desktop widths. The seven registered interaction states include mobile menus, the Mate filter sheet, My Page ticket/chatbot/stats states, and the Stadium seat-map route; viewport constraints limit each state to its declared width range.
- This scanner checks shared page geometry and does not detect every clipped/truncated text node. The separately measured Home ranking team-label finding and Admin AI status-label readability finding remain unresolved. It also does not prove all page-specific data states, detailed keyboard flows, native zoom/safe-area behavior, connected normal-data appearance, or approved-reference parity. Overall design acceptance remains **ACTIVE / INCOMPLETE**.
- [r3 expanded-width report, reproduction steps, and integrity hashes](artifacts/sitewide-visual-qa-current-20261128-r3/README.md)

## Current-source sitewide geometry recheck (r4)

- Rebuilt the frontend after the r3 source manifest showed three changed inputs (`CheerEdit.tsx` and the two visual-QA state-adapter files). The rebuilt bundle completed the six-viewport sweep: **1004/1004** scenarios passed across 38 route entries and 92 registered interaction-state runs, with **0 affected scenarios, 0 geometry issues, and 0 scan errors**.
- This recheck includes 320/390/768/1024/1280/1440px, light/dark, and 16/32px root text. The unauthenticated `/admin` route redirects to `/login`; authenticated Admin surfaces remain covered by targeted synthetic suites.
- Preview was loopback-only and its API proxy targeted closed port 1. No backend, database, provider, production service, real user data, external baseball data, or write operation was used. No issue screenshots were created for this zero-finding scan.
- Shared geometry results do not replace text-truncation census, page-specific loading/normal/empty/error/fallback, detailed keyboard, native zoom/safe-area, connected-data, or approved-reference checks. Overall design acceptance remains **ACTIVE / INCOMPLETE**.
- [r4 report, reproduction steps, source manifest, and artifact hashes](artifacts/sitewide-visual-qa-current-20261128-r4/README.md)

## Current-source sitewide geometry recheck (r6)

- The earlier r4 evidence is superseded because its bundle predates current public recovery assets and its source manifest omitted `public/` files and `package-lock.json`. r5 expanded the manifest to 1,472 inputs and passed 1004/1004, but six input hashes later differed; see the [r5 supersession note](artifacts/sitewide-visual-qa-current-20261128-r5/SUPERSEDED.md).
- Rebuilt from the current 1,472-input manifest and reran the same six-viewport matrix: **1004/1004** passed across 38 route entries and 92 registered interaction-state runs, with **0 affected scenarios, 0 geometry issues, and 0 scan errors**. The source manifest stayed unchanged through the build and scan; an independent rebuild produced the same 552-file output tree.
- The preview and API proxy were loopback-only. No backend, database, provider, production service, external baseball data, real user data, or write operation was used.
- This shared-geometry result does not resolve the recorded Home ranking text truncation or other page-specific findings, and it does not establish connected normal-data display or approved-reference parity. Overall design acceptance remains **ACTIVE / INCOMPLETE**.
- [r6 current-source report, reproduction steps, source manifest, and integrity hashes](artifacts/sitewide-visual-qa-current-20261128-r6/README.md)

## Visible text truncation census (r1)

- Reused the isolated, previously source-hash-verified frontend bundle and scanned all 38 configured routes at 320/390px, 32px root text, light/dark: **152/152** conditions rendered on the expected route, with **0 route/runtime errors** and **0 document horizontal-overflow cases**.
- A direct-text census recorded 316 raw observations. After filtering screen-reader-only labels, decorative watermarks, zero-size wrappers, and repeated rows, 19 nonzero-box candidate signatures remained; 15 had measured scroll overflow, all using CSS ellipsis or line clamping. The probe does not propagate hidden/transparent state from every ancestor, so these counts are diagnostic candidates, not confirmed visible defects.
- The targeted screenshots show `/leaderboard` names reduced to short prefixes and score values cut off at 320px / 32px. The row keeps the full strings in the DOM, but the visual values are difficult to read. This is a new unresolved UI finding; no product code changed. The other sampled ellipses (message previews, author handles, venue metadata, and long excerpts) were not classified as defects from this scan alone.
- The full geometry scanner intentionally skips ellipsis and line-clamp elements. Therefore the 1004/1004 geometry pass does not cover every text-readability case. The independent census complements that scan but does not compute browser-native accessible names.
- The targeted capture run saved 24 screenshots across 320/390px and both themes, with 0 route mismatches and 0 non-read requests. API responses were synthetic, and no backend, database, provider, real user data, or write operation was used.
- Home ranking labels still need a product CSS change; the test-only row reflow now passes 6/6 including scroll/hit reachability, with approval pending for its 225–257px desktop rows. Admin AI status labels also remain unresolved. Overall design acceptance remains **ACTIVE / INCOMPLETE**.
- [Census summary and raw measurements](artifacts/visible-text-census-current-20261128-r1/README.md)
- [Targeted screenshots and route index](artifacts/visible-text-census-current-20261128-r2/README.md)

## Expanded visible text census (r3)

- Expanded the same synthetic direct-text census to 320/390/1280px and 16/32px root text across light/dark: **456/456** route conditions rendered without route/runtime errors; global horizontal overflow remained **0**.
- The probe recorded 836 observations and 93 route/selector/text signatures. After filtering obvious hidden/decorative/zero-size candidates and repeated rows, 17 candidates with measured scroll overflow remained; all use CSS ellipsis or line clamping. Ancestor visibility is not fully propagated, so these remain candidates rather than a confirmed-defect count.
- The `/leaderboard` mobile finding reproduces at 320/390px: player-name text is reduced to a short prefix and score digits are cut off. A 320px / 32px capture is saved in the targeted artifact. The proposed two-line reflow remains pending approval; no product source was changed.
- Rechecked current source hashes: `LeaderboardRow.tsx` and `RetroLeaderboard.tsx` match their respective entries in the 1,455-file build manifest. The row still applies `nowrap`/ellipsis to both fields. Across the 12 synthetic 320/390/1280px × 16/32px × light/dark conditions, at 320px the name box is 50px wide against 193px content (143px clipped), and at 390px it is 113px wide (80px clipped); the 80px score box needs 85px. Document overflow remains zero, so the page-level geometry scan does not catch this internal clipping. [Targeted capture](artifacts/visible-text-census-current-20261128-r2/leaderboard-320-light.png).
- Freshly compared both component hashes with the current r6 production-build input manifest; they still match exactly. The mobile name/score truncation is therefore confirmed against the current worktree as well as the earlier 12-condition measurement.
- Prepared a browser-injected CSS candidate without changing product source. It passed 12/12 synthetic conditions: at 320px the name box grows from 50px to 138px and the full score gets 182px; at 390px the name has 201px and score has 245px. All text fits, and the 1280px baseline geometry is unchanged. The reflow remains pending approval. [Candidate script, measurements, and before/after captures](artifacts/leaderboard-row-reflow-candidate-20261128-r1/README.md).
- This scan covers route-load states only. Interactive tabs/overlays, connected data, native zoom/safe-area behavior, and approved design-reference parity remain outside its scope. Overall design acceptance remains **ACTIVE / INCOMPLETE**.
- [Expanded measurements, method limits, and checksums](artifacts/visible-text-census-current-20261128-r3/README.md)

## Leaderboard name and score mobile reflow — 2026-11-29

- The strengthened fixture reproduced the existing player-name and score clipping in **8/12** baseline conditions (320/390px × 16/32px × light/dark); all four 1280px conditions passed.
- The approved two-row mobile layout is now in `LeaderboardRow`. The current production bundle passed the synthetic Cypress matrix **12/12**. It covers loading, healthy-empty, populated data, failed-avatar fallback, rules overlay, query failure, recovery, and cached data after a failed refetch.
- Name and score text remain fully visible in the measured states. The final row clears the fixed mobile navigation by **23.75–39.75px** in the eight mobile conditions. The run recorded zero findings, API writes, and unexpected API/auth reads; no backend or real data was used.
- [Current-source captures, 12 condition records, commands, and hashes](artifacts/leaderboard-row-reflow-current-20261129-r1/README.md)

## Current-source 320px reflow sweep

- The isolated offline audit passed **43/43**: 38 routes plus 2 navigation overlays and 3 keyboard-submit cases. It recorded zero failures and zero untrusted measurements at 320 CSS px with 16px and 32px root text. API requests were stubbed, external HTTP(S) traffic was blocked, and WebSockets were closed.
- This tool checks page-level horizontal overflow and selected interactions. It does not comprehensively catch internal text clipping/ellipsis or compare themes, so this result does not supersede the page-specific text findings or close design acceptance.
- [Route report, captures, limits, reproduction, and hashes](artifacts/reflow-320-current-20261128-r1/README.md)

## Admin role-confirmation dialog baseline — 2026-11-28 (superseded)

- Re-ran the existing synthetic Cypress diagnostic against the hash-verified current bundle across 320/390/1280px × 16/32px × light/dark. All **12 conditions fail their final no-findings assertion** and preserve observations for the existing UI findings; this is a reproduced product-design gap, not a new backend/API failure.
- The lazy-loaded fallback retains focus on the background role selector in 12/12. The resolved dialog uses a white surface for all six requested-light cases despite the Admin dark-only policy. At 1280px / 16px, the reason input is 36px high and Cancel/Confirm are 40.5px in both requested themes; Close is 44×44. After Cancel, the source role selector's center is obstructed in the 1280px / 32px cases in both themes.
- The synthetic viewer and target accounts are fictional. The final promotion/demotion confirmation is never activated; the run recorded 0 writes, 0 unexpected API/auth reads, and 12 blocked off-origin requests. No backend, database, provider, production service, or real account/data was used.
- At this baseline, the dialog-only dark theme, local 44px controls, and fallback focus/lock/cancellation corrections were still awaiting approval. They were subsequently approved, implemented, and verified in the 2026-11-29 recheck below. This failing run is historical evidence, not the current result.
- [Current-source observations, conditions, screenshots, reproduction, and hashes](artifacts/admin-role-dialog-current-recheck-20261128-r1/README.md)

## Admin AI status-label current-source recheck

- Because the Admin AI component hashes changed after the earlier probe, rebuilt current source and reran its synthetic diagnostic. Cypress passed **4/4** at 320/390px × 32px root text × light/dark requests; the probe confirms reachability and isolation, while the status-label readability finding remains.
- At 320px all four labels wrap to two lines in 152px cards. At 390px, `FAILED_LOCKED` wraps inside 217px; captures show it split within the token (`FAILED_LO` / `CKED` and `FAILED_LOCKE` / `D`). The last AI-tab text remains clear of the mobile dock by 144.4–144.8px.
- The run recorded zero mutation requests and zero unexpected API/auth reads. The probe now saves status-grid captures as well as the bottom-of-tab captures. No product code changed.
- A current-source follow-up measured a test-only one-column override: it left card/label widths unchanged (152px at 320px, 217px at 390px), so the earlier auto-fit proposal is insufficient. A DOM-only candidate with preferred breaks at syllable/underscore boundaries preserved exact label text and avoided overflow; it remains a proposal, not a product change. The 4-condition run passed with zero writes and zero unexpected API/auth reads.
- The rest of the Admin AI surface and connected operational data are outside this probe.
- [Current source measurements, screenshots, reproduction, and hashes](artifacts/admin-ai-dock-reachability-current-20261128-r2/README.md)
- [Follow-up candidate measurements and screenshots](artifacts/admin-ai-dock-candidate-current-20261128-r3/README.md)

## Admin AI status-label current-bundle follow-up — 2026-11-29

- Rechecked the current 558-file bundle in Playwright Chromium: **4/4** at 320/390px × 32px × light/dark. The prior Cypress runner exited with code 134 before starting the spec in both Electron and installed Chrome, so this focused run used the same synthetic viewer/health fixture through a direct Playwright diagnostic.
- The `FAILED_LOCKED` label still wraps inside the token (`FAILED_LO` / `CKED` at 320px; `FAILED_LOCKE` / `D` at 390px). The test-only underscore break candidate renders `FAILED_` / `LOCKED`; all text content is preserved, the cards remain two lines, and scroll width equals client width.
- The browser intercepted and fulfilled application API paths with synthetic responses before network access; writes and unmocked reads were zero. Four external font stylesheet requests were aborted. No product source changed. [Current bundle captures, measurements, diagnostic, and hashes](artifacts/admin-ai-dock-current-20261129-r4/README.md).
- The text-wrap issue remains open for product correction. Overall design acceptance remains **ACTIVE / INCOMPLETE**.

## Admin AI status-label current-source fix — 2026-11-29

- Added preferred wrap points inside the four summary labels without changing their `textContent`. The rendered product labels now keep the intended word/token segments together rather than breaking at arbitrary character positions.
- The focused component suite passed **6/6**; the production Vite build transformed 5,794 modules and emitted 553 files; the current-bundle Cypress probe passed **4/4** across 320/390px × 32px root text × requested light/dark.
- Browser measurements show each label in at most two lines with no horizontal overflow. All four synthetic records show zero writes and zero unexpected API/auth reads; no connected data or backend was used.
- [Current-source captures, measurements, reproduction, and hashes](artifacts/admin-ai-label-current-20261129-r1/README.md)
- The separate 1024px / 32px transient chatbot-launcher overlap was reproduced and resolved in the following current-source recheck. Overall design acceptance remains **ACTIVE / INCOMPLETE**.

## Admin AI fixed-overlay clearance current-source fix — 2026-11-29

- The prior 1024px / 32px probe reproduced one text intersection with the 144×144px fixed chatbot launcher in each requested theme. Added a matching 5.75rem right safe area to the Admin AI gate-explanation paragraph at desktop breakpoints; the shared launcher position and all other routes are unchanged.
- The focused component suite passed **7/7**, the production Vite build transformed 5,794 modules, and the current-bundle Cypress matrix passed **6/6** across 320/390/1024px × 32px × light/dark.
- Both 1024px records now show zero text/launcher intersections and no horizontal overflow. All six records show zero writes and zero unexpected API/auth reads. The four mobile cases preserve existing dock reachability.
- [Current captures, measurements, source/build fingerprints, and checksums](artifacts/admin-ai-overlay-clearance-current-20261129-r1/README.md)
- This closes the recorded Admin AI status-label and chatbot-overlay findings for these synthetic conditions only; overall design acceptance remains **ACTIVE / INCOMPLETE**.

## Admin AI evaluation card current-source recheck

- The approved evaluation-card and AI-tab gutter conditions passed **12/12** at 320/390/1280px × 16/32px × requested light/dark. Loading, retry, cached data after failure, recovery, filtered-empty, and filter-return states passed with zero findings.
- The run retained 144 screenshots and 12 condition records; all recorded zero writes and zero unexpected API/auth reads. The evaluation action stayed disabled, and no draft, evaluation, save, or download was triggered. [Captures, condition records, and verified source/artifact hashes](artifacts/admin-ai-eval-cases-current-20261128-r1/README.md)
- The current-source presets, artifact-list, and health date/filter suites also passed **36/36** across 320/390/1280px × 16/32px × light/dark. Their 36 records show zero findings, writes, or unexpected reads; generation, evaluation, save, and download actions remained inactive. [Evidence and source hashes](artifacts/admin-ai-aux-current-20261128-r1/README.md)
- Fresh current-source recheck after the approved AI-tab mobile inset scope: **12/12** passed on the rebuilt r4 preview. The worktree already contains `px-3 py-6 sm:p-6`; the suite measured the expected responsive padding and all six AI sibling cards without horizontal overflow or internal scroll-width findings at every condition. All 12 records show zero writes and zero unknown API/auth requests; the evaluation and draft actions remained inactive. [Current captures, condition records, and hashes](artifacts/admin-ai-tab-content-current-20261128-r1/README.md)
- Reran the same **12/12** matrix against the current worktree on the loopback Vite dev server. All card and sibling-layout checks passed with zero findings, writes, or unknown API/auth reads; the external font stylesheet was intercepted, and evaluation/draft actions remained inactive. [r2 captures, condition records, and test hashes](artifacts/admin-ai-tab-content-current-20261128-r2/README.md)
- Rechecked the current worktree on 2026-11-29 with the updated `admin-ai-eval-cases-design.cy.ts` (SHA-256 `9a89ef35…`). The 12-condition loopback run passed; mobile tab inset measured 12/24px at 16/32px root text, desktop inset 24/48px, and all six sibling cards had zero horizontal scroll-width delta. All records had zero findings, writes, and unknown API requests. No additional product-source edit was needed because the approved responsive class was already present. [144 captures, 12 condition records, and input hashes](artifacts/admin-ai-evaluation-padding-recheck-20261129/README.md)

## Admin AI health focus-boundary supplement

- The additional 768px and 1024px × 32px light/dark focus-boundary cases passed **4/4**. Forward and reverse focus reached the health window, date, Apply, and Refresh controls in the expected order. All condition records show no health-panel findings or writes; the single off-origin attempt per condition was blocked by Cypress middleware.
- A synthetic overlay diagnostic had found one line of explanatory text crossing the 144×144px fixed chatbot launcher at 1024px / 32px in both themes during an intermediate scroll position. The Admin AI paragraph-local safe area now prevents that collision; a fresh six-condition current-bundle run measured zero intersections. The 768px panel text also clears the mobile dock. [Current overlay fix evidence](artifacts/admin-ai-overlay-clearance-current-20261129-r1/README.md) · [Historical diagnostic captures](artifacts/admin-ai-overlay-clearance-diagnostic-current-20261128-r1/README.md)

## Component and state registry reconciliation

- The reviewed component inventory now covers **2,143/2,143** source symbols: 0 unclassified, 0 stale, 0 provisional visual classifications, and 0 parse errors. Eight newly discovered visual leaves were linked to their owning route or component scenarios; three obsolete symbol entries were removed.
- The state registry now covers **1,027/1,027** visual components with 0 pending entries and 0 stale entries. It declares **96,747 valid state combinations**. These are registered combinations, not a claim that every combination was rendered in a browser.
- Added synthetic adapter cases for the CheerEdit broken-image fallback, SeatView gallery/lightbox broken-image fallback, and the account-recovery route without a token. No product UI, API, backend, database, real data, or external service was changed or used.
- Verification passed: component inventory tests **18/18**, component state contract tests **24/24**, state-adapter tests **301/301**, reviewed inventory check, state registry check, coverage contract check, and `git diff --check`.
- The registry reconciliation improves machine-readable component/state coverage; it does not complete normal-data/reference-design acceptance. Leaderboard and Admin role-dialog findings were resolved in later sections below. Home ranking remains open; the Admin AI label issue is resolved in the latest current-source recheck, while its separate chatbot overlap remains under review. Overall design acceptance remains **ACTIVE / INCOMPLETE**.

## CheerEdit failed-image fallback current-source recheck

- A new visual overflow assertion reproduced the broken-image copy extending 29px beyond its thumbnail at 320px / 32px in both themes. The visible fallback is now concise (`이미지 오류`), retains the full accessible name, and keeps Korean words intact. It layers above the thumbnail index strip while the 44px delete control stays above the fallback.
- The final current-source Cypress run passed **12/12** across 320/390/1280px × 16/32px × light/dark. All conditions report zero findings and zero writes; the 320px / 32px placeholder now measures 114×254px with a matching 114×254px scroll size in both themes.
- The run saved 132 screenshots and 12 per-condition records using synthetic images and intercepted requests against a loopback-only production preview. No backend, database, object storage, provider, external baseball data, production service, or real user data was used.
- [Reproduction, before/after measurements, captures, and SHA-256 manifests](artifacts/image-fallback-component-states-current-20261128-r1/README.md)

## Expanded text-census candidate triage

- Inspected current component markup for the 320px / 32px light census candidates. The messages row uses deliberate ellipsis for recipient, handle, and message preview, but its interactive button's accessible name still includes the full descendant text. Cheer author/handle metadata also remains in the text reading order; these compact previews were not confirmed as information-loss defects.
- Mate party cards clip the date/time line to 67px despite 102px of text. The enclosing card's explicit `aria-label` includes the date but omits the displayed `18:30` kickoff time. This is a confirmed readability/accessibility candidate; no UI change was made.
- Home game cards clip `대전 · 한화생명볼파크 · 정규시즌` from 168px of content to a 118px box. The card's explicit accessible name contains the teams and action, but not this stadium/league metadata. This remains a confirmed mobile readability/accessibility candidate; no UI change was made.
- Candidate measurements are in the [expanded text census](artifacts/visible-text-census-current-20261128-r3/visible-text-census.json); current implementation references are [MatePartyCard.tsx](../../src/components/MatePartyCard.tsx) and [HomeGameCard.tsx](../../src/components/home/HomeGameCard.tsx). The Mate/Home visual changes remain outside the approvals applied so far.

## Earlier current-source hash audit — superseded by later rechecks

- The 2026-11-28 audit below captured then-current findings. Later checks superseded the Leaderboard and Admin role-dialog status: the Leaderboard row reflow is implemented and verified in [its current-source evidence](artifacts/leaderboard-row-reflow-current-20261129-r1/README.md), and the approved Admin role-dialog scope is verified in [the latest 12-condition recheck](artifacts/admin-role-dialog-recheck-20261129-final8/README.md).
- Home ranking remains clipped at 32px root text. The current `TeamRankRow.tsx` hash is still `33e5856a74ed35c68f3e081f1eeb04759ccdcc48f987a4f018ed1f81ba95818f`; its browser-injected layout candidate passed 6/6, including row bounds and scroll/hit reachability, but remains test-only and has not been applied to product CSS. See [latest candidate evidence](artifacts/home-ranking-label-current-20261130-r2/README.md).
- Admin AI status-token wrapping and its recorded health-panel/chatbot overlap are resolved in the latest current-source rechecks. Connected normal data and approved-reference parity remain outside the synthetic-data evidence.

## Static route declaration and visual-scan scope inventory

- A read-only AST inventory compared the current `AppRoutes.tsx` declarations with the default visual-QA/reflow URL inputs: **42 declarations**, **38 scoped patterns**, **4 documented internal/development exclusions**, and **38/38 scoped patterns with a representative URL**. No input URL was unmatched. This confirms route-pattern representation only; it is not visual acceptance.
- Current `AppRoutes.tsx` SHA-256 (`958d2b1a…`) matches the 2026-11-21 route-scope inventory, so the 38-pattern route denominator is unchanged. The 2026-11-26 route-state crosscheck artifact checksums also verify. On that dated crosscheck, 11 routes linked selected recent state evidence and 27 did not; the latter count is historical and does not include evidence added after 2026-11-26. The crosscheck itself explicitly leaves all 38 routes' final acceptance unresolved.
- The source-derived access groups are 22 public, 4 public-only-auth, 11 protected, and 1 admin. The generic runner now normalizes query-bearing logged-out URLs by pathname, so `/oauth/callback?state=visual-qa` selects the logged-out context; a 12-condition current-source browser recheck passed with zero findings and scan errors. Eighteen public patterns still lack a guest representative in the generic runner, although dedicated tests cover some of them. Those route/spec mappings remain to be reconciled.
- The route geometry sweep still cannot establish every page-state combination, normal connected-data appearance, keyboard acceptance, or approved-reference parity. Overall design acceptance remains **ACTIVE / INCOMPLETE**.
- [Updated route/session inventory and callback browser evidence](artifacts/sitewide-route-scope-current-20261128-r2/README.md) · [Earlier inventory](artifacts/sitewide-route-scope-current-20261128-r1/README.md)

## Current-source interactive route-flow evidence

- The latest verified route-flow artifact covers `/home`, `/stadium`, and `/mypage`: the light report has **8 PASS / 4 REVIEW** across 12 Chromium/WebKit viewport/text-scale cases; the dark large-text report has **14 PASS / 4 REVIEW** across 18 cases. Separate Home primary-action focus checks passed **8/8**. Route-flow source hashes and artifact checksums verify against the current worktree.
- This evidence does not cover the other 35 scoped route patterns or every page state. The repository's `visual-qa-pending-evidence-map.json` is dated 2026-10-16 and its source classification is dated 2026-09-20; its zero-pending count is stale and is not used for current acceptance.
- [Current route-flow reports, captures, and scope limits](artifacts/sitewide-route-flow-current-20261128-r1/README.md) · [stale pending-evidence map](../../reports/visual-qa-pending-evidence-map.json)

## Public guest state matrix recheck

- Reran six dedicated guest design specs against the current isolated production bundle: **58/72 passed** across 320/390/1280px × 16/32px × light/dark. Home, Mate, Cheer, and Leaderboard each passed 12/12. This current run directly covers guest layouts for those paths and the OAuth callback, even though the generic route scanner has the query-session mismatch recorded above.
- The initial Prediction run passed 6/12. Its error-title word `못했습니다.` broke across lines at 320px/16px and 390px/32px in both themes; the healthy-empty title word `없습니다` split at 320px/32px in both themes. A later approved current-source fix and recheck are recorded below.
- OAuth callback passed 4/12. At 320/390px across both text sizes and themes, its absolute-positioned home control overlaps the callback heading or description; all 1280px conditions pass. The 320px/32px capture shows the icon covering the title.
- The run recorded 72 synthetic condition JSON files and 530 named state captures. The per-condition ledgers show zero writes/mutations and zero unexpected API/auth reads; off-origin requests were intercepted and aborted. An initial development-server attempt stayed on a loading spinner and was stopped; those 23 failure captures are retained but excluded from the 72-condition result.
- No product or test source changed during this initial run. The Prediction title-wrap correction was subsequently approved and completed; the OAuth callback overlap and other route findings remain separate. Connected normal-data and approved-reference acceptance remain unavailable. Overall design acceptance remains **ACTIVE / INCOMPLETE**.
- [Run details, findings, reproduction commands, hashes, and captures](artifacts/guest-route-state-recheck-current-20261128-r1/README.md)

## Prediction match detail current-source recheck

- Current-source Chromium verification passed **12/12** across 320/390/1280px × 16/32px × light/dark. Held loading, `MANUAL_BASEBALL_DATA_REQUIRED`, generic query failure, healthy-empty recovery, and invalid-ID boundary were exercised using synthetic IDs, dates, and empty schedules. The manual-data title's final word stayed on one line in all conditions; retry/navigation controls measured at least 44px.
- The run saved 60 captures and 12 condition records, with zero prediction/AI business writes. Synthetic auth reissue requests were intercepted. Twelve external font requests were aborted; screenshots use the local fallback font. No real baseball data or backend was used.
- Cypress Electron aborted before the spec started, so the current-source matrix used the repository's Playwright Chromium runtime. [Measurements, screenshots, commands, and hashes](artifacts/prediction-match-current-recheck-20261128-r1/README.md)
- This covers no-data and error/recovery states only. A normal found-game view remains unverified, and the overall design goal remains **ACTIVE / INCOMPLETE**.

## Root Landing current-source recheck

- The current guest `/` Landing suite passed **34/34** against an isolated production build. It covers ticker/phone interactions, reduced motion, feature sections, contrast, root-to-`/home` navigation, footer reachability, and 320/390/1280px at 32px root text in both themes. The default-text viewport checks cover 375px and 1280px in both themes. It saved 20 screenshots with no product source changes.
- Cypress intercepted the existing Google Fonts stylesheet with an empty response; no external font request was sent. The current static landing content remained unchanged, and no authenticated profile request, backend, database, or user data was used. This does not cover persisted-auth root routing, connected-data appearance, or approved-reference parity. [Commands, captures, source hashes, and limits](artifacts/root-landing-current-20261128-r1/README.md)

## Authenticated root entry current-source recheck

- The new authenticated `/` entry matrix passed **12/12** across 320/390/1280px × 16/32px root text × light/dark requests. A preseeded synthetic authenticated viewer reached `/home`; the authenticated navbar appeared, the guest Landing was absent, the healthy-empty Home fixture showed no recovery banner, and document/body width stayed within the viewport.
- All 12 condition records show zero writes, zero unmocked API reads, and zero off-origin requests. The final Cypress run completed in 26 seconds and saved 12 captures plus 12 condition records through a loopback-only Vite server and synthetic responses. It does not cover cold/failed auth bootstrap, fixed-dock clearance/reachability, connected data, native zoom, or approved-reference parity. [Current captures, records, hashes, and limits](artifacts/root-auth-aware-current-20261128-r6/README.md)
- The full Cypress TypeScript check still reports one separate diagnostic at `cheer-edit-states-design.cy.ts:118` (`HTMLElement.disabled`); the new spec produced no additional diagnostic. No product UI source changed for this route check.

## Persisted-session root bootstrap current-source recheck

- A separate deferred-bootstrap matrix passed **24/24** across 320/390/1280px × 16/32px root text × light/dark, with both synthetic `/api/auth/mypage` success (200) and failure (503) outcomes. The pending state was held and captured; success reached authenticated `/home`, while failure returned to guest Landing. Document/body width stayed within the viewport.
- The run saved 48 captures and 24 condition records with zero API writes and zero unmocked API reads. Twelve Google Fonts stylesheet attempts were intercepted and aborted by Cypress before network access. Vite was loopback-only and the API proxy targeted closed loopback port 1; no backend, database, provider, production service, real user, or baseball data was used. [Run details, captures, records, hashes, and limits](artifacts/root-auth-bootstrap-current-20261128-r1/README.md)
- This adds persisted-hint HTTP 200/503 coverage to the already-authenticated root test. Token expiry/401 variants, fixed-dock clearance/reachability, connected-data rendering, native browser zoom, and approved-reference parity remain outside this evidence.

## Prediction title-wrap current-source follow-up

- After the approved heading-wrap fix, the `/prediction` guest matrix passed **12/12** across 320/390/1280px × 16/32px × light/dark. Held loading, manual-data-required (409), generic query failure (503), and healthy-empty recovery (200) were exercised with synthetic responses. The Korean final words in the two affected headings remained on one line; no horizontal overflow or undersized retry control was recorded.
- The shared `PredictionMatchesErrorView` change passed a further **12/12** detail-state regression across the same matrix, including held loading, manual-data-required, query error, healthy-empty recovery, and invalid ID. Together the runs saved 108 screenshots and 24 condition records with zero design findings and zero page/business-data mutation requests. Synthetic auth reissue POSTs were intercepted and blocked (24 requests recorded).
- Focused component tests passed 21/21 and an isolated production Vite build passed. The browser checks used synthetic future dates, IDs, and API responses only; no backend/database or real baseball data was used. A normal connected game view and approved-reference comparison remain unverified. [Current-source commands, captures, records, hashes, and limits](artifacts/prediction-title-wrap-current-20261128-r1/README.md)

## Current-source authentication route checks

- Login, Sign Up, and Password Reset responsive visual spec passed **24/24** on the isolated production bundle. It covered 390×844 and 1440×900 at 16px, plus 320/390×844 at 32px, in both themes; 48 captures were retained. The spec checked form visibility, page overflow, selected control bounds, and top/bottom scroll positions.
- Password Reset confirmation, Account Recovery, and OAuth email confirmation state spec passed **20/20**, with 88 captures. Its synthetic states include missing/expired tokens, recovery availability/completion, reset expiry/completion, and the previously approved OAuth copy conditions.
- A separate Account Recovery large-text/state audit did **not** pass: **0/12 final assertions**. Each synthetic state completed, but the measurement recorded Korean word breaks in recovery/status copy. At 320px / 32px some messages and the retry label collapse into narrow vertical columns; at 1280px / 16px the 404 retry control measures 113.6×38.5px.
- A browser-injected CSS candidate passed **12/12** across 320/390/1280px × 16/32px × light/dark. A rerun against a static bundle built from the current worktree also passed 12/12, saving 144 captures and 12 per-condition records. It stacks mobile status content, gives the panel enough mobile width for large Korean text, and sets the retry target to at least 44px. [Current-bundle evidence](artifacts/account-recovery-layout-candidate-20261128-r2/README.md) · [earlier candidate evidence](artifacts/account-recovery-layout-candidate-20261128-r1/README.md). The candidate is not product code; scoped UI approval is still pending.
- The current component hash still matches the baseline evidence. No product source was changed. The first dev-server browser run failed before assertions on a dynamic module import; the authoritative rerun used the current static bundle. Both candidate runs used synthetic API responses; no backend, database, real account, production service, or user data was used.
- All three runs used a loopback-only preview and intercepted API requests; no backend, database, real account, production service, or user data was used. Evidence bundles: [auth pages](artifacts/auth-page-current-20261128-r1/README.md), [secondary auth states](artifacts/auth-secondary-current-20261128-r1/README.md), and [Account Recovery findings](artifacts/account-recovery-current-20261128-r1/README.md).
- These results cover only the listed auth routes and states. Overall design acceptance remains **ACTIVE / INCOMPLETE**.

## OAuth callback home-control layout current-source recheck

- Rebuilt the current frontend into an isolated static bundle and reran the callback measurement against current source: Cypress completed all 12 viewport/text/theme conditions, with 4 desktop conditions passing and 8 mobile conditions failing only the recorded layout assertion.
- At 320/390px × 16/32px × light/dark, the top-right Home control intersects the callback heading or description in each of the held-confirmation, retryable-503, retryable-429, and terminal-404 states. Desktop conditions have no text-cell intersection. The Home control still measures 44×44px at 16px root text and 88×88px at 32px; the callback description's approved final word and native Tab return-login step pass in all conditions.
- The test measured synthetic responses only: 36 state-consume requests returned local 503/429/404 fixtures, with zero mutation attempts and zero unexpected API/auth reads. Twenty-two off-origin resource attempts were blocked before network access. No provider, backend, database, real account, or user data was used.
- Current-source screenshots, per-condition geometry records, reproduction commands, and hashes are in [the OAuth callback recheck bundle](artifacts/oauth-callback-current-recheck-20261128-r1/README.md). The product baseline remains 4/12; product source is unchanged.
- Rebuilt the current frontend and reran the callback-only CSS candidate on the current static bundle: **12/12** passed with 72 screenshots and 12 completed condition records. It records zero heading/description intersections, zero layout findings, zero mutations, and zero unexpected API/auth reads; the Home control remains 44×44px at 16px root text / 88×88px at 32px. The test-only candidate is not product code; applying the Home-control layout change still requires approval. [Current-bundle candidate evidence and reproduction steps](artifacts/oauth-callback-layout-candidate-current-20261129-r1/README.md) · [Earlier candidate run](artifacts/oauth-callback-layout-candidate-20261128-r1/README.md).

## Login and Sign Up password-control recheck

- Login state flow passed **12/12** across 320/390/1280px × 16/32px × light/dark; its intercepted synthetic flow covered validation, pending, credential/API errors, and success navigation. All controls met the test's size, bounds, and reachability checks.
- Sign Up password inputs and visibility controls passed **8/8** across 320/390px × 16/32px × light/dark. Both inputs remained pointer-reachable, visibility controls received native Tab focus and met 44×44px, and toggling preserved the synthetic value.
- No real authentication or account mutation was performed. [Login evidence](artifacts/login-state-current-20261128-r1/README.md) · [Sign Up evidence](artifacts/signup-password-current-20261128-r1/README.md)

## NotFound approved-copy current-source recheck

- The approved button/description wrapping correction passed **16/16** current-source Cypress conditions across 320/390/640/1280px × 16/32px × light/dark. All 16 records show zero layout findings; text words stayed intact, both buttons met 44px and viewport/hit-test checks, and keyboard/navigation checks passed. The run saved 32 captures.
- The first attempt against Vite dev was invalid because its test allowlist blocked the dev server's `/src/**` lazy chunks before any NotFound assertion. The isolated production-bundle rerun passed; no product source edit was needed in this verification.
- The Cypress TypeScript project check reports one unrelated existing error in `cheer-edit-states-design.cy.ts:118`; the focused spec itself compiled and passed. [Run details, screenshots, records, and hashes](artifacts/not-found-approved-current-20261128-r2/README.md)

## Public Profile current-source state recheck

- Cypress passed **84/84** for `/profile/@design_profile_qa`, covering 320/390/1280px × 16/32px × light/dark and seven synthetic states: populated, avatar failure, empty, loading, profile error, true 404, and posts error/recovery.
- All 84 condition records report zero findings for horizontal overflow, text bounds/internal overflow, handle reachability after scroll, and 44px controls. Image fallback and error-versus-not-found rendering also passed.
- The run saved 136 screenshots and 84 condition records. Session, API, and image data were synthetic; no real account or write request was used. [Captures, records, and reproduction](artifacts/public-profile-current-20261128-r1/README.md)

## My Page account settings current-source recheck

- Cypress passed **16/16** across 320/390/768/1280px × 16/32px × light/dark. Provider links, sessions, and security events distinguished loading, query failure, healthy empty, populated, retry, and cached-data-after-error states with no recorded layout or keyboard reachability findings.
- All 16 records show zero account mutations and zero unexpected API/auth requests. Account action buttons were only reached by keyboard; no link/unlink, logout, session revocation, or advanced security action was activated. [Captures, records, reproduction, and source hashes](artifacts/mypage-account-current-20261128-r1/README.md)

## My Page chatbot tabs current-source recheck

- The approved chatbot tab layout spec passed **12/12** across 320/390/1280px × 16/32px × light/dark. All three tabs stayed visible, their labels fit, the panel header stayed inside the viewport, and tab selection transitions worked. The run saved six enlarged-text captures; no product source changed.
- API responses and identity were synthetic, off-origin requests were intercepted, and incidental unmocked GETs reached only the closed loopback proxy. No backend, database, real account, conversation data, or mutation request was used. This adds chatbot-tab coverage only; full My Page route/state acceptance remains open. [Commands, captures, hashes, and limits](artifacts/mypage-chatbot-tabs-current-20261128-r1/README.md)

## My Page read-panel current-source responsive recheck — 2026-11-29

- Four read-only synthetic suites ran **48 conditions** across 320/390/1280px × 16/32px × light/dark: 22 passed and 26 failed. My Cheer posts passed 12/12. Badges failed 12/12 because statistics 503 appears as zero/unearned without a local failure state; descriptions split words in 8/12 conditions. Mate history failed 12/12 because an initial 503 appears as healthy empty with no local error, the history tabs/load-more targets are below 44px, and 320px and 390px / 32px cards overflow in both themes. Blocked users passed 10/12; six unblock controls are below 44px at 1280px/16px in both themes.
- The run recorded 48 condition files and 530 screenshots. Every `mutations` and `unexpected` array is empty. Only synthetic fixtures were used; no backend, database, account, provider, or user data was accessed. No product UI source changed at the time of that baseline run. [Baseline build, commands, full findings, captures, and hashes](artifacts/mypage-read-states-current-20261129-r1/README.md)
- A fresh current-source production-preview replay of the Mate history suite failed **12/12** design assertions again. It saved 120 screenshots and 12 condition records; every mutation and unexpected-request array is empty. The panel reports a global toast but still renders healthy-empty copy after an initial synthetic 503; tabs and load-more remain below 44px; card overflow is confirmed at 320/390px with 32px text in both themes. [Current-source build, measurements, captures, and hashes](artifacts/mypage-mate-history-current-20261129-r2/README.md).
- The layout-only follow-up now passes **12/12** at 320/390/1280px × 16/32px × light/dark. Mate history tabs and load-more meet 44px, mobile cards remain inside the panel without clipped text, and keyboard-focused card/load-more targets remain hit-testable. The run saved 108 screenshots and 12 condition records with zero design findings or mutations. It records 24 pending state observations separately: initial synthetic 503 still renders healthy-empty copy and has no local retry. [Current captures, source/build manifests, condition records, and reproduction](artifacts/mypage-mate-history-current-20261129-r3/README.md).
- Follow-up: applied `word-break: keep-all` to badge descriptions. The current production-preview recheck completed all 12 viewport/text-size/theme conditions; successful empty/partial/full states passed **36/36** description checks (612 words, zero split words or clipped descriptions). The Cypress suite remains 0/12 overall because it also asserts the still-open statistics-503-as-zero issue. [Follow-up captures, records, source hashes, and run details](artifacts/mypage-badge-word-wrap-current-20261129-r1/README.md)

## DM Inbox current-source layout recheck

- The initial layout run passed **14/16** for `/messages` across empty/populated states, 320/390px with 32px text, and 1280px with 16/32px, in both themes. The populated 320px / 32px cases left the recipient-name element at 0px wide beside fixed avatar/date content; empty state, 390px, and desktop passed. [Initial findings and capture](artifacts/dm-inbox-current-20261128-r1/README.md)
- A current-source layout correction and follow-up are recorded below. The separately approved keyboard-focus correction passed **12/12 in WebKit and 12/12 in Chromium** for each 320/390/1280px × 16/32px × light/dark matrix; an additional WebKit rerun also passed 12/12. All 36 records had zero unexpected writes and zero page errors. Forward/reverse row order, focus visibility, header clearance, partial-overlap recovery, already-visible no-scroll behavior, and focus-leave race handling passed. [Results, captures, reproduction commands, and hashes](artifacts/dm-inbox-focus-current-20261128/README.md)
- The separate DM Conversation matrix passed **12/12** at 320/390px with 32px text in both themes, covering empty, populated, and access-denied states plus final-message clearance and composer reachability. The send button was not activated. [Run details and captures](artifacts/dm-conversation-current-20261128-r1/README.md)

## DM Inbox mobile row layout follow-up

- The `/messages` follow-up passed **16/16** across empty/populated states, 320/390px at 32px text, 1280px at 16/32px, and light/dark themes. On mobile the recipient name and handle now occupy separate lines, the name receives priority, and date/unread metadata moves below the text. The populated-row checks also cover handle truncation, message-preview bounds, no page overflow, and first/last row clearance above the mobile dock.
- The run saved 28 screenshots; the 320px / 32px light capture shows the recipient name and secondary handle line. The isolated production Vite build passed. Synthetic inbox responses were intercepted, no message was sent, and no real account or conversation data was used. Connected data and approved-reference parity remain unverified. [Commands, capture, source hashes, and limits](artifacts/dm-inbox-layout-current-20261128-r1/README.md)

## Offseason list current-source recheck

- The synthetic 12-condition matrix reached the full state flow, but only **4/12 final design assertions passed**. At 320/390px with 32px text, summary/filter labels and values collapse or clip; several 320px summary labels/counts measure 1px wide. At 1280px / 16px, four reset/close/retry controls are 40.375–42.375px tall. At 1280px / 32px, a date string is clipped (134.86px visible vs 201px scroll width).
- All data is synthetic and the run recorded zero unexpected writes. No product change was made. [Per-condition evidence, captures, and reproduction](artifacts/offseason-list-current-20261128-r1/README.md)

## Public Offseason list current-source recheck (r2)

- Rebuilt the latest worktree and reran the same public `/offseason/list` matrix: **4/12 passed, 8/12 failed**. All four 16px mobile conditions passed. The six 32px conditions and both 1280px / 16px conditions still fail visual assertions.
- At 320px / 32px the four summary labels collapse to 1px-wide boxes and sort controls become 52.7×171.9px. At 390px / 32px `FA 계약` has 36px for 46px of text and sort controls are 76×123.1px. The synthetic date is clipped against 201px of content at 320/390/1280px with 32px text. At 1280px / 16px, empty reset, filter reset, detail body close, and retry are 40.375–42.375px high.
- This is the public list route, separate from the Admin Offseason panel. The Admin Offseason desktop enlarged-text filter matrix was rechecked against current-source hashes and passed **12/12** across 320/390/1280px × 16/32px × light/dark; at 1280px / 32px the six filter groups each have a separate row, the search text slot is 866px, and both selected options fit within 890px. All records show zero findings and zero writes. [Isolated captures, condition records, commands, and hashes](artifacts/admin-offseason-filter-zoom-current-20261128-r4/README.md)
- Following the additional desktop-zoom approval, the Admin Offseason matrix was rerun against current source and passed **12/12**. The reported 0px search slot and 98px select space did not reproduce: at 1280px / 32px each of six filter groups occupies its own row, the search slot is 866px, and the selected section/team labels fit within 890px. There were zero design findings or writes. [Fresh captures, condition records, command, and hashes](artifacts/admin-offseason-filter-zoom-current-20261128-r5/README.md)
- Rechecked all eight public-list implementation/test hashes against the r2 evidence bundle; they still match. Its 8/12 layout failures therefore apply to the current worktree. A scope for responsive summary/filter/date layout and four 44px controls has been submitted for approval; no public-list source changed.
- The CSS-injected public-list candidate passed 10/12 in r5, with only the 320px/32px hero tracker badge failing in both themes. A full r6 rerun also passed 10/12: its additional `minmax(0, 1fr)` hero-grid rule left the badge at 158px wide (156px client / 208px scroll) and `2025-26` on two lines. Each candidate archive contains 12 condition records and 388 captures from two full runs; no product source changed. The unresolved product layout fix is not covered by the Admin Offseason filter approval. [r5 evidence](artifacts/offseason-list-layout-candidate-20261128-r5/README.md) · [r6 measured candidate](artifacts/offseason-list-layout-candidate-20261128-r6/README.md)
- A test-only r7 candidate reduces tracking and font size for the decorative tracker label only at ≤359px with 32px text. It passed **12/12**, with zero visual findings, zero unmocked API writes, 12 records, and 192 captures. The badge now measures 156px scroll width against 156px client width in both themes; the `2025-26` hyphen break remains inside the badge. Product sources still match the baseline hashes and are unchanged; applying the candidate to `/offseason/list` requires separate approval. [r7 candidate evidence and captures](artifacts/offseason-list-layout-candidate-20261128-r7/README.md)

## Offseason home and Cheer detail current-source checks

- `/offseason` passed **12/12** across 320/390/1280px × 16/32px × light/dark. Loading, empty, populated, manual-data-required, partial-data, and error/recovery states passed with synthetic fixtures; 216 screenshots and 12 zero-finding records were saved. [Evidence](artifacts/offseason-home-current-20261128-r1/README.md)
- `/cheer/:postId` was rechecked from a local production bundle: **4/12** conditions pass, while **8/12** have 22 visual findings. At 320/390px with 32px text the not-found/error state overflows; at 1280px the lightbox close target is obscured at both text sizes, and default-text comment/post/guest controls fall below 44px. All records show zero writes, and the local comment draft was not submitted. [Current screenshots, condition records, reproduction, and hashes](artifacts/cheer-detail-current-20261128-r2/README.md)
- A test-only browser-injected layout candidate passed **12/12** on 2026-11-29. The candidate wraps the long synthetic error message, removes the containing backdrop filter while the lightbox is open, and measures the affected controls at least 44px high. All 12 records show zero findings and writes; 180 screenshots and source hashes are preserved. Product code remains unchanged, so applying these fixes still requires scoped approval. [Candidate evidence and captures](artifacts/cheer-detail-layout-candidate-20261129-r1/README.md)

## Cheer write and edit form current-source checks

- The synthetic Cheer write form completed all 12 conditions but passed **0/12 final design assertions**. Preview removal buttons measure 20×20px at 16px text and 40×40px at 32px; the emoji search control is unreachable in all 12 conditions and its popup extends beyond the viewport horizontally in 8. At default text size, the mode selector and source fields are 39px and 42px high, and the desktop submit button is 38.5px high.
- The Cheer edit form passed **12/12**, including loading, image-query failure versus healthy-empty, failed-image fallback, access-denied, and post-error states. The fallback is readable and the typed synthetic content remains present.
- Cypress intercepted the write-form's synthetic `/api/auth/reissue` POST in each condition before forwarding; no post/image/upload mutation was attempted. Edit-form condition records show zero mutation requests. No product or test source was changed. [Screenshots, measurements, condition records, and hashes](artifacts/cheer-forms-current-20261128-r1/README.md)
- These forms are now measured, but Cheer design acceptance remains open because the write-form findings and the separate Cheer detail findings above are unresolved. Overall site design acceptance remains **ACTIVE / INCOMPLETE**.
- Scoped fixes for the Cheer write form and detail page are awaiting user approval; no dependent product UI changes have been made.

## Cheer composer responsive layout candidate — 2026-11-29

- A Cypress-only candidate passed **12/12** at 320/390/1280px × 16/32px root text × light/dark. It measured 44px composer controls, 44×44px preview removal buttons with accessible names, a viewport-clamped emoji picker with a reachable search input, and zero document horizontal overflow.
- All 12 condition records show zero candidate findings and zero application writes. One off-origin font stylesheet request per condition was blocked before network access. The candidate changes only Cypress runtime styles/DOM; product source remains unchanged and applying the layout still needs scoped approval.
- The candidate screenshots expose a separate broken-image preview issue: the native broken-image indicator and alt text `preview` appear inside the thumbnail. This fallback is not covered by the candidate's passing assertions. [Candidate captures, condition records, commands, and source hashes](artifacts/cheer-write-layout-candidate-20261129-r5/README.md).

## Cheer composer failed-preview candidate — 2026-11-29 r10

- A follow-up Cypress-only candidate adds a synthetic failed-image placeholder with an accessible Korean name and a visible error mark, while preserving a reachable 44×44px preview-removal target. The first two diagnostic runs exposed an outer-border/content-box assertion mismatch and then a visually obscured mark; the r10 capture candidate corrects both.
- Cypress passed **12/12** at 320/390/1280px × 16/32px × light/dark. All records have zero findings and writes; the single external font stylesheet request per condition is blocked before network access. Manual review of 320px light/default and dark/large-text captures confirmed the mark is visible.
- The DOM/CSS remain test-injected. No Cheer product code changed, so the existing current-source baseline and approval requirement remain in force. [r10 captures, condition records, commands, and hashes](artifacts/cheer-write-layout-candidate-20261129-r10/README.md).
- Current-source hash recheck on 2026-11-29 verified all four r10 inputs (`CheerWriteModal`, `LazyEmojiPicker`, `PlainDialog`, and the candidate spec) against the working tree. This confirms the candidate still targets the present source; it does not turn the injected CSS into a product fix or change the pending approval state. [Verified source manifest](artifacts/cheer-write-layout-candidate-20261129-r10/SOURCE_SHA256SUMS).

## Shared Cheer card mobile reflow current-source regression

- The approved shared-card matrix passed **48/48** assertions across feed, public profile, My Page cheer posts, and bookmarks at 320/390/1280px × 16/32px × light/dark. The approved mobile cases had zero recorded layout findings; card bounds, text layout, image fallback, and 44px action hit targets passed.
- The run saved 48 captures and 48 condition records. All records show zero writes, unknown requests/assets, and foreign-origin requests. Only synthetic posts and synthetic image responses were used.
- The expanded 1280px / 32px matrix records a separate desktop large-text issue: action counts wrap into 2–4 lines across the four views, and action center hit points are obscured in feed/bookmarks in both themes. Those 40 detailed measurements remain in the evidence; the current approval covered mobile reflow. [Captures, records, command, and hashes](artifacts/cheer-card-mobile-layout-current-20261128-r5/README.md)
## Authenticated Mate list current-source recheck — 2026-11-29

- The existing synthetic Cypress matrix passed **36/36** across loading, healthy-empty, and 503 states × 320/390/1280px × light/dark × 16/32px root text.
- All 72 screenshots were saved. Assertions covered loading skeletons and announcement, empty/error copy, horizontal overflow, and mobile create/retry action reachability. Four representative captures were visually reviewed.
- The test used a seeded synthetic viewer. `/api` was directed to closed loopback port 9, list/shared responses were intercepted, and off-origin HTTPS requests were blocked. No create/favorite/retry action was activated; no backend, database, provider, production, or real user/baseball data was used. The temporary server was stopped.
- The current synthetic populated-list/full Mate visual suite passes **32/32**, including 15 list-focused desktop/mobile/landscape cases. Its first run exposed stale create-page assertions expecting visible chatbot text `챗봇`; the current Navbar renders `BEGA` with accessible name `BEGA 챗봇 열기`. Updating that test expectation aligned it with current UI.
- The r3 approved Mate card reflow gave status its own row, placed stadium/seat details below the matchup at full card width, and separated host identity from participant count. Its geometry assertions passed, but a fresh capture review found its 11–13px labels did not follow 16/32px root-text enlargement and split Korean venue/host words at 32px.
- The follow-up r4 keeps the mobile reflow and uses the shared text-size tokens for status, venue, host, participant count, and rating labels; Korean words wrap at word boundaries, and the host avatar is capped at 32px during text enlargement. The strengthened matrix passes **8/8** across 320/390px × light/dark × 16/32px, and the full Mate Cypress run passes **32/32** with 40 captures. The MatePartyCard component smoke test passes **2/2**. Desktop card styles remain unchanged. [Latest captures, test records, commands, hashes, and build result](artifacts/mate-card-mobile-readable-current-20261129-r4/README.md)
- A fresh 2026-11-30 run passed **32/32** on the current worktree; the eight approved mobile conditions passed with zero recorded clipping, split-word, overflow, or reachability findings. The Mate component smoke test passed **2/2**. The three input source hashes exactly match the 2026-11-29 r4 evidence, so this is a fresh verification of the same implementation, not another product-code change. Sixteen focused mobile captures and the current build-guard report are saved in the new artifact. [Commands, current hashes, captures, and build result](artifacts/mate-card-mobile-readable-current-20261130-r1/README.md)
- The full frontend build generated the Vite bundles but failed at `bundle-guard`: the current worktree exceeds the global CSS and several route/chunk size budgets, including `/mate` guest first-load (91,573 bytes against 90,000). This run does not establish the pre-change baseline for those budgets; the failure is recorded in the linked artifact and remains a build-gate follow-up. During Cypress, `/api/payments/capability` reached the intentionally closed proxy and was refused; payment-capability connectivity is outside this visual acceptance.
- No real backend, database, provider, production, connected baseball data, account, or user data was used. No party creation, application submission, favorite change, message, check-in, or payment action was activated. [Loading/empty/error matrix](artifacts/mate-list-state-current-20261129-r1/README.md) · [Prior populated-list baseline](artifacts/mate-populated-list-current-20261129-r2/README.md)

- Overall site design acceptance remains **ACTIVE / INCOMPLETE**.

## Diary editor current-source recheck

- The approved Diary editor synthetic matrix passed **12/12** across 320/390/1280px × 16/32px × light/dark. All condition records report zero layout findings; the save control measured at least 44px and remained keyboard reachable.
- Loading/available games, validation, local photo preview, save pending/failure/retry, upload failure, and saved read mode were exercised. Save and media-init requests were intercepted with synthetic responses; no backend or storage provider was called. [Captures, condition records, and hashes](artifacts/diary-editor-current-20261128-r1/README.md)

## Mate create current-source recheck

- The Mate creation staged synthetic matrix passed **12/12** across 320/390/1280px × 16/32px × light/dark, with zero layout findings and zero party/payment mutation requests. OCR and schedule loading/error/empty/data phases, manual entry, all form steps, confirmation dialog keyboard focus, cancellation, and draft restoration passed.
- The final confirmation was canceled; party creation was not requested. Ticket/OCR/game/seat/description values were synthetic and non-factual. [Captures, condition records, and hashes](artifacts/mate-create-current-20261128-r1/README.md)

## Mate detail current-source synthetic recheck

- Chromium passed **12/12** conditions across 320/390/1280px × 16/32px × light/dark. Each case covered a held loading response, a synthetic populated detail view, a 403 access-denied view, and a 404 that returns to the Mate list. All 48 captures had zero horizontal-overflow findings and matched the requested theme/text scale.
- All fixture fields were explicitly synthetic. There were zero API writes, mutation requests, or off-origin requests; no backend, database, provider, real party, or user data was used.
- This verifies route presentation only; interaction/keyboard, seat-view images, and connected normal data remain outside this matrix. [Captures, measurements, commands, and hashes](artifacts/mate-detail-current-recheck-20261128-r1/README.md)

## Mate detail seat-view gallery current-source review — 2026-11-29

- The local synthetic gallery Cypress matrix completed **12/12** conditions across 320/390/1280px × 16/32px text × light/dark and saved 84 screenshots plus 12 condition records. The failed-image placeholder and lightbox close were exercised; each condition reports zero writes.
- The records still show control findings in 6/12 conditions: desktop 16px panel-close/share targets are 40.5px/36px high; desktop 32px panel-close centers are covered by the fixed chatbot; mobile 320px/32px thumbnail buttons are about 49×37px. The test's green result does not clear these findings because its final assertion is limited to lightbox checks.
- Six native Tab steps retained the close button as the only distinct focus target in all 12 runs; traversal through lightbox content and Escape were not established. No product change was applied pending a separate scoped decision. [Measurements, captures, command, and source hashes](artifacts/mate-seat-gallery-focus-current-20261129-r1/README.md)
- A CSS-only candidate was then run against the current static bundle for the 6/12 measured control/layer findings: **12/12** conditions pass, with 84 screenshots, 12 complete records, zero recorded findings, zero writes, and 24 synthetic seat-view reads. The candidate raises only the Mate seat dialog above the fixed chatbot, keeps its body-ported lightbox above that dialog, and gives the panel-close/share/thumbnail targets a 44px minimum height. A first test candidate stacked the dialog above its own lightbox and failed the lightbox check; the corrected layered candidate passes. Product source remains unchanged; applying it to `/mate/:id` still needs explicit scope approval. [Current-bundle candidate, screenshots, conditions, and hashes](artifacts/mate-seat-gallery-layout-candidate-current-20261129-r1/README.md)
- A separate current-source Escape audit passed its harness in **4/4** conditions (320×480, 32px text; Chromium/WebKit × light/dark) with zero page errors, unknown API paths, or writes. Escape closed both the image lightbox and its parent Mate seat-information dialog in all four runs. Chromium returned focus to the seat-panel opener; WebKit's active focus target could not be identified. The static Vite bundle and all API/image fixtures were local and synthetic; product source remains unchanged. Changing this nested-dialog dismissal behavior requires its own scoped approval. [Reproduction, screenshots, condition records, and hashes](artifacts/mate-seat-gallery-escape-audit-current-20261129-r1/README.md).

## Seat-view lightbox short-height keyboard scroll — 2026-11-29

- A current-source synthetic audit reproduced the short-height issue in **4/4** Chromium/WebKit × light/dark conditions at 320×480 and 32px text. The failed-image lightbox had 240px of overflow; after Tab focused its scroll container, PageDown left `scrollTop` at zero. The body remained locked. Closing through the button restored focus to the thumbnail and kept the parent dialog open.
- A test-first Cypress assertion failed in both 320px/32px Mate themes against the baseline bundle (10/12 overall, 2 short-height failures). `SeatViewGallery` now handles PageDown/PageUp, arrow keys, Home, and End while its failed-image scroll container is focused. It does not change the normal image lightbox or API behavior.
- After the fix, a production-mode Vite build succeeded. The Mate Cypress matrix passed **12/12**, including the short-height regression; its geometry recorder still reports **14 control size/bounds/center findings in 6/12 conditions** for panel close/share controls and 320px/32px thumbnails. The shared public Stadium gallery matrix passed **12/12** with zero findings, including PageDown and PageUp at 320×480/32px in both themes. Playwright passed **4/4** Chromium/WebKit theme conditions: PageDown/End reached the 240px scroll maximum, PageUp/Home returned to zero, arrow keys moved the focused lightbox, and close restored the thumbnail with the parent still open. All fixtures were synthetic; there were no API writes or page errors. The harness blocked off-origin `cdn.jsdelivr.net` requests in the four runs. [Commands, captures, source/bundle hashes, and limits](artifacts/mate-seat-gallery-short-height-keyboard-audit-current-20261129-r1/README.md)

## Mate application current-source recheck

- The Mate application matrix passed **72/72** across 320/390/1280px × 16/32px × light/dark and six form/loading/error/retry/ticket states. All 72 records show zero findings for overflow, clipping, control sizing, and reachability.
- Application submission and ticket analysis were intercepted by Cypress and answered with synthetic responses. No real application, ticket, payment, database, or storage operation occurred. [Captures, condition records, and hashes](artifacts/mate-apply-current-20261128-r1/README.md)

## Mate check-in current-source recheck

- The Mate check-in matrix passed **12/12** across 320/390/1280px × 16/32px × light/dark. Loading, status-query failure/retry, validation, request failure/retry/success, overview, and desktop/mobile actions produced zero layout findings. Every measured action met the 44px height target.
- Synthetic check-in requests were intercepted locally; no backend, real party, game, ticket, or participant data was used. [Captures, condition records, and hashes](artifacts/mate-checkin-current-20261128-r1/README.md)

## Mate manage delete-entry current-source recheck

- The approved mobile delete-entry/confirmation flow passed **8/8** representative synthetic conditions. Mobile control bounds/hit testing and 44px actions passed; approved-party deletion remained blocked; cancel preserved the route and an in-progress draft. No delete confirmation or business write was sent.
- The initial run was rejected only by the Cypress guard's stale local-asset allowlist; after allowing the exact checked-in recovery bootstrap script, the run passed. This was a test-only adjustment. [r2 captures, measurements, and hashes](artifacts/mate-manage-delete-entry-current-20261128-r2/README.md)

## Mate manage broader current-source responsive recheck

- The broader synthetic manage matrix passed **24/24** across `empty`/`mixed` data × 320/390/1280px × 16/32px text × light/dark. Party/application loading, application failure and retry recovery, overview, all three application tabs, and representative action-control geometry were recorded. There were zero layout findings across 396 screenshots.
- Tabs and retry were exercised; approve/reject/chat/check-in controls were measured but not activated. The mutation counter asserted zero non-read API requests. API requests were intercepted, off-origin traffic was prevented, and the local Vite proxy target was intentionally closed. No backend, database, provider, or real user data was used.
- The first diagnostic run revealed a missing slash wildcard in the test's status-specific API matcher. That test-only path matcher was corrected before the passing run; no product UI source was changed. Connected normal-data display and approved-reference parity remain unverified. [Current captures, condition records, command, and source hashes](artifacts/mate-manage-responsive-current-20261129-r2/README.md)

## Mate chat current-source evidence audit

- Revalidated the 2026-11-27 Mate chat run against the current worktree: all four component/spec input hashes match, all **24/24** condition records have zero findings, and all 367 artifact hashes verify.
- The matrix covers empty/history, loading/error/retry, broken attachment fallback, composer controls/draft, native keyboard focus, and mobile dock clearance. The typed draft was not sent; the read-mark request was intercepted. [Run details and captures](artifacts/mate-chat-current-recheck-20261127-r1/README.md)

## Admin users current-source recheck

- The Admin users matrix passed **24/24** across ADMIN/SUPER_ADMIN, 320/390/1280px, 16/32px, and both themes. Loading, populated, search-empty, query-error, and healthy-empty states passed with zero layout findings; all condition records show zero writes.
- Delete and role-change actions were not activated. Synthetic API responses were intercepted; no backend, database, or real account data was used. [Captures, condition records, and hashes](artifacts/admin-users-current-20261128-r1/README.md)

## Admin role confirmation current-source recheck — 2026-11-29

- 승인된 역할 확인창 범위가 320/390/1280px × 16/32px 글자 × requested light/dark의 **12/12 조건에서 통과**했습니다. Admin dark-only 표면, 이유 입력 및 동작 컨트롤 44px, 대화상자 키보드 순환, 취소/Escape, 본문 스크롤 잠금 복구, 호출 전 역할 유지, 닫힌 뒤 원래 선택 위치 복원을 검사했습니다.
- Cold-chunk fallback은 320px / 16px / light의 합성 조건에서 modal focus, scroll lock, Escape 및 취소 버튼을 검사했습니다. 취소 후 지연된 lazy chunk가 끝나도 대화상자가 다시 열리지 않았습니다.
- The exact approved scope also passed a current-source Electron 138 rerun, **12/12**, with zero findings/writes/unknown API reads; current hashes and the second-run summary are recorded in [the role-dialog artifact](artifacts/admin-role-dialog-current-20261129-r1/README.md).
- A fresh isolated current-worktree run passed the focused Node suite **10/10**, the production Vite build (5,792 modules), and the approved Cypress matrix **12/12**. The matrix saved 97 captures and 12 completed records with zero design findings, API writes, or unregistered API/auth reads. Each condition's off-origin request was intercepted and force-failed before network access; no role update was activated. [Current r2 captures, records, source hashes, and evidence checksums](artifacts/admin-role-dialog-current-20261129-r2/README.md).
- Latest production-bundle verification passed **12/12** at 320/390/1280px × 16/32px × requested light/dark. The 97 current captures and 12 condition records show zero visual findings, API writes, or unexpected API requests. Delayed lazy loading, close-before-resolution, focus restoration below the fixed header, 44px controls, and dark-only presentation passed; no role update was activated. [Latest r3 captures, source/build hashes, and checksums](artifacts/admin-role-dialog-current-20261129-r3/README.md).
- 최신 전체 소스 빌드(sitewide r6)에서 Cypress 12/12를 다시 통과했습니다. 테스트 전용 스크롤 여유를 추가해 기본 글자 데스크톱에서도 sticky header 경계의 포커스 복원을 직접 확인했고, 캡처 97개·측정 기록 12개 모두 시각 finding·쓰기·미등록 API 읽기 없이 끝났습니다. 각 조건에서 발생한 단일 타 출처 요청은 Cypress interceptor가 네트워크 전송 전에 차단했습니다. 역할 변경은 확인하지 않았습니다. [최신 캡처, 조건 기록, 현재 빌드/소스 해시](artifacts/admin-role-dialog-current-20261129-r6/README.md).
- 최신 재실행은 캡처 97개와 조건 기록 12개에서 디자인 finding, API 쓰기, 미등록 API 요청이 0임을 확인했습니다. 역할 변경 확인은 누르지 않았고 실계정·DB·백엔드는 사용하지 않았습니다. [2026-11-29 현재 소스 재실행, 명령 및 해시](artifacts/admin-role-dialog-recheck-20261129-final8/README.md) · [이전 빌드 게이트와 확인 기록](artifacts/admin-role-dialog-recheck-20261129-final7/README.md)
- A fresh, isolated run against the current worktree bundle passed Cypress **12/12** and the focused Node suite **10/10**. It saved 97 captures and 12 finished condition records with zero findings, writes, or unexpected API/auth reads; all 12 off-origin requests were intercepted. Role confirmation was not activated. [Current run, source/build fingerprints, and evidence hashes](artifacts/admin-role-dialog-current-20261129-r3-agent/README.md).
- 최신 정적 production 빌드(5,795 modules)에서 재검증해 Cypress **12/12**, 관련 Node 테스트 **16/16**을 통과했습니다. 97개 캡처 생성, 12개 조건 ledger 완료, 측정 304건, 디자인 finding·API 쓰기·예상 밖 API/auth 조회 0건이었습니다. cold-chunk fallback 닫힘·지연 응답 후 재개방 방지, 44px 컨트롤, dark-only 표시, 헤더 아래 포커스 복귀를 확인했고 확인 동작은 실행하지 않았습니다. [이번 실행 기록·조건 ledger·대표 캡처·소스/빌드 해시](artifacts/admin-role-dialog-current-20261129-r7/README.md).

## Admin summary-statistics current-source recheck — 2026-11-29

- The approved unknown/zero/cached-error presentation passed the focused Node suite **10/10** and the current-bundle Cypress matrix **12/12** across 320/390/1280px × 16/32px × light/dark.
- All 12 condition records finished the five synthetic states: loading, initial 503, successful 0/0/0, successful 123456/0/67, and cached values after a stale SPA remount/refetch 503. Values stayed unknown until success, true zero stayed `0`, and cached success including zero survived refetch failure.
- The run saved 180 screenshots and 12 condition records; zero layout findings, mutations, or unexpected API/auth reads were recorded. Three off-origin requests per condition were blocked. The build tree was 558 files with SHA-256 `066df363fe1abc1ba628b6424b601fc90602fc90ab12dee9a778ed44853866a9`.
- This recheck covers the approved summary-statistics issue only. Full Admin state/design acceptance, including the separately recorded stadium/place state messages and AI status-label findings, remains open. [Captures, records, current-source hashes, commands, and limits](artifacts/admin-stats-current-recheck-20261129-r1/README.md)

## Admin reports current-source recheck

- The Admin reports matrix passed **12/12** across 320/390/1280px × 16/32px text × light/dark. List/detail loading, populated, query-error, recovery, late-error isolation, and healthy-empty states passed with zero recorded layout findings.
- The run saved 132 screenshots and 12 condition records, all with `writes: 0`. Only the read-only detail row was opened; moderation and appeal actions were not activated. Synthetic APIs were intercepted and off-origin requests aborted. No backend, database, or real report/user data was used. [Captures, condition records, and hashes](artifacts/admin-reports-current-20261128-r1/README.md)

## Admin stadium/place current-source recheck

- The initial r1 matrix exposed visual defects in enlarged-text loading/error copy, Admin dialog theming, and control sizing. Scoped component styles were updated for readable loading/error text, dark-only create/edit/delete dialogs, and 44px targets.
- Follow-up r9 passed **12/12** across 320/390/1280px × 16/32px × light/dark. The suite now explicitly checks narrow loading layout, text fragmentation, spinner dimensions, full error-copy visibility, dark-only dialog readability, 44px controls, and horizontal overflow. It saved 168 screenshots and 12 condition records; each record has zero visual findings and `writes: 0`. Create/edit dialogs and delete confirmation were opened and canceled; no submit or delete was activated. [Run details, captures, condition records, and checksums](artifacts/admin-stadiums-current-20261128-r9/README.md)
- Two state-message findings remain in all conditions: a failed places query still shows the healthy-empty message, and an empty stadium list still asks the operator to select a stadium. They require a separately scoped behavior fix whose approval is still pending; they are not counted as visual fixes. No API/backend/database or real data was used.
- The direct production Vite build passed. `npm run build` exited 1 at `bundle-guard` because the global CSS and several route/chunk budgets exceeded configured limits; this run does not establish whether those size deltas predate the current work.

### Previous rebuilt-bundle state-message recheck — 2026-11-29 (r1)

- The same 12-condition Cypress matrix passed on the latest 553-file production bundle (`dist` SHA-256 `18a4aab0f4fa006511a9a102a614c6ac4b37dda1a2daca628429286dd720b6b0`). It saved 168 screenshots and 12 condition records; all visual findings and writes remained zero.
- Both state-message findings were reconfirmed in every condition: a failed places query is accompanied by the healthy-empty copy, and a successful empty stadium list prompts the operator to select an unavailable stadium. The test records these separately from visual pass/fail. [Latest captures, state records, source hashes, and proposed scope](artifacts/admin-stadiums-current-20261129-r1/README.md)

### Latest rebuilt-bundle state-message recheck — 2026-11-29 (r2)

- Re-ran the same 12-condition Cypress matrix on the current 558-file bundle (`dist` SHA-256 `066df363fe1abc1ba628b6424b601fc90602fc90ab12dee9a778ed44853866a9`). All 12 layout/state scenarios passed, with zero visual findings and writes; 168 screenshots and 12 condition records were saved.
- Both state-message findings remain in every condition: a synthetic places 503 is shown beside the healthy-empty places message, and an empty stadium list asks the operator to select a nonexistent stadium. The records contain 24 `pendingStateFindings` in total, separate from the zero visual findings.
- The six relevant test/component/API source hashes are unchanged from r1. No product code changed. The preview proxy targeted closed loopback port 9; no backend, database, provider, external baseball data, or real user data was used. [Latest captures, condition records, source hashes, and scoped proposed fix](artifacts/admin-stadiums-current-20261129-r2/README.md)

### Current generated bundle state-message recheck — 2026-11-29 (r3)

- After the local build changed the `dist` tree hash, the same 12-condition Cypress matrix was rerun on the current 558-file bundle (`dist` SHA-256 `0dcd186ded60a8d4328b9ce1466ceb4879651f1b6b7a59b9f6fc226a33febea7`). Cypress passed 12/12 visual assertions and saved 168 screenshots plus 12 records; visual findings and writes were zero.
- The separate state-message ledger still records both findings in every condition (24 total): places 503 retains healthy-empty copy, and an empty stadium list asks the operator to select a nonexistent stadium. Source hashes still match the existing r2 source manifest. Product code remains unchanged pending approval.
- The preview used loopback only with its API proxy directed to closed port 9. [Current bundle captures, condition records, reproduction, and integrity data](artifacts/admin-stadiums-current-20261129-r3/README.md)

### Latest current-source state-message recheck — 2026-11-29 (r4)

- The approved frontend fix gives stadium-list and place-list query failures explicit in-panel alerts and shows a distinct successful-empty stadium message; the unavailable stadium selector/add action remain disabled. The API contract and mutation behavior were not changed.
- A fresh isolated Vite build transformed 5,793 modules and produced 553 files (`993802f39c6ba12ea0fe230b2d582641d0c31d78b6f057027027bbae2298b6da`). Cypress passed **12/12** across 320/390/1280px × 16/32px × light/dark. All 12 JSON records have zero visual/state-copy findings and `writes: 0`; 168 screenshots were saved. The 24 empty-state word measurements confirm each Korean word stays on one rendered line.
- Focused panel/runtime tests passed 9/9 and the Visual QA state-adapter test file passed 301/301. TypeScript checking passed for source and Cypress files with the separate `src/components/dm/messageOrdering.test.ts` excluded. Unfiltered `tsc --noEmit` reports that test's unresolved `./messageOrdering` import and three implicit-`any` callback parameters; no DM files were changed for this task. Create/edit/delete dialogs were opened and canceled. Synthetic reads were intercepted, all writes were blocked, and the loopback proxy targeted closed port 9. No backend, database, provider, external baseball data, or real user data was used. The preview was stopped after the run.
- [r4 captures, condition records, source hashes, bundle hash, and reproduction commands](artifacts/admin-stadiums-current-20261129-r4/README.md)

## Admin posts and Mate lists current-source recheck

- Cypress passed **24/24** across both lists, 320/390/1280px × 16/32px × light/dark. Held and overlapping loading, populated long-content rows, query error, recovery, and healthy-empty states passed with zero design findings.
- All 24 condition records show zero writes. Delete controls remained reachable and met 44px; no moderation/delete action was activated. [Captures, condition records, and hashes](artifacts/admin-community-current-20261128-r1/README.md)

## Legal pages mobile content-width current-source recheck

- The approved `/terms` and `/privacy` mobile spacing/list-indent fix passed **24/24** against the current production bundle: 320/390px at 16/32px, plus 1280px at 16/32px, in light and dark themes. The strengthened run saved 40 screenshots.
- Every rendered Markdown text-line rectangle stayed within its content box at all 24 conditions, including 1280px / 32px. The mobile checks also assert 24px list indentation, at least 200px list text width, no list/document horizontal overflow, and final legal-line clearance above the sticky header and fixed mobile navigation.
- No product source changed in this verification. This establishes rendered bounds for the synthetic static documents; Figma/reference comparison and connected normal-data acceptance remain unverified. Overall design acceptance remains **ACTIVE / INCOMPLETE**.
- [Latest captures, test details, source hashes, and artifact checksums](artifacts/legal-pages-current-20261128-r3/README.md) · [Prior 24-condition run](artifacts/legal-pages-current-20261128-r2/README.md)

## Notice responsive and keyboard current-source recheck

- The latest current-source Notice responsive Cypress run passed **52/52** across 320px/390px/1400px widths, 16px/32px root text, light/dark themes, and synthetic loading/populated/empty/error states. Dense pagination controls passed their size and hit-test checks; 80 screenshots and source fingerprints are retained in the [r3 evidence bundle](artifacts/notice-responsive-current-20261129-r3/README.md).
- The first run of this recheck failed all 52 cases before layout assertions because a broad test-only `**/api/**` interceptor also returned 503 for Vite's `/src/api/authSessionGeneration.ts` module. The matcher is now limited to pathnames beginning `/api/`; the app source was not changed. [Browser request diagnostic](artifacts/notice-responsive-current-20261129-r3/interceptor-diagnostic.json).
- After allowing 0–4px browser rounding in the scroll-settling assertion, the current native keyboard rerun passed **8/12**; all four failures are mobile 32px-text cases in both themes. Page-2 activation returns scroll to the top while focus stays on the pagination button: it is below the viewport at 320px and covered by the mobile navigation at 390px.
- All four 1280px cases and all 16px-text mobile cases now reach and pass the focus measurement. The earlier 3px exact-zero timeout was a test tolerance issue, not a confirmed product defect. Synthetic API responses were intercepted; there were zero unexpected requests or writes. [Follow-up captures, condition records, source hashes, and commands](artifacts/notice-focus-rounding-recheck-20261129-r1/README.md) · [Initial responsive and keyboard evidence](artifacts/notice-current-recheck-20261128-r1/README.md)
- A browser-injected native-scroll candidate passed **12/12** on 2026-11-29, including Enter and Space activation with the focused control between fixed chrome. It was rerun on the current static bundle: 48 screenshots, 12 completed records, zero findings/unexpected requests, and source hashes matching `NoticePage.tsx`, `NoticePageRuntime.tsx`, and the Cypress spec. Product source remains unchanged pending scope approval. [Earlier candidate evidence](artifacts/notice-native-keyboard-candidate-current-20261129-r2/README.md) · [Current-bundle rerun and checksums](artifacts/notice-native-keyboard-candidate-current-20261129-r3/README.md)
- This Notice result does not complete route/state acceptance. Overall design acceptance remains **ACTIVE / INCOMPLETE**.

## Bookmarks image and keyboard current-source recheck

- WebKit measured **12/12** combinations of 320/390/1280px × 16/32px × light/dark using two synthetic posts and local synthetic image responses. The healthy thumbnail decoded at 120px and the failed thumbnail's accessible fallback appeared in all 12 conditions. No mutation requests were recorded.
- Keyboard focus reached the closed swipe-to-unbookmark action, but its hit target was covered by the card in all 12 conditions; opening the swipe action exposed it in all 12. The card's separate keyboard action remained obscured in four mobile enlarged-text cases (320/390px × 32px × both themes); it was clear in the other 8/12.
- No product source changed. The existing mobile card-layout approval does not resolve this keyboard focus finding; it needs a scoped focus-behavior decision before implementation. [Captures, measurements, commands, and source hashes](artifacts/bookmarks-current-recheck-20261128-r1/README.md)
- A fresh isolated current-worktree build and WebKit replay confirmed both findings: the closed swipe action receives keyboard focus but its hit target is covered in 12/12; the card bookmark action is covered by the mobile dock in the four 320/390px, 32px-text conditions. Opening the swipe row exposes its action in 12/12. The normal synthetic image decoded and failed-image placeholder appeared in 12/12. All 12 records show zero API writes. No product source changed; see the [current-bundle captures, records, source hashes, and checksums](artifacts/bookmarks-keyboard-current-20261129-r1/README.md).
- The earlier route-state Cypress suite passed **48/48** on its isolated bundle, covering healthy-empty, populated, held-loading, query-error, and Retry recovery across 12 viewport/text/theme combinations. Its 60 captures and measurements closed the route-state evidence gap for that run; keyboard-focus findings remain open pending their separate behavior approval. [Earlier route-state evidence and checksums](artifacts/bookmarks-route-states-current-20261129-r1/README.md).
- 현재 전체 소스 빌드(sitewide r6)에서도 같은 route-state suite가 **48/48** 통과했습니다. 합성 정상/빈/로딩/실패/재시도 복구 12조건과 캡처 60개를 새로 기록했으며, 별도 승인 대기 중인 키보드 포커스 finding은 그대로 남아 있습니다. [현재 빌드 캡처·측정·소스/번들 해시](artifacts/bookmarks-route-states-current-20261129-r3/README.md).

## Ranking share keyboard current-source recheck

- WebKit measured **24/24** synthetic ranking and 404 configurations across 320/390/1280px × 16/32px × light/dark, with 144 forward/reverse focus measurements. No page mutation requests were recorded; the 24 authentication reissue responses were synthetic and intercepted.
- The share call-to-action was clear after settling in all 24 forward-focus cases. Reverse focus was clear immediately in 24/24, but remained clear after 350ms and 2s in only 6/24; the other 18 cases were obscured or scrolled outside the viewport. No product source changed.
- This keyboard run did not cover settled-result, loading, or 503 page states. The existing ranking-share visual spec covers synthetic unsettled/settled/404/503 layouts but was not rerun in this current-source check. [Measurements, screenshots, commands, and source hashes](artifacts/ranking-share-current-recheck-20261128-r1/README.md)

## Ranking share reverse-focus candidate — 2026-11-29

- A browser-injected, CTA-only focus-scroll candidate was checked in **48/48** Chromium/WebKit configurations across 320/390/1280px × 16/32px × light/dark × synthetic ranking/404. Native Tab order was retained. All **240/240** samples kept the CTA focused, visibly focused, in-viewport, and unobscured at its hit-test center, including reverse focus after 350ms and 2 seconds; there was no horizontal overflow.
- The run saved 48 screenshots and recorded zero harness failures, candidate findings, unknown API reads, page errors, or writes. Product source was not changed; the candidate scroll handler was injected by the test. The original reverse-focus issue remains open until a product change is separately approved. Loading, settled-result, and 503 states remain outside this keyboard run.
- A representative 320px/32px screenshot also shows the CTA's final Korean syllable wrapping onto a line by itself. This separate text-wrap issue was not included in the candidate's assertions. [Run details, candidate script, screenshots, and fingerprints](artifacts/ranking-share-focus-candidate-current-20261129-r1/README.md)
- A separate browser-injected `word-break: keep-all` candidate passes **48/48** matching conditions without changing font size, horizontal geometry, or CTA hit-test reachability. At the critical 320px/32px condition, the text changes from a 145px/28px line split to approximately 55px/111px lines at the existing word boundary. Product source remains unchanged pending approval. [Measurements, screenshots, candidate script, and fingerprints](artifacts/ranking-share-cta-wrap-candidate-current-20261129-r1/README.md)

## Sitewide generic route geometry scan r7

- The generic scanner passed **757/757** scenarios across 38 scoped route patterns, 18 viewport profiles, the system color scheme, and 16px root text: 684 route/viewport checks plus 73 targeted route-state runs. There were 0 visual findings and 0 scan errors.
- The corrected session selector treated `/oauth/callback?state=visual-qa` as logged out; its 18 route/viewport runs resolved to `/oauth/callback` and passed. The separate route inventory reports 42 declarations, 38 scoped patterns, 4 exclusions, all 38 representative inputs accounted for, and no guest-selection mismatches. Eighteen public patterns still lack a generic guest representative.
- `node --test scripts/visual-qa-route-scope.test.mjs` passed **12/12** and `node --test scripts/visual-qa-audit.test.mjs` passed **34/34**. The separate callback matrix passed 12/12 across 320/390/1280px × 16/32px × light/dark.
- This scan checks shared route-load geometry only. It does not cover every route-specific state, guest/authenticated combination, 32px root text, explicit light/dark requests, native browser zoom, connected normal data, or approved-reference parity. The loopback static preview was stopped after scanning; no backend, production, external baseball data, real account, or user data was used. Overall design acceptance remains **ACTIVE / INCOMPLETE**.
- [Full report, coverage, reproduction, and integrity hashes](artifacts/sitewide-visual-qa-current-20261128-r7/README.md)

- Overall site design acceptance remains **ACTIVE / INCOMPLETE**.

## 2026-11-29 follow-up: shared Cheer card medium-width candidate

- Current-source synthetic diagnostics identified three medium-width failures at 32px root text: a long public-profile repost label expanded document width to 1112px; My Page's auto-sized Cheer grid allowed a 540.13px card inside a 460px list track; and a 310px bookmark card kept a 288px content minimum inside a 244px row.
- A browser-injected candidate wraps long repost/source labels, constrains the My Page grid/card to available width, stacks card content when its inline container is at most 400px, and wraps reaction controls within 640–1024px. It deliberately excludes the separate >=1280px action-layout question.
- Candidate Cypress: **48/48** across Feed, Profile, My Page Cheer posts, and Bookmarks × 640/768/1024px × 16/32px × light/dark. The checks include card/page bounds, text, image fallback, 44px interaction targets, center-point hit reachability, and one-line reaction counts. The intercept audit recorded zero writes, unknown reads, or off-origin requests.
- Candidate CSS was injected by the test. Product source is unchanged for this finding and implementation approval remains pending. Baseline/candidate measurements, screenshots, the replay spec, source fingerprints, and checksums are in [`cheer-card-responsive-review-20261129-r1`](artifacts/cheer-card-responsive-review-20261129-r1/README.md).
- This is synthetic layout evidence only. Normal connected data and approved-reference parity remain unverified.

## Cheer edit current-source recheck — 2026-11-30

- The current source passed **24/24** synthetic Cypress checks: 12 form-state/layout conditions and 12 image pending/failure/retry conditions across 320/390/1280px × 16/32px × light/dark. The state records show zero findings and zero write requests; each image-safety save attempt was answered with synthetic 503 before forwarding. The run saved 132 state screenshots, 12 image-safety screenshots, and 12 JSON condition records. [Commands, captures, records, and source hashes](artifacts/cheer-edit-current-20261130-r1/README.md)
- The failed-image placeholder's accessible name was normalized to “이미지 N번을 불러올 수 없습니다”; API and save behavior were unchanged. Cypress fixtures now explicitly pass Vite modules while keeping synthetic API and image responses in the test intercept chain.
- A post-run screenshot review found that the image-safety spec's default `scrollIntoView()` capture put the placeholder under the sticky header. The test-only capture alignment was corrected and the image-safety matrix rerun **12/12**; all 12 refreshed screenshots show the placeholder below the header.
- `npm run build` produced the Vite client bundle but stopped at the bundle guard on current-worktree aggregate budgets. The build gate remains unresolved; connected normal data and approved-reference parity also remain unverified. Cheer and overall site design acceptance remain **ACTIVE / INCOMPLETE** because other route findings and reference-data acceptance remain outstanding.

## Admin post and Mate delete-dialog recheck — 2026-12-01

- The partial Admin scan exposed a theme and target-size regression in the post and Mate deletion confirmations: the dialog became white under a light request and desktop Cancel/Delete controls measured 40.5px.
- Both dialogs now use the approved Admin dark-only surface and text palette, and both action buttons retain a 44px minimum at desktop breakpoints. The existing dismissal paths remain unchanged.
- Production Vite build succeeded with 5,795 modules transformed. Focused Node tests passed 11/11. The source-matched static-bundle Cypress matrix passed **24/24** across post/Mate dialogs × 320/390/1280px × 16/32px × light/dark. All 24 records show zero findings, writes, unknown reads, or overflow; measured minimum button height is 44px and minimum sampled text contrast is 12.02:1. [Records, captures, hashes, and commands](artifacts/admin-community-delete-dialog-current-20261201-r1/README.md).
- A broader 27-spec Admin batch was attempted first. Vite dev-server mode failed to load lazy source modules; a static-bundle rerun advanced through partial records but stopped producing output during the community-delete spec and was stopped after the same condition had no new captures. The batch is **incomplete** and is not counted as Admin acceptance. The focused 24-condition static-bundle run above completes this dialog scope only.
- Full Admin and sitewide design acceptance remain **ACTIVE / INCOMPLETE**.



## Mate party card mobile reflow — 2026-12-01

- The approved narrow-screen card repair separates the schedule/status rows, positions status below date/time and clear of the favorite control, stacks matchup above full-width stadium/seat text, and puts host metrics below the wrapping host name. Desktop card/compact-row behavior and all party actions remain unchanged.
- The synthetic Cypress matrix passed **8/8** at 320/390px × light/dark × 16/32px. It checked status/favorite bounds, venue order and width, host wrapping/order, card bounds, document horizontal overflow, and zero API writes. The test saved 16 viewport captures; each fixture read was synthetic and off-origin requests were blocked.
- The focused MatePartyCard Node test passed **2/2**. A production Vite build transformed 5,795 modules successfully to `/tmp/kbo-mate-card-dist-r2`; `git diff --check` passed. [Commands, condition records, captures, and hashes](artifacts/mate-party-card-mobile-design-20261201-r6/README.md).
- This closes only the approved Mate card issue. Full Mate/Admin/sitewide acceptance remains **ACTIVE / INCOMPLETE**; connected normal-data rendering and approved-reference parity are still unverified.

## Admin Client Errors visual recheck — 2026-12-01

- The approved visual corrections now keep loading/empty table copy within the visible mobile table viewport, reflow the 320px/32px Client Errors heading and insights cards, and enforce the Admin dark-only detail-dialog palette under light-theme requests.
- Focused Node tests passed **19/19**. The synthetic Electron matrix passed **12/12** across 320/390/1280px × 16/32px × light/dark, saving 144 screenshots and 12 completed records. It reports zero in-scope visual findings, zero writes, zero unexpected API/auth reads, and 24/24 visible status-copy measurements.
- The evidence ledger separately retains four state-presentation findings in every condition: failed list/dashboard reads resemble healthy-empty results, and a prior read error remains after detail recovery. These behavior changes were not part of this approval. Four desktop default-text controls also remain below 44px (refresh/previous/next 42.375px; detail 40.375px); their resize was not included in this scope.
- [Commands, captures, condition records, measurements, and source hashes](artifacts/admin-client-errors-states-current-20261201-r6/README.md). This closes only the visual portion of this Client Errors slice. Full Admin/sitewide acceptance remains **ACTIVE / INCOMPLETE**; connected normal-data rendering and approved-reference parity remain unverified.
