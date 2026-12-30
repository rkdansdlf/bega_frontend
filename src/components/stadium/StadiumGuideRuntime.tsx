import { lazy, Suspense, useRef } from 'react';
import { Helmet } from 'react-helmet-async';
import { useParams } from 'react-router-dom';
import { buildStadiumDetailSeo, STADIUM_INDEX_SEO } from '../../seo/stadiumDetailSeo';
import { useStadiumDetailHead } from '../../seo/useStadiumDetailHead';
import { buildCanonicalUrl } from '../../seo/routeSeo';
import { Card } from '../ui/card';
import { Button } from '../ui/button';
import { KAKAO_API_KEY, CATEGORY_CONFIGS, THEME_COLORS } from '../../utils/constants';
import { openKakaoMapRoute, type KakaoMapLoadFailureReason } from '../../utils/kakaoMap';
import {
  CaretDownIcon,
  MapPinIcon,
  RefreshIcon,
  WarningTriangleIcon,
} from '../icons/StadiumGuideIcons';
import { resolveStadiumSeatMapEntry } from './stadiumSeatMapRegistry';
import { StadiumSeatMapManualRequired } from './StadiumSeatMapStates';
import { SeatMapRuntimeShell } from '../stadiumSeatMap/SeatMapRuntimeShell';
import { resolveMapFallbackReason } from './stadiumMapFallbackReason';
import { getCategoryIcon } from '../../utils/stadium';
import { useStadiumGuide } from '../../hooks/useStadiumGuide';
import { useTheme } from '../../hooks/useTheme';
import { useAuthSession, useAuthProfileSnapshot } from '../../store/authStore';
import {
  hasValidCoordinates,
  normalizeOptionalText,
} from '../../utils/stadiumGuideUtils';
import { getStadiumDisplayName } from '../../utils/stadiumDisplay';
import type { CategoryType } from '../../types/stadium';
import './StadiumGuide.css';

const AuthenticatedStadiumFavoriteToggle = lazy(() => import('./AuthenticatedStadiumFavoriteToggle'));
const StadiumGuidePlacesRuntime = lazy(() => import('./StadiumGuidePlacesRuntime'));
const StadiumMobileActions = lazy(() => import('./StadiumMobileActions'));
const StadiumTodayContextCard = lazy(() => import('./StadiumTodayContextCard'));
// 지도 SDK 를 못 쓸 때만 필요해서 첫 화면 청크에 싣지 않습니다.
const StadiumMapFallback = lazy(() => import('./StadiumMapFallback'));
const AdSlot = lazy(() => import('../ads/AdSlot'));
const NotFound = lazy(() => import('../../pages/NotFound'));

export type StadiumGuideRuntimeVisualQaStateOverride = Partial<ReturnType<typeof useStadiumGuide>>;

type StadiumGuideRuntimeProps = {
  visualQaStateOverride?: StadiumGuideRuntimeVisualQaStateOverride;
};

const STADIUM_DARK_COLORS = {
  surface: 'var(--stadium-dark-surface)',
  raised: 'var(--stadium-dark-raised)',
  border: 'var(--stadium-dark-border)',
  borderStrong: 'var(--stadium-dark-border-strong)',
  text: 'var(--stadium-dark-text)',
  muted: 'var(--stadium-dark-muted)',
  accent: 'var(--stadium-dark-accent)',
  accentHex: '#7ed3b3',
} as const;

function StadiumGuideCategorySelector({
  selectedCategory,
  setSelectedCategory,
  disabled,
  isDark,
  columns = 'two',
  compact = false,
}: {
  selectedCategory: CategoryType;
  setSelectedCategory: (category: CategoryType) => void;
  disabled: boolean;
  isDark: boolean;
  columns?: 'two' | 'four';
  compact?: boolean;
}) {
  const gridClass = compact
    ? 'grid grid-cols-2 gap-2 sm:grid-cols-4'
    : `grid grid-cols-2 gap-3 sm:gap-4 ${columns === 'four' ? 'lg:grid-cols-4' : ''}`;
  const buttonClass = compact
    ? 'stadium-guide-category-button flex h-auto min-h-21.5 flex-col items-center justify-center gap-2.5 rounded-xl border px-2 py-3 shadow-sm transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:hover:translate-y-0'
    : 'stadium-guide-category-button flex min-h-[108px] flex-col items-center justify-center gap-2.5 rounded-2xl border-2 px-3 py-5 shadow-sm transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:hover:translate-y-0 sm:min-h-[132px] sm:gap-3 sm:py-8';
  const iconWrapClass = compact
    ? 'rounded-full p-2.5'
    : 'rounded-full p-2.5 sm:p-3';
  const iconClass = compact ? 'h-6 w-6' : 'h-6 w-6 sm:h-8 sm:w-8';
  const labelClass = compact
    ? 'max-w-full text-center text-sm font-black leading-tight break-keep'
    : 'text-sm font-bold sm:text-17 break-keep';

  return (
    <div className={gridClass} data-testid="stadium-guide-category-grid">
      {Object.values(CATEGORY_CONFIGS).map((config) => {
        const Icon = getCategoryIcon(config.iconKey);
        const isSelected = selectedCategory === config.key;
        const categoryAccent = isDark && (config.key === 'store' || config.key === 'parking')
          ? STADIUM_DARK_COLORS.accentHex
          : config.color;

        return (
          <button
            type="button"
            key={config.key}
            onClick={() => { setSelectedCategory(config.key); }}
            disabled={disabled}
            aria-pressed={isSelected}
            aria-label={`${config.label} 주변 정보 보기`}
            className={buttonClass}
            style={{
              backgroundColor: isSelected
                ? (isDark ? `${categoryAccent}22` : config.bgColor)
                : (isDark ? STADIUM_DARK_COLORS.raised : 'white'),
              borderColor: isSelected
                ? (isDark ? `${categoryAccent}99` : config.borderColor)
                : (isDark ? STADIUM_DARK_COLORS.border : THEME_COLORS.border),
              color: isSelected
                ? (isDark ? categoryAccent : (config.textColor ?? categoryAccent))
                : (isDark ? STADIUM_DARK_COLORS.muted : THEME_COLORS.gray),
              opacity: disabled ? 0.5 : 1,
            }}
          >
            <div className={`${iconWrapClass} ${isSelected ? '' : 'stadium-guide-category-icon bg-gray-50 dark:bg-transparent'}`}>
              <Icon className={iconClass} />
            </div>
            <span className={labelClass}>
              {config.key === 'delivery' ? <>배달<wbr />픽업존</> : config.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export default function StadiumGuideRuntime({ visualQaStateOverride }: StadiumGuideRuntimeProps = {}) {
  const { theme, resolvedTheme } = useTheme();
  const runtimeState = useStadiumGuide();
  const mobileSeatMapHeadingRef = useRef<HTMLHeadingElement>(null);
  const { stadiumId: routeStadiumId } = useParams<{ stadiumId?: string }>();
  const guideState = {
    ...runtimeState,
    ...(import.meta.env.PROD ? undefined : visualQaStateOverride),
  };
  const {
    stadiums,
    selectedStadium,
    selectedCategory,
    setSelectedCategory,
    places,
    selectedPlace,
    isMapReady,
    mapContainer,
    handleStadiumChange,
    handlePlaceClick,
    stadiumsStatus,
    routeStadiumNotFound,
    placesStatus,
    nearbyStatus,
    mapStatus,
    stadiumsError,
    placesError,
    nearbyError,
    mapFailureReason,
    retryStadiums,
    retryPlaces,
    retryMap,
  } = guideState;

  // /stadium -> listing copy; /stadium/:id -> Korean stadium name once that stadium is loaded.
  // Until then (or if the API fails) the prerendered head is left untouched.
  const stadiumDetailSeo = !routeStadiumId
    ? STADIUM_INDEX_SEO
    : !routeStadiumNotFound && selectedStadium?.stadiumId === routeStadiumId
      ? buildStadiumDetailSeo(selectedStadium)
      : null;
  useStadiumDetailHead(
    stadiumDetailSeo,
    stadiumDetailSeo ? buildCanonicalUrl(routeStadiumId ? `/stadium/${routeStadiumId}` : '/stadium') : undefined,
  );

  const { isLoggedIn } = useAuthSession();
  const { userId: authUserId } = useAuthProfileSnapshot();
  const selectedStadiumId = selectedStadium?.stadiumId ?? null;
  const selectedStadiumDisplayName = getStadiumDisplayName(selectedStadium);
  const selectedStadiumTeam = selectedStadium?.team ?? null;
  const seatMapEntry = resolveStadiumSeatMapEntry(
    selectedStadiumId,
    selectedStadiumDisplayName,
    selectedStadiumTeam,
  );
  const seatMapBadgeLabel = seatMapEntry?.badgeLabel ?? '좌석도 준비 필요';

  const effectiveTheme = resolvedTheme ?? theme;
  const isDark = effectiveTheme === 'dark';
  const stadiumTitleColor = isDark ? STADIUM_DARK_COLORS.text : THEME_COLORS.primary;
  const stadiumAccentColor = isDark ? STADIUM_DARK_COLORS.accent : THEME_COLORS.primary;
  const stadiumActionStyle = {
    backgroundColor: isDark ? STADIUM_DARK_COLORS.accent : THEME_COLORS.primary,
    color: isDark ? '#03100b' : '#ffffff',
  };

  const isNearbyCategory = selectedCategory === 'store' || selectedCategory === 'parking';
  const listStatus = isNearbyCategory ? nearbyStatus : placesStatus;
  const listError = isNearbyCategory ? nearbyError : placesError;
  const hasStadiumCoordinates = hasValidCoordinates(selectedStadium?.lat, selectedStadium?.lng);
  const selectedStadiumAddress = normalizeOptionalText(selectedStadium?.address);
  const selectedStadiumPhone = normalizeOptionalText(selectedStadium?.phone);
  const canRenderMap = Boolean(selectedStadium && KAKAO_API_KEY && isMapReady && mapStatus === 'success' && hasStadiumCoordinates);
  // SDK 를 못 쓰면 회색 지도 자리 대신 사유별 안내 + 카카오맵 링크. 다시 시도 중에도 블록을 유지합니다.
  const mapFallbackReason: KakaoMapLoadFailureReason | null = resolveMapFallbackReason({
    hasSelectedStadium: Boolean(selectedStadium),
    canRenderMap,
    mapFailureReason,
    hasApiKey: Boolean(KAKAO_API_KEY),
    mapStatus,
    hasStadiumCoordinates,
  });
  const stadiumControlsDisabled = stadiumsStatus === 'loading' || stadiumsStatus === 'empty' || stadiumsStatus === 'error';
  const listControlsDisabled = stadiumControlsDisabled || !selectedStadium;
  const renderSeatMap = () => {
    if (!seatMapEntry) {
      return (
        <div data-testid="stadium-seat-map">
          <StadiumSeatMapManualRequired stadiumName={selectedStadiumDisplayName} />
        </div>
      );
    }

    const seatMapResetKey = [
      seatMapEntry.id,
      selectedStadiumId,
      selectedStadium?.stadiumName,
    ].filter(Boolean).join(':');
    const shellResetKey = `${seatMapEntry.shellTemplate}:${seatMapResetKey}`;

    return (
      <SeatMapRuntimeShell
        key={shellResetKey}
        template={seatMapEntry.shellTemplate}
        usesCoordinateGeometry={seatMapEntry.usesCoordinateGeometry}
        badgeLabel={seatMapEntry.badgeLabel}
        stadiumName={selectedStadiumDisplayName}
        resetKey={shellResetKey}
        createComponent={seatMapEntry.createComponent}
      />
    );
  };

  if (routeStadiumNotFound) {
    return (
      <>
        <Helmet>
          <meta name="robots" content="noindex,nofollow" />
          <title>페이지를 찾을 수 없습니다 | BEGA</title>
        </Helmet>
        <Suspense fallback={null}>
          <NotFound />
        </Suspense>
      </>
    );
  }

  return (
    <>
    <div
      className="stadium-guide-page min-h-screen break-keep [overflow-wrap:anywhere] bg-white dark:bg-background transition-colors duration-200"
      data-testid="stadium-guide-runtime"
    >
      <div className="stadium-guide-content-shell max-w-7xl mx-auto py-8">
        {/* Premium Hero Section */}
        <section
          className="stadium-hero-container rounded-2xl border border-primary/30 py-5 sm:py-6"
          style={{
            backgroundColor: isDark ? undefined : THEME_COLORS.primaryBg,
          }}
        >
          <div className="relative z-10 flex min-w-0 flex-col gap-2">
            <div className="flex min-w-0 flex-wrap items-center gap-3">
              <div className="shrink-0">
                <MapPinIcon className="h-5 w-5 text-primary" style={{ color: isDark ? STADIUM_DARK_COLORS.accent : undefined }} />
              </div>
              <h1
                data-testid="stadium-guide-title"
                className="min-w-0 flex-1 basis-[12ch] font-bold text-left text-xl tracking-tight text-primary sm:text-2xl text-balance"
                style={{ color: isDark ? STADIUM_DARK_COLORS.accent : undefined }}
              >
                구장 가이드
              </h1>
            </div>
            <p
              data-testid="stadium-guide-description"
              className="stadium-guide-muted min-w-0 w-full max-w-none text-sm leading-relaxed text-gray-700 dark:text-white/90 sm:text-base"
            >
              KBO 구장의 위치와 좌석 시야, 주변 맛집을
              확인하세요.
            </p>
          </div>
        </section>

        {stadiumsStatus === 'error' && stadiumsError && (
          <div className="bg-red-50 border border-red-200 text-red-700 dark:bg-red-950/30 dark:border-red-400/30 dark:text-red-200 px-4 py-3 rounded-lg mb-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <WarningTriangleIcon className="w-4 h-4 flex-shrink-0" />
              <span className="text-body">{stadiumsError}</span>
            </div>
            <Button
              size="sm"
              variant="outline"
              className="min-h-11 text-red-700 border-red-300 hover:bg-red-50 dark:bg-transparent dark:text-red-200 dark:border-red-400/30 dark:hover:text-red-200 dark:hover:bg-red-400/10 flex-shrink-0"
              style={{ minHeight: 'var(--touch-target-min)' }}
              onClick={retryStadiums}
            >
              <RefreshIcon className="w-3.5 h-3.5 mr-1" />
              재시도
            </Button>
          </div>
        )}

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2 lg:gap-12">
          <div className="space-y-7 sm:space-y-8">
            <div>
              <h2 className="text-xl mb-4 font-bold dark:text-white text-balance" style={{ color: stadiumTitleColor }}>
                구장 선택
              </h2>
              <div className="relative">
                <select
                  id="stadium-guide-select"
                  value={selectedStadium?.stadiumId || ''}
                  onChange={(e) => handleStadiumChange(e.target.value)}
                  disabled={stadiumControlsDisabled}
                  aria-label="구장 선택"
                  aria-busy={stadiumsStatus === 'loading'}
                  className="stadium-guide-select stadium-guide-control w-full rounded-2xl border-2 bg-white pl-[min(1rem,4vw)] py-4 pr-[min(2.75rem,15vw)] text-[length:min(1rem,5.5vw)] font-bold shadow-sm transition-all cursor-pointer focus:ring-2 focus:ring-primary/20 dark:text-white sm:pl-6 sm:py-6 sm:pr-12 sm:text-lg"
                  style={{
                    borderColor: isDark ? STADIUM_DARK_COLORS.borderStrong : THEME_COLORS.primary,
                  }}
                >
                  {stadiums.length === 0 && (
                    <option value="">
                      {stadiumsStatus === 'loading'
                        ? '구장 목록 로딩 중...'
                        : stadiumsStatus === 'error'
                          ? '구장 정보를 불러오지 못했습니다.'
                          : '등록된 구장이 없습니다.'}
                    </option>
                  )}
                  {stadiums.map((stadium) => (
                    <option key={stadium.stadiumId} value={stadium.stadiumId}>
                      {getStadiumDisplayName(stadium)}
                    </option>
                  ))}
                </select>
                <div className="pointer-events-none absolute right-[min(1rem,4vw)] top-1/2 -translate-y-1/2 sm:right-6">
                  <CaretDownIcon
                    className="h-7 max-h-[9vw] w-7 max-w-[9vw]"
                    style={{ color: isDark ? STADIUM_DARK_COLORS.accentHex : THEME_COLORS.primary }}
                    aria-hidden="true"
                  />
                </div>
              </div>
            </div>

            <div>
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-bold dark:text-white text-balance" style={{ color: stadiumTitleColor }}>
                  구장 위치 & 단축 경로
                </h2>
              </div>

              {selectedStadium && (
                <div
                  className="stadium-guide-panel-strong mb-6 rounded-2xl border-2 p-4 shadow-sm sm:p-6"
                  style={{
                    backgroundColor: isDark ? undefined : THEME_COLORS.primaryBg,
                    borderColor: isDark ? undefined : THEME_COLORS.primary,
                  }}
                >
                  <div className="flex flex-col items-start justify-between gap-4 md:flex-row md:flex-wrap md:items-center">
                    <div className="min-w-0 flex-1 md:basis-52">
                      <div className="mb-3 flex flex-wrap items-center gap-3">
                        <div className="shrink-0 p-1.5 bg-primary/10 rounded-lg dark:bg-[rgba(126,211,179,0.08)]">
                          <MapPinIcon className="w-5 h-5" style={{ color: stadiumAccentColor }} />
                        </div>
                        <h3 className="min-w-0 max-w-full break-keep text-[length:min(1.25rem,7.5vw)] leading-[1.4] [overflow-wrap:anywhere] dark:text-white" style={{ fontWeight: 800, color: stadiumTitleColor }}>
                          {selectedStadiumDisplayName}
                        </h3>
                        {isLoggedIn && selectedStadiumId && (
                          <Suspense fallback={null}>
                            <AuthenticatedStadiumFavoriteToggle stadiumId={selectedStadiumId} />
                          </Suspense>
                        )}
                      </div>
                      {selectedStadiumAddress && (
                        <p className="stadium-guide-muted mb-2 flex items-center gap-2 text-sm text-gray-600 dark:text-white sm:text-17">
                          <span className="opacity-60">📍</span> {selectedStadiumAddress}
                        </p>
                      )}
                      {selectedStadiumPhone && (
                        <p className="stadium-guide-muted flex items-center gap-2 text-sm text-gray-600 dark:text-white sm:text-17">
                          <span className="opacity-60">📞</span> {selectedStadiumPhone}
                        </p>
                      )}
                    </div>
                    <Button
                      size="touch"
                      onClick={() => openKakaoMapRoute(selectedStadium.stadiumName, selectedStadium.lat, selectedStadium.lng)}
                      disabled={!hasStadiumCoordinates}
                      className="w-full rounded-xl px-6 text-base font-bold text-white shadow-lg transition-all active:scale-[0.98] disabled:opacity-50 md:w-auto sm:px-8 sm:text-lg"
                      style={stadiumActionStyle}
                    >
                      카카오맵 길찾기
                    </Button>
                  </div>
                </div>
              )}

              {selectedStadiumId && !routeStadiumNotFound && (
                <Suspense fallback={null}>
                  <StadiumTodayContextCard stadiumId={selectedStadiumId} />
                </Suspense>
              )}

              {canRenderMap ? (
                <div
                  className="stadium-guide-panel-strong rounded-[1.75rem] border-2 p-2 shadow-inner sm:rounded-[2.5rem] sm:p-3"
                  role="region"
                  aria-label={`${selectedStadiumDisplayName || '선택한 구장'} 주변 지도`}
                  style={{
                    backgroundColor: isDark ? undefined : THEME_COLORS.primaryLight,
                    borderColor: isDark ? undefined : THEME_COLORS.primary,
                  }}
                >
                  <div
                    ref={mapContainer}
                    className="stadium-guide-map overflow-hidden rounded-[1.35rem] sm:rounded-[2rem]"
                    aria-busy={mapStatus === 'loading'}
                  />
                </div>
              ) : mapFallbackReason && selectedStadium ? (
                <Suspense fallback={null}>
                  <StadiumMapFallback
                    reason={mapFallbackReason}
                    stadiumName={selectedStadium.stadiumName}
                    lat={selectedStadium.lat}
                    lng={selectedStadium.lng}
                    onRetry={retryMap}
                    isRetrying={mapStatus === 'loading'}
                  />
                </Suspense>
              ) : (
                <Card
                  className="stadium-guide-map-frame stadium-guide-panel-strong flex flex-col items-center justify-center rounded-[1.75rem] border-2 p-6 sm:rounded-[2.5rem] sm:p-12"
                  role="status"
                  aria-live="polite"
                  style={{
                    backgroundColor: isDark ? undefined : THEME_COLORS.primaryLight,
                    borderColor: isDark ? undefined : THEME_COLORS.primary,
                  }}
                >
                  <div className="flex h-16 w-16 items-center justify-center rounded-md border border-border bg-card">
                    <MapPinIcon className="h-8 w-8 opacity-70" style={{ color: stadiumAccentColor }} />
                  </div>
                  <span
                    className="mt-5 rounded-md border border-border bg-card px-2.5 py-1 text-xs font-semibold text-foreground"
                  >
                    {!selectedStadium
                      ? '구장 선택 필요'
                      : mapStatus === 'loading'
                        ? '지도 로딩 중'
                        : '지도 준비 중'}
                  </span>
                  <h3 className="mt-3 text-center text-lg sm:text-xl" style={{ color: stadiumTitleColor, fontWeight: 800 }}>
                    {selectedStadiumDisplayName || '구장을 선택하세요'}
                  </h3>
                  <p className="stadium-guide-muted mt-3 max-w-sm text-center text-sm leading-relaxed text-gray-600 dark:text-white sm:text-body">
                    {!selectedStadium
                      ? '구장을 선택하면 주변 지도를 표시합니다.'
                      : '지도를 불러오고 있어요.'}
                  </p>
                  {!selectedStadium && (
                    <p className="stadium-guide-muted mt-4 rounded-xl bg-white/70 px-4 py-3 text-center text-xs font-semibold text-gray-500 dark:bg-[rgba(0,0,0,0.82)] dark:text-white">
                      상단의 구장 선택 메뉴에서 원하는 구장을 먼저 선택하세요.
                    </p>
                  )}
                  {/* 운영자용 안내라 개발 빌드에서만 보여 준다. 일반 사용자 화면에는 위의 일반 문구만 남긴다. */}
                  {import.meta.env.DEV && selectedStadium && !KAKAO_API_KEY && (
                    <p className="stadium-guide-muted mt-4 rounded-xl bg-white/70 px-4 py-3 text-center text-xs font-semibold text-gray-500 dark:bg-[rgba(0,0,0,0.82)] dark:text-white">
                      운영 환경의 카카오맵 JavaScript API 키 설정을 확인해야 합니다.
                    </p>
                  )}
                </Card>
              )}
            </div>

            <div className="space-y-8 lg:hidden" data-testid="stadium-guide-mobile-panels">
              <div>
                <h2 className="text-xl mb-4 font-bold dark:text-white" style={{ color: stadiumTitleColor }}>
                  주변 정보 카테고리
                </h2>
                <StadiumGuideCategorySelector
                  selectedCategory={selectedCategory}
                  setSelectedCategory={setSelectedCategory}
                  disabled={stadiumControlsDisabled}
                  isDark={isDark}
                  compact
                />
              </div>

              <Suspense fallback={null}>
                <AdSlot
                  slotId="stadium_partner_1"
                  pageType="stadium"
                  contentId={selectedStadiumId !== null ? String(selectedStadiumId) : null}
                  disabled={!selectedStadiumId}
                  loggedIn={isLoggedIn}
                  userId={authUserId ? String(authUserId) : null}
                />
              </Suspense>

              <div>
                <Suspense fallback={null}>
                  <StadiumGuidePlacesRuntime
                    selectedStadiumId={selectedStadiumId}
                    selectedStadiumName={selectedStadiumDisplayName || null}
                    selectedCategory={selectedCategory}
                    places={places}
                    selectedPlace={selectedPlace}
                    listStatus={listStatus}
                    listError={listError}
                    retryPlaces={retryPlaces}
                    handlePlaceClick={handlePlaceClick}
                    listControlsDisabled={listControlsDisabled}
                    isDark={isDark}
                    isNearbyCategory={isNearbyCategory}
                  />
                </Suspense>
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <h2
                    ref={mobileSeatMapHeadingRef}
                    tabIndex={-1}
                    className="text-xl font-bold dark:text-white"
                    style={{ color: stadiumTitleColor }}
                  >
                    좌석 배치도
                  </h2>
                  <span
                    className="text-xs bg-primary/10 text-primary px-2 py-1 rounded-md font-bold"
                    style={{ color: stadiumAccentColor, backgroundColor: isDark ? 'rgba(126, 211, 179, 0.1)' : undefined }}
                  >
                    {seatMapBadgeLabel}
                  </span>
                </div>
                {renderSeatMap()}
                <div
                  className="h-[var(--mobile-footer-safe-bottom)] lg:hidden"
                  aria-hidden="true"
                  data-testid="stadium-mobile-bottom-spacer"
                />
              </div>
            </div>
          </div>

          <div className="hidden space-y-8 sm:space-y-10 lg:block" data-testid="stadium-guide-desktop-panels">
            <div>
              <h2 className="text-xl mb-4 font-bold dark:text-white" style={{ color: stadiumTitleColor }}>
                주변 정보 카테고리
              </h2>
              <StadiumGuideCategorySelector
                selectedCategory={selectedCategory}
                setSelectedCategory={setSelectedCategory}
                disabled={stadiumControlsDisabled}
                isDark={isDark}
                compact
              />
            </div>

            <Suspense fallback={null}>
              <AdSlot
                slotId="stadium_partner_1"
                pageType="stadium"
                contentId={selectedStadiumId !== null ? String(selectedStadiumId) : null}
                disabled={!selectedStadiumId}
                loggedIn={isLoggedIn}
                userId={authUserId ? String(authUserId) : null}
              />
            </Suspense>

            <div>
              <Suspense fallback={null}>
                <StadiumGuidePlacesRuntime
                  selectedStadiumId={selectedStadiumId}
                  selectedStadiumName={selectedStadiumDisplayName || null}
                  selectedCategory={selectedCategory}
                  places={places}
                  selectedPlace={selectedPlace}
                  listStatus={listStatus}
                  listError={listError}
                  retryPlaces={retryPlaces}
                  handlePlaceClick={handlePlaceClick}
                  listControlsDisabled={listControlsDisabled}
                  isDark={isDark}
                  isNearbyCategory={isNearbyCategory}
                />
              </Suspense>
            </div>
          </div>
        </div>

        <div className="mt-8 hidden lg:block" data-testid="stadium-guide-seatmap">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-bold dark:text-white" style={{ color: stadiumTitleColor }}>
              좌석 배치도
            </h2>
            <span
              className="text-xs bg-primary/10 text-primary px-2 py-1 rounded-md font-bold"
              style={{ color: stadiumAccentColor, backgroundColor: isDark ? 'rgba(126, 211, 179, 0.1)' : undefined }}
            >
              {seatMapBadgeLabel}
            </span>
          </div>
          {renderSeatMap()}
        </div>
      </div>
      <Suspense fallback={null}>
        <StadiumMobileActions
          stadiums={stadiums}
          selectedStadiumId={selectedStadium?.stadiumId}
          disabled={stadiumControlsDisabled}
          onChangeStadium={handleStadiumChange}
          onShowSeats={() => {
            const heading = mobileSeatMapHeadingRef.current;
            heading?.focus({ preventScroll: true });
            heading?.scrollIntoView({ block: 'start' });
          }}
        />
      </Suspense>
    </div>
    </>
  );
}
