import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const loadSource = (file: string) => readFile(new URL(file, import.meta.url), 'utf8');

const relativeLuminance = (rgb: readonly number[]) => rgb
  .map((channel) => channel / 255)
  .map((channel) => (
    channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4
  ))
  .reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0);

const contrastRatio = (foreground: readonly number[], background: readonly number[]) => {
  const foregroundLuminance = relativeLuminance(foreground);
  const backgroundLuminance = relativeLuminance(background);
  const lighter = Math.max(foregroundLuminance, backgroundLuminance);
  const darker = Math.min(foregroundLuminance, backgroundLuminance);
  return (lighter + 0.05) / (darker + 0.05);
};

test('reviewed small-text color pairs meet WCAG AA contrast', () => {
  const white = [255, 255, 255] as const;
  const red50 = [254, 242, 242] as const;
  const darkTicker = [23, 59, 52] as const;
  const orange50 = [255, 247, 237] as const;
  const lightCard = [248, 250, 252] as const;
  const black = [0, 0, 0] as const;
  const red300 = [252, 165, 165] as const;
  const red600 = [220, 38, 38] as const;
  const red700 = [185, 28, 28] as const;
  const orange400 = [251, 146, 60] as const;
  const orange700 = [194, 65, 12] as const;

  for (const [foreground, background] of [
    [red300, darkTicker],
    [white, red600],
    [red700, white],
    [red700, red50],
    [orange700, orange50],
    [orange700, lightCard],
    [orange400, black],
  ] as const) {
    assert.ok(contrastRatio(foreground, background) >= 4.5);
  }
});

test('production sample and status labels use the reviewed accessible colors', async () => {
  const [
    landingCss,
    cheerCardInteractions,
    cheerDetailActionBar,
    cheerDetailArticle,
    cheerCard,
    repostModal,
    predictionStats,
    mateDetailActions,
    mateDetailContent,
    stadiumGuide,
    stadiumGuidePlaces,
    mateManageApplications,
    mateManageContent,
    profileBlockButton,
    profileFollowButton,
    publicNavbarMenu,
    publicNavbarDesktop,
    navbar,
    daejeonSeatMap,
    sajikSeatMap,
  ] = await Promise.all([
    loadSource('./landing/Landing.css'),
    loadSource('./cheer/CheerCardInteractionsRuntime.tsx'),
    loadSource('./cheer/CheerDetailActionBarRuntime.tsx'),
    loadSource('./cheer/CheerDetailArticleRuntime.tsx'),
    loadSource('./cheer/CheerCard.tsx'),
    loadSource('./common/RepostModal.tsx'),
    loadSource('./prediction/PredictionStatsPanel.tsx'),
    loadSource('./mate/MateDetailActionSection.tsx'),
    loadSource('./mate/MateDetailContentRuntime.tsx'),
    loadSource('./stadium/StadiumGuideRuntime.tsx'),
    loadSource('./stadium/StadiumGuidePlacesRuntime.tsx'),
    loadSource('./mate/MateManageApplicationsRuntime.tsx'),
    loadSource('./mate/MateManageContentRuntime.tsx'),
    loadSource('./profile/BlockButton.tsx'),
    loadSource('./profile/FollowButton.tsx'),
    loadSource('./layout/PublicNavbarMenuPanel.tsx'),
    loadSource('./layout/PublicNavbarDesktopAuthControls.tsx'),
    loadSource('./layout/Navbar.tsx'),
    loadSource('./stadiums/daejeon/DaejeonSeatMapSvg.tsx'),
    loadSource('./stadiums/sajik/SajikSeatMapSvg.tsx'),
  ]);

  assert.match(landingCss, /\.landing-ticker-status-live\s*\{\s*color:\s*#fca5a5;/);
  assert.match(landingCss, /\.landing-phone-board-list li > div > p:first-child b\s*\{[^}]*background:\s*#dc2626;[^}]*color:\s*#fff;/);

  for (const source of [cheerCardInteractions, cheerDetailActionBar]) {
    assert.match(source, /text-red-700 dark:text-red-400/);
    assert.doesNotMatch(source, /text-red-500\/80 dark:text-red-400\/80/);
  }

  assert.match(repostModal, /text-body font-semibold text-red-700 dark:text-red-400/);
  assert.doesNotMatch(repostModal, /text-red-500\/70 dark:text-red-400\/70/);

  for (const source of [
    cheerCard,
    cheerDetailArticle,
    mateDetailActions,
    mateDetailContent,
    mateManageApplications,
    mateManageContent,
    profileBlockButton,
    profileFollowButton,
    publicNavbarMenu,
    publicNavbarDesktop,
    navbar,
  ]) {
    assert.match(source, /hover:text-red-700/, 'small red action labels darken on the red-50 hover surface');
  }

  for (const source of [stadiumGuide, stadiumGuidePlaces]) {
    assert.match(source, /text-red-700[^\n]*dark:text-red-200/);
  }

  assert.match(cheerDetailArticle, /bg-orange-50[^\n]*text-orange-700[^\n]*dark:[^\n]*text-orange-300/);
  assert.match(predictionStats, /text-orange-700 dark:text-orange-400/);
  assert.doesNotMatch(predictionStats, /text-orange-500\/70/);
  assert.match(mateDetailActions, /border-orange-600 text-orange-700[^']*dark:border-orange-400\/70 dark:text-orange-300/);
  assert.match(mateDetailContent, /border-orange-600 text-orange-700[^']*dark:text-orange-400/);
  for (const source of [daejeonSeatMap, sajikSeatMap]) {
    assert.match(source, /text-orange-700 dark:text-orange-300/);
    assert.doesNotMatch(source, /text-orange-600 dark:text-orange-300/);
  }
});
