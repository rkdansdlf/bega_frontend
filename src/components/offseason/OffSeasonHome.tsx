import { lazy, Suspense, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { getTeamKoreanName } from '../../utils/teamNames';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { useQuery } from '@tanstack/react-query';
import { PublicApiError, publicGet } from '../../api/publicClient';
import { fetchRankingSnapshot } from '../../api/rankings';
import { useCurrentTime } from '../../hooks/useCurrentTime';
import { isManualBaseballDataRequiredCode } from '../../utils/errorUtils';
import { formatOpeningDateLabel, resolveOffseasonSeasonContext } from '../../utils/offseasonSeason';
import { SECTION_FILTER_OPTIONS } from './offseasonListTypes';
import { matchesSectionFilter } from './offseasonListUtils';
import type { Ranking } from '../../types/home';

export interface AwardData {
  award: string;
  playerName: string;
  team: string;
  stats: string;
}

interface OffseasonMetadata {
  awards: AwardData[];
}

export interface OffseasonHomeData {
  movements: OffseasonMovement[];
  awards: AwardData[];
  rankings: Ranking[];
  manualDataRequired?: boolean;
}

export interface OffseasonMovement {
  id: number;
  date: string;
  section: string;
  team: string; // teamCode
  player: string;
  remarks: string;
  isBigEvent: boolean;
  estimatedAmount: number;
}


const defaultOffseasonHomeData: OffseasonHomeData = {
  movements: [],
  awards: [],
  rankings: [],
  manualDataRequired: false,
};
const OffSeasonHomePrimaryRuntime = lazy(() => import('./OffSeasonHomePrimaryRuntime'));

export type OffSeasonHomeVisualQaStateOverride = {
  currentTime?: string;
  data?: OffseasonHomeData;
  isLargeScreen?: boolean;
  phase: 'loading' | 'resolved';
};

interface OffSeasonHomeProps {
  visualQaStateOverride?: OffSeasonHomeVisualQaStateOverride;
}

const fetchOffseasonHomeData = async (seasonYear: number): Promise<OffseasonHomeData> => {
  const [movementsResponse, metadataResponse, rankingsResponse] = await Promise.allSettled([
    publicGet<OffseasonMovement[]>('/kbo/offseason/movements'),
    publicGet<OffseasonMetadata>('/kbo/offseason/metadata', { params: { year: seasonYear } }),
    fetchRankingSnapshot({ seasonYear }),
  ]);

  if (movementsResponse.status === 'rejected') {
    console.error('Failed to fetch offseason movements', movementsResponse.reason);
  }
  const manualDataRequired = metadataResponse.status === 'rejected'
    && metadataResponse.reason instanceof PublicApiError
    && isManualBaseballDataRequiredCode(metadataResponse.reason.data?.code);

  if (metadataResponse.status === 'rejected' && !manualDataRequired) {
    console.error('Failed to fetch offseason metadata', metadataResponse.reason);
  }
  if (rankingsResponse.status === 'rejected') {
    console.error('Failed to fetch offseason rankings', rankingsResponse.reason);
  }

  const metadata = metadataResponse.status === 'fulfilled'
    ? metadataResponse.value
    : { awards: [] };

  return {
    movements: movementsResponse.status === 'fulfilled' ? movementsResponse.value : [],
    awards: metadata.awards,
    rankings: rankingsResponse.status === 'fulfilled' ? rankingsResponse.value.rankings : [],
    manualDataRequired,
  };
};


// Helper to highlight money string
const formatRemarks = (text: string) => {
  if (!text) return text;
  // Regex for typical money patterns: "nn억", "nnn만원", "nn만달러"
  const parts = text.split(/(\d+(?:,\d+)*\s*(?:억|만\s*원|만\s*달러|달러))/g);

  return (
    <span>
      {parts.map((part, i) => {
        if (part.match(/(\d+(?:,\d+)*)\s*(?:억|만\s*원|만\s*달러|달러)/)) {
          return <span key={i} className="font-bold text-primary dark:text-primary-light">{part}</span>;
        }
        return part;
      })}
    </span>
  );
};

export default function OffSeasonHome(props: OffSeasonHomeProps = {}) {
  const navigate = useNavigate();
  const visualQaStateOverride = import.meta.env?.PROD === true
    ? undefined
    : props.visualQaStateOverride;
  const queriedIsLargeScreen = useMediaQuery('(min-width: 1024px)');
  const queriedCurrentTime = useCurrentTime(60_000);
  const currentTime = visualQaStateOverride?.currentTime
    ? new Date(visualQaStateOverride.currentTime)
    : queriedCurrentTime;
  const seasonContext = resolveOffseasonSeasonContext(currentTime);
  const { completedSeasonYear } = seasonContext;
  const { data: queriedData, isLoading: isQueryLoading } = useQuery<OffseasonHomeData>({
    queryKey: ['offseason-home', completedSeasonYear],
    queryFn: () => fetchOffseasonHomeData(completedSeasonYear),
    enabled: visualQaStateOverride === undefined,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });
  const data = visualQaStateOverride?.phase === 'resolved'
    ? visualQaStateOverride.data ?? defaultOffseasonHomeData
    : queriedData;
  const isLoading = visualQaStateOverride?.phase === 'loading'
    || (visualQaStateOverride === undefined && isQueryLoading);
  const isLargeScreen = visualQaStateOverride?.isLargeScreen ?? queriedIsLargeScreen;
  const { movements, awards, rankings, manualDataRequired } = data ?? defaultOffseasonHomeData;

  const statusDateLabel = useMemo(
    () => currentTime.toLocaleDateString('ko-KR', {
      timeZone: 'Asia/Seoul',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }),
    [currentTime],
  );

  // The movements API returns every offseason; keep only the current stove league here.
  const { stoveLeagueStartDate } = seasonContext;
  const recentMovements = useMemo(
    () => movements.filter((m) => m.date >= stoveLeagueStartDate),
    [movements, stoveLeagueStartDate],
  );

  // Hero summary chips: same categories as the list filters, empty categories left out.
  const movementCategoryCounts = useMemo(
    () => SECTION_FILTER_OPTIONS
      .map(({ value, label }) => ({
        label,
        count: recentMovements.filter((m) => matchesSectionFilter(m.section, value)).length,
      }))
      .filter(({ count }) => count > 0),
    [recentMovements],
  );

  // Filter Big Events (Top 4)
  const bigEvents = useMemo(() => recentMovements.filter((m) => m.isBigEvent).slice(0, 4), [recentMovements]);

  // Use shared team name utility
  const getTeamName = (code: string) => {
    return getTeamKoreanName(code);
  };

  const primaryFallback = (
    <div className="min-h-screen space-y-6 bg-gray-50 px-4 py-6 transition-colors sm:px-6 md:px-6 md:py-8 dark:bg-background">
      <div className="h-11 w-48 animate-pulse rounded-lg bg-white ring-1 ring-black/5 dark:bg-card dark:ring-white/10" />
      <div className="h-80 animate-pulse rounded-2xl bg-primary/20 md:h-60" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {[0, 1].map((index) => (
          <div
            key={`offseason-home-primary-fallback-${index}`}
            className="h-36 animate-pulse rounded-2xl bg-white ring-1 ring-black/5 dark:bg-card dark:ring-white/10"
          />
        ))}
      </div>
    </div>
  );

  return (
    <div data-testid="offseason-home-runtime">
      <Suspense fallback={primaryFallback}>
        <OffSeasonHomePrimaryRuntime
          isLoading={isLoading}
          daysUntilOpening={seasonContext.daysUntilOpening}
          openingDateLabel={seasonContext.openingDate ? formatOpeningDateLabel(seasonContext.openingDate) : null}
          completedSeasonYear={completedSeasonYear}
          upcomingSeasonYear={seasonContext.upcomingSeasonYear}
          stoveLeagueLabel={seasonContext.stoveLeagueLabel}
          statusDateLabel={statusDateLabel}
          movementsCount={movements.length}
          movementCategoryCounts={movementCategoryCounts}
          bigEvents={bigEvents}
          awards={awards}
          rankings={rankings}
          manualDataRequired={manualDataRequired ?? false}
          isLargeScreen={isLargeScreen}
          getTeamName={getTeamName}
          formatRemarks={formatRemarks}
          onNavigateHome={() => navigate('/home')}
          onNavigateList={() => navigate('/offseason/list')}
        />
      </Suspense>
    </div>
  );
}
