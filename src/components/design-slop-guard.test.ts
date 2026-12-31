import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import * as ts from 'typescript';

const componentsRoot = path.dirname(fileURLToPath(import.meta.url));

const focusFiles = [
  'home/HomeMatchPanel.tsx',
  'home/HomeScheduledMatchPanel.tsx',
  'home/HomeRuntime.tsx',
  'prediction/PredictionRuntime.tsx',
  'prediction/PredictionRankingTab.tsx',
  'prediction/PredictionStatsPanel.tsx',
  'mate/Mate.tsx',
  '../pages/MatePage.tsx',
  'mate/MateListControlsRuntime.tsx',
  'mate/MateCheckInStatusRuntime.tsx',
  'mate/MateCheckInOverviewRuntime.tsx',
  'mate/MateChatViewRuntime.tsx',
  'mate/MateManageOverviewRuntime.tsx',
] as const;

const authFlowFiles = [
  'ui/auth-primitives.tsx',
  'auth/AuthLayout.tsx',
  'auth/auth-layout.css',
  'auth/Login.tsx',
  'auth/SignUp.tsx',
  'auth/PasswordReset.tsx',
  'auth/PasswordResetConfirm.tsx',
  'auth/AccountDeletionRecovery.tsx',
] as const;

const landingHeaderFiles = [
  'landing/Landing.tsx',
  'landing/Landing.css',
] as const;

const threeCardRhythmFiles = [
  'landing/Landing.tsx',
  'offseason/OffSeasonHomePrimaryRuntime.tsx',
  'offseason/OffSeasonHomeHighlightsRuntime.tsx',
  'admin/AdminPageDataRuntime.tsx',
] as const;

const summaryLayoutFiles = [
  'prediction/PredictionStatsPanel.tsx',
  'mate/MateCheckInStatusRuntime.tsx',
  'mate/MateCheckInOverviewRuntime.tsx',
  'mate/MateChatViewRuntime.tsx',
  'mate/MateManageOverviewRuntime.tsx',
] as const;

const adminVisualDebtFiles = [
  'admin/AdminPageRuntimeContent.tsx',
  'admin/AdminPageDataRuntime.tsx',
  'admin/AdminAiReleaseDecisionRuntime.tsx',
  'admin/AdminCoachAutoBriefOpsPanel.tsx',
  'admin/AdminDeletePlaceDialogContent.tsx',
  'admin/AdminPanelPrimitives.tsx',
  'admin/AdminPlaceDialogContent.tsx',
  'admin/AdminRoleChangeDialogContent.tsx',
  'admin/AdminStadiumsPanel.tsx',
  'admin/MatesAdminPanel.tsx',
  'admin/OffseasonMovementAdminDialogs.tsx',
  'admin/OffseasonMovementAdminPanel.tsx',
  'admin/OffseasonMovementAdminPanelContent.tsx',
  'admin/OffseasonMovementAdminResultsRuntime.tsx',
  'admin/PostsAdminPanel.tsx',
  'admin/StatCard.tsx',
  'admin/UsersAdminPanel.tsx',
  'admin/adminPageTabs.ts',
  'admin/clientErrorAdminShared.ts',
] as const;

const navGlassChromeFiles = [
  'layout/Navbar.tsx',
  'layout/PublicNavbar.tsx',
] as const;

const solidChromeFiles = [
  'auth/auth-layout.css',
  'common/LoadingSpinner.tsx',
  'landing/Landing.css',
] as const;

const placeholderCopyFiles = [
  'auth/SignUp.tsx',
  'common/ReportModal.tsx',
  'admin/OffseasonMovementAdminDialogs.tsx',
  'admin/AdminGameStatusRepairPanel.tsx',
  'admin/AdminPlaceDialogContent.tsx',
] as const;

const typographyHierarchyLockFiles = [
  'admin/OffseasonMovementAdminDialogs.tsx',
  'admin/OffseasonMovementAdminPanelContent.tsx',
  'admin/OffseasonMovementAdminResultsRuntime.tsx',
  'admin/AdminGameStatusRepairPanel.tsx',
  'mate/MateManageApplicationsRuntime.tsx',
  'mate/MateManageContentRuntime.tsx',
  'mate/MateApply.tsx',
  'mate/MateCheckIn.tsx',
  'mate/MateCheckInActionRuntime.tsx',
] as const;

const adminMotionLockFiles = [
  '../pages/AdminPage.tsx',
  'admin/AdminPageRuntimeContent.tsx',
  'admin/AdminPageDataRuntime.tsx',
  'admin/StatCard.tsx',
  'admin/OffseasonMovementAdminResultsRuntime.tsx',
  'admin/PostsAdminPanel.tsx',
  'admin/UsersAdminPanel.tsx',
  'admin/MatesAdminPanel.tsx',
  'admin/AdminStadiumsPanel.tsx',
] as const;

const consistencyLockFiles = [
  '../pages/AdminPage.tsx',
  'admin/AdminPageRuntimeContent.tsx',
  'admin/AdminPageDataRuntime.tsx',
  'admin/StatCard.tsx',
  '../utils/mateFlowUi.ts',
  'mate/MateApply.tsx',
  'mate/MateManageApplicationsRuntime.tsx',
  'mate/MateManageContentRuntime.tsx',
  'mate/MateCheckIn.tsx',
] as const;

const inlineSvgAllowedFiles = new Set([
  'auth/Login.tsx',
  'chatbot/CoachBriefingContentCardRuntime.tsx',
  'stadium/StadiumGuideRuntimeSeatMaps.gwangju.test.ts',
  'design-slop-guard.test.ts',
  'common/ImageLightbox.mobile.test.tsx',
  'admin/ClientErrorTrendChart.mobile.test.tsx',
  'admin/AdminIcons.tsx',
  'admin/ClientErrorTrendChart.tsx',
  'admin/AdminDetailIcons.tsx',
  'admin/AdminPanelIcons.tsx',
  'cheer/CommentItemIcons.tsx',
  'common/QrCodeSvg.tsx',
  'visual-qa/ImageLightboxHarness.tsx',
  'icons/AuthFlowIcons.tsx',
  'icons/CalendarIcons.tsx',
  'icons/CheerCardIcons.tsx',
  'icons/CheerComposerIcons.tsx',
  'icons/CheerDetailArticleIcons.tsx',
  'icons/CheerFlowIcons.tsx',
  'icons/CheerModalIcons.tsx',
  'icons/CheerShellIcons.tsx',
  'icons/CoachAnalysisResultIcons.tsx',
  'icons/EmojiPickerIcons.tsx',
  'icons/EndOfFeedIcons.tsx',
  'icons/ImageGridIcons.tsx',
  'icons/LandingIcons.tsx',
  'icons/MateApplyIcons.tsx',
  'icons/MateDetailIcons.tsx',
  'icons/MateCreateIcons.tsx',
  'icons/MateFlowIcons.tsx',
  'icons/NavbarIcons.tsx',
  'icons/NoticePageIcons.tsx',
  'icons/NotificationPanelIcons.tsx',
  'icons/OffseasonIcons.tsx',
  'icons/OptimizedImageIcons.tsx',
  'icons/SeatCategoryIcons.tsx',
  'icons/StadiumGuideIcons.tsx',
  'icons/TeamRecommendationTestIcons.tsx',
  'icons/TicketUploadIcons.tsx',
  'icons/VerificationDialogIcons.tsx',
  'chatbot/ChatBotConversationIcons.tsx',
  'chatbot/ChatBotSessionIcons.tsx',
  'dm/DirectMessageIcons.tsx',
  'home/HomeSecondaryIcons.tsx',
  'mypage/DiaryEditModeIcons.tsx',
  'mypage/DiaryformIcons.tsx',
  'mypage/MyPageFlowIcons.tsx',
  'mypage/ProfileEditSectionIcons.tsx',
  'prediction/PredictionShellIcons.tsx',
  'profile/UserProfileIcons.tsx',
  'ranking/RankingPredictionIcons.tsx',
  'stadiums/daejeon/DaejeonSeatMapSvg.tsx',
  'stadiums/daegu/DaeguSeatMapSvg.tsx',
  'stadiums/gocheok/GocheokFacilityGuide.tsx',
  'stadiums/gocheok/GocheokSeatMapSvg.tsx',
  'stadiums/gwangju/GwangjuSeatMapEditor.tsx',
  'stadiums/gwangju/GwangjuSeatMapSvg.tsx',
  'stadiums/incheon/IncheonSeatMapSvg.tsx',
  'stadiums/jamsil/JamsilBaseballField.tsx',
  'stadiums/jamsil/JamsilSeatMapSvg.tsx',
  'stadiums/jamsil/JamsilSunOverlay.tsx',
  'mypage/AccountSettingsSection.tsx',
  'prediction/PredictionMatchPreviewTab.tsx',
  'prediction/PredictionMatchTabEmptyState.tsx',
  'prediction/PredictionStatsPanel.tsx',
  'stadiums/sajik/SajikSeatMap.test.ts',
  'stadiums/sajik/SajikSeatMapEditor.tsx',
  'stadiums/sajik/SajikSeatMapSvg.tsx',
  'stadiums/suwon/SuwonSeatMapSvg.tsx',
  'stadiums/changwon/ChangwonSeatMapSvg.tsx',
  'DaejeonStadiumUxAuditContract.test.ts',
  'common/ImageLightbox.mobile.test.tsx',
  'admin/ClientErrorTrendChart.mobile.test.tsx',
  'visual-qa/ImageLightboxHarness.tsx',
  // 휴지통 SVG 를 앱 아이콘(createAppIcon→_AppIcon 공유 청크)으로 바꾸면 Navbar/CheerBookmarks 매니페스트가
  // bundle-guard 의 forbidden manifest dependency 에 걸린다. 의도적으로 인라인 SVG 를 유지한다.
  'common/SwipeToRevealRow.tsx',
  'stadium/StadiumGuideRuntimeSeatMaps.test.ts',
]);

function readComponent(relativePath: string) {
  return fs.readFileSync(path.join(componentsRoot, relativePath), 'utf8');
}

function collectVisibleText(source: string, fileName = 'component.tsx'): string {
  const sourceFile = ts.createSourceFile(
    fileName,
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const visibleText: string[] = [];

  const visit = (node: ts.Node) => {
    if (ts.isStringLiteralLike(node)) {
      visibleText.push(node.text);
    } else if (ts.isJsxText(node)) {
      visibleText.push(node.getText(sourceFile));
    }
    ts.forEachChild(node, visit);
  };

  visit(sourceFile);
  return visibleText.join('\n');
}

function collectSourceFiles(directory: string): string[] {
  const entries = fs.readdirSync(directory, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectSourceFiles(fullPath));
    } else if (/\.(?:ts|tsx)$/.test(entry.name)) {
      files.push(path.relative(componentsRoot, fullPath).split(path.sep).join('/'));
    }
  }

  return files.sort();
}

test('focused user surfaces avoid decorative uppercase tracking labels', () => {
  const decorativeMicroLabelPattern = new RegExp(['uppercase', '\\s+', 'tracking'].join(''));

  for (const relativePath of focusFiles) {
    assert.doesNotMatch(
      readComponent(relativePath),
      decorativeMicroLabelPattern,
      `${relativePath} should use normal metadata labels instead of decorative uppercase tracking`,
    );
  }
});

test('focused user surfaces do not reintroduce visible dash flourishes', () => {
  const typographicDashPattern = /[\u2013\u2014]/;

  for (const relativePath of focusFiles) {
    assert.doesNotMatch(
      collectVisibleText(readComponent(relativePath), relativePath),
      typographicDashPattern,
      `${relativePath} should avoid typographic dash flourishes in visible copy`,
    );
  }
});

test('visible dash detection ignores comments but still detects literal and JSX copy', () => {
  const source = [
    '// 허용되는 설명 — 주석',
    'const label = "표시 문구 — 금지";',
    'const Example = () => <span>또 다른 표시 — 금지</span>;',
  ].join('\n');
  const visibleText = collectVisibleText(source);

  assert.match(visibleText, /표시 문구 — 금지/);
  assert.match(visibleText, /또 다른 표시 — 금지/);
  assert.doesNotMatch(collectVisibleText('// 주석 — 허용\nconst label = "허용";'), /—/);
});

test('summary surfaces avoid equal three-card and four-card strips', () => {
  const equalStripTokens = [
    ['grid', 'cols', '3'].join('-'),
    ['sm:grid', 'cols', '3'].join('-'),
    ['xl:grid', 'cols', '4'].join('-'),
  ];

  for (const relativePath of summaryLayoutFiles) {
    const source = readComponent(relativePath);
    for (const token of equalStripTokens) {
      assert.ok(
        !source.includes(token),
        `${relativePath} should avoid equal summary strip token ${token}`,
      );
    }
  }
});

test('home and prediction headers use context labels instead of eyebrow fields', () => {
  const retiredField = 'eye' + 'brow';

  for (const relativePath of [
    'home/HomeMatchPanel.tsx',
    'home/HomeScheduledMatchPanel.tsx',
    'prediction/PredictionRuntime.tsx',
    'prediction/PredictionRankingTab.tsx',
  ]) {
    assert.ok(
      !readComponent(relativePath).includes(retiredField),
      `${relativePath} should not model product headers as eyebrow blocks`,
    );
  }
});

test('auth and landing headers do not expose generic eyebrow or kicker contracts', () => {
  const retiredField = 'eye' + 'brow';
  const retiredClassTokens = [
    ['auth', 'eye' + 'brow'].join('-'),
    ['ds', 'kicker'].join('-'),
  ];

  for (const relativePath of [...authFlowFiles, ...landingHeaderFiles]) {
    const source = readComponent(relativePath);
    assert.ok(
      !source.includes(retiredField),
      `${relativePath} should not expose an eyebrow prop or field`,
    );
    for (const token of retiredClassTokens) {
      assert.ok(
        !source.includes(token),
        `${relativePath} should not use retired ${token} styling`,
      );
    }
  }
});

test('auth flow copy avoids template micro-labels', () => {
  const retiredAuthLabels = [
    'Account Access',
    'New Account',
    'Password Recovery',
    'Check Your Inbox',
    'Reset Password',
    'Password Updated',
    'Recovery Complete',
    'Recovery Link',
  ];

  for (const relativePath of authFlowFiles) {
    const source = readComponent(relativePath);
    for (const label of retiredAuthLabels) {
      assert.ok(
        !source.includes(label),
        `${relativePath} should not render template auth label ${label}`,
      );
    }
  }
});

test('marketing and highlight surfaces avoid equal three-card rhythm', () => {
  const equalThreeColumnTokens = [
    ['grid', 'cols', '3'].join('-'),
    ['sm:grid', 'cols', '3'].join('-'),
    ['md:grid', 'cols', '3'].join('-'),
    ['lg:grid', 'cols', '3'].join('-'),
  ];
  const equalThreeItemPattern = /\[[^\]]*0,\s*1,\s*2[^\]]*\]\.map/;

  for (const relativePath of threeCardRhythmFiles) {
    const source = readComponent(relativePath);
    for (const token of equalThreeColumnTokens) {
      assert.ok(
        !source.includes(token),
        `${relativePath} should use asymmetric composition instead of ${token}`,
      );
    }
    assert.doesNotMatch(
      source,
      equalThreeItemPattern,
      `${relativePath} should not render three equal placeholder cards`,
    );
  }
});

test('admin operational surfaces avoid AI-purple and decorative glass tokens', () => {
  const retiredLiteralTokens = [
    'fuchsia',
    'purple',
    'violet',
    'bg-gradient-to-r',
    'bg-gradient-to-br',
    'backdrop-blur',
    'blur-3xl',
    'data:image/svg',
  ];
  const coloredGlowPattern = /shadow-(?:amber|emerald|sky|cyan|teal|rose|red|orange|fuchsia|purple|violet|indigo)-500\//;

  for (const relativePath of adminVisualDebtFiles) {
    const source = readComponent(relativePath);
    for (const token of retiredLiteralTokens) {
      assert.ok(
        !source.includes(token),
        `${relativePath} should not use retired admin visual token ${token}`,
      );
    }
    assert.doesNotMatch(
      source,
      coloredGlowPattern,
      `${relativePath} should avoid colored glow shadows in admin operational surfaces`,
    );
  }
});

test('glass chrome stays limited to the top navigation capsule', () => {
  for (const relativePath of navGlassChromeFiles) {
    const source = readComponent(relativePath);
    const blurCount = source.match(/backdrop-blur/g)?.length ?? 0;
    assert.equal(
      blurCount,
      1,
      `${relativePath} should keep glass only on the top navigation capsule`,
    );
    assert.ok(
      !source.includes('backdrop-saturate'),
      `${relativePath} should not add extra glass treatment to secondary chrome`,
    );
    assert.ok(
      !source.includes('shadow-mobile-chrome'),
      `${relativePath} should keep mobile bottom navigation on a solid surface`,
    );
  }
});

test('auth loading and landing chrome use solid surfaces instead of repeated glass', () => {
  const retiredGlassTokens = [
    'backdrop-filter',
    'backdrop-blur',
    'backdrop-saturate',
    'bg-card/70',
    'bg-white/85',
    'shadow-mobile-chrome',
    'blur-3xl',
    'surface-shadow-strong',
    'bg-gradient-to-r from-primary',
  ];

  for (const relativePath of solidChromeFiles) {
    const source = readComponent(relativePath);
    for (const token of retiredGlassTokens) {
      assert.ok(
        !source.includes(token),
        `${relativePath} should not use repeated glass chrome token ${token}`,
      );
    }
  }
});

test('visible placeholder copy avoids generic names and example domains', () => {
  const retiredPlaceholderTokens = [
    'Jane Doe',
    'John Doe',
    '홍길동',
    '김철수',
    '테스트유저',
    '테스트 유저',
    '@username',
    'example@email.com',
    'example.com',
    'tickets.example.com',
    'ops-team',
    '02-1234-5678',
    '37.123456',
    '126.987654',
  ];

  for (const relativePath of placeholderCopyFiles) {
    const source = readComponent(relativePath);
    for (const token of retiredPlaceholderTokens) {
      assert.ok(
        !source.includes(token),
        `${relativePath} should not expose generic placeholder token ${token}`,
      );
    }
  }
});

test('locked operational flows avoid decorative micro-label typography', () => {
  const retiredTypographyTokens = [
    'uppercase tracking',
    'tracking-[0.16em]',
    'tracking-[0.18em]',
    'tracking-wide',
    'tracking-wider',
    'tracking-widest',
    'text-3xl font-black',
    'text-4xl font-black',
    'Decision Queue',
    'Next Action',
    'Secondary Controls',
    'Check-In Credential',
    'Visible Rows',
    'Summary Filled',
    'Source Linked',
    'Structured Coverage',
    'Failed Rows',
  ];

  for (const relativePath of typographyHierarchyLockFiles) {
    const source = readComponent(relativePath);
    for (const token of retiredTypographyTokens) {
      assert.ok(
        !source.includes(token),
        `${relativePath} should not reintroduce decorative typography token ${token}`,
      );
    }
  }
});

test('admin operational motion stays targeted and reduced-motion aware', () => {
  const retiredMotionTokens = [
    'animate-fade-in-up',
    'animationDelay',
    'transition-all',
    'hover:scale',
    'active:scale',
  ];

  for (const relativePath of adminMotionLockFiles) {
    const source = readComponent(relativePath);
    for (const token of retiredMotionTokens) {
      assert.ok(
        !source.includes(token),
        `${relativePath} should not reintroduce broad or staggered motion token ${token}`,
      );
    }

    for (const line of source.split('\n')) {
      if (/animate-(spin|pulse|ping)/.test(line)) {
        assert.ok(
          line.includes('motion-reduce:animate-none'),
          `${relativePath} animated status feedback should respect reduced motion: ${line.trim()}`,
        );
      }
    }
  }
});

test('admin and mate surfaces keep consistency lock tokens out', () => {
  const retiredConsistencyTokens = [
    'bg-gradient-radial',
    'bg-gradient-to-br',
    'bg-[radial-gradient',
    'shadow-amber-500',
    'opacity-[0.03]',
    '<svg',
    'rounded-20',
    'rounded-22',
    'rounded-14',
    'rounded-2xl',
    'rounded-3xl',
    'rounded-[',
    'bg-[#',
    'dark:bg-[#',
    'text-[#',
    'border-[#',
    'bg-white/95',
    'dark:bg-card/95',
    'backdrop-blur',
    'ADMIN CONTROL',
    'BEGA Platform Management Dashboard',
    'BEGA Platform Admin Dashboard',
  ];

  for (const relativePath of consistencyLockFiles) {
    const source = readComponent(relativePath);
    for (const token of retiredConsistencyTokens) {
      assert.ok(
        !source.includes(token),
        `${relativePath} should not reintroduce consistency drift token ${token}`,
      );
    }
  }
});

test('inline svg stays limited to brand logos, charts, QR, seat maps, and fixtures', () => {
  for (const relativePath of collectSourceFiles(componentsRoot)) {
    const source = readComponent(relativePath);
    if (!source.includes('<svg') && !source.includes('<path')) {
      continue;
    }

    assert.ok(
      inlineSvgAllowedFiles.has(relativePath),
      `${relativePath} should use the app icon family instead of hand-rolled SVG`,
    );
  }
});
