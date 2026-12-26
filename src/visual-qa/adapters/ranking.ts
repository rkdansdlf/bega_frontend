import { createElement } from 'react';
import { FRANCHISE_TEAM_IDS } from '../../constants/teams';
import { TEAM_DATA_BASE } from '../../constants/teamIdentity';
import {
  type ComponentStateAdapter,
  requireStateValue,
  resolveDeclaredVariant,
  requireStateValueFromMap,
} from './shared';

const RANKING_SHARE_PAGE_COMPONENT_ID = 'src/pages/RankingPredictionSharePage.tsx#RankingPredictionSharePage';
const RANKING_ACCURACY_CARD_COMPONENT_ID = 'src/components/ranking/RankingPredictionAccuracyCard.tsx#RankingPredictionAccuracyCard';

export const rankingStateAdapters: Record<string, ComponentStateAdapter> = {
  'ranking.accuracy-card': (context) => {
    if (context.componentId !== RANKING_ACCURACY_CARD_COMPONENT_ID) {
      throw new Error('ranking.accuracy-card only supports RankingPredictionAccuracyCard');
    }
    if (Object.keys(context.states).some((key) => !['data', 'interactions'].includes(key))) {
      throw new Error('ranking.accuracy-card only supports data and interactions states');
    }
    if (Object.keys(context.variants).some((key) => !['accuracy', 'theme'].includes(key))) {
      throw new Error('ranking.accuracy-card only supports accuracy and theme variants');
    }
    requireStateValue(context, 'data', 'populated');
    requireStateValueFromMap(context, 'interactions', {
      default: true,
      'focus-visible': true,
    });
    const accuracy = resolveDeclaredVariant(context, 'accuracy', {
      exact: 'exact',
      'missing-rank': 'missing-rank',
      mismatch: 'mismatch',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const teams = ['LG', 'DB', 'SS', 'KIA', 'KT'] as const;
    const mismatchRanks = [3, 1, 5, 2, 7];
    const teamDetails = teams.map((teamId, index) => ({
      teamId,
      teamName: TEAM_DATA_BASE[teamId]?.fullName ?? teamId,
      currentRank: accuracy === 'exact'
        ? index + 1
        : accuracy === 'missing-rank'
          ? null
          : mismatchRanks[index] ?? null,
      lastSeasonRank: index + 1,
    }));
    return {
      props: {
        result: {
          createdAt: '2026-08-23T00:00:00Z',
          exactMatchCount: accuracy === 'exact' ? teamDetails.length : 0,
          id: 1,
          seasonYear: 2026,
          settledAt: accuracy === 'missing-rank' ? null : '2026-08-23T00:00:00Z',
          shareId: 'visual-qa-ranking',
          teamDetails,
          teamIdsInOrder: [...teams],
        },
      },
      captureSelector: '[data-testid="ranking-accuracy-summary-card"]',
      surfaceClassName: 'block min-h-0 w-full max-w-2xl overflow-visible bg-transparent p-0 shadow-none',
      theme,
    };
  },
  'ranking.share-page': (context) => {
    if (context.componentId !== RANKING_SHARE_PAGE_COMPONENT_ID
      || Object.keys(context.states).length > 0
      || Object.keys(context.variants).some((key) => !['phase', 'theme'].includes(key))) {
      throw new Error('ranking.share-page only supports its declared phase and theme variants');
    }
    const phase = resolveDeclaredVariant(context, 'phase', {
      fallback: 'fallback',
      resolved: 'resolved',
    });
    const theme = resolveDeclaredVariant<'dark' | 'light'>(context, 'theme', {
      dark: 'dark',
      light: 'light',
    });
    const surfaceClassName = 'block min-h-0 w-full max-w-none overflow-visible bg-transparent p-0 shadow-none';

    if (phase === 'fallback') {
      return {
        props: {
          runtimeLoader: () => new Promise<never>(() => {}),
        },
        captureSelector: '[data-testid="ranking-share-route-loading"]',
        initialPathname: '/predictions/ranking/share/visual-qa-share/2026',
        surfaceClassName,
        theme,
      };
    }

    return {
      props: {
        runtimeOverride: createElement(
          'div',
          {
            className: 'min-w-0 max-w-full break-words rounded-2xl border border-border bg-card p-5 text-center text-foreground [overflow-wrap:anywhere]',
            'data-testid': 'ranking-share-page-runtime-probe',
          },
          'RankingPredictionShareRuntime 위임 경계가 준비되었습니다.',
        ),
      },
      captureSelector: '[data-testid="ranking-share-page-runtime-probe"]',
      initialPathname: '/predictions/ranking/share/visual-qa-share/2026',
      surfaceClassName,
      theme,
    };
  },
  'ranking.item': (context) => {
    requireStateValueFromMap(context, 'interactions', {
      default: true,
      'focus-visible': true,
      hover: true,
      pressed: true,
    });
    const team = requireStateValueFromMap(context, 'data', {
      empty: null,
      'long-korean': {
        color: TEAM_DATA_BASE.SS.color ?? '#074CA1',
        id: 'SS',
        name: '모바일 화면에서도 팀명과 순위 조작 버튼이 겹치지 않아야 하는 매우 긴 한국어 구단 이름',
        shortName: TEAM_DATA_BASE.SS.name,
      },
      single: {
        color: TEAM_DATA_BASE.SS.color ?? '#074CA1',
        id: 'SS',
        name: TEAM_DATA_BASE.SS.fullName,
        shortName: TEAM_DATA_BASE.SS.name,
      },
      'unbroken-token': {
        color: TEAM_DATA_BASE.SS.color ?? '#074CA1',
        id: 'SS',
        name: `RANKING-ITEM-${'X'.repeat(180)}`,
        shortName: TEAM_DATA_BASE.SS.name,
      },
    });
    const alreadySaved = resolveDeclaredVariant(context, 'mode', {
      editable: false,
      'read-only': true,
    });
    const movement = resolveDeclaredVariant(context, 'movement', {
      dragging: 'dragging',
      idle: 'idle',
      'recently-moved': 'recently-moved',
    });
    const teamId = team?.id ?? null;
    return {
      props: {
        alreadySaved,
        draggedTeamId: movement === 'dragging' ? teamId : null,
        index: resolveDeclaredVariant(context, 'rank', {
          divider: 5,
          first: 0,
          last: 9,
          'playoff-last': 4,
        }),
        lastMovedTeamId: movement === 'recently-moved' ? teamId : null,
        onDragTeamChange: () => {},
        onMoveTeamByStep: () => {},
        onMoveTeamToIndex: () => {},
        onRemove: () => {},
        team,
      },
      captureSelector: '[data-vqa-harness-surface]',
      surfaceClassName: 'block min-h-0 w-full max-w-[480px] overflow-visible bg-transparent p-0 shadow-none',
    };
  },
  'ranking.result-panel': (context) => {
    const dataState = context.states.data;
    const baseDetails = dataState === 'maximum-supported'
      ? FRANCHISE_TEAM_IDS.map((teamId) => ({
        teamId,
        teamName: TEAM_DATA_BASE[teamId]?.fullName ?? teamId,
      }))
      : dataState === 'single'
        ? [{ teamId: 'LG', teamName: TEAM_DATA_BASE.LG.fullName }]
        : dataState === 'long-korean'
          ? [{
            teamId: 'SS',
            teamName: '모바일 화면에서도 안전하게 말줄임되는 매우 긴 한국어 구단 표시 이름',
          }]
          : dataState === 'unbroken-token'
            ? [{ teamId: 'KIA', teamName: `RANKING-TEAM-${'X'.repeat(180)}` }]
            : dataState === 'empty' || dataState === 'null-optional'
              ? []
              : (() => {
                throw new Error(`지원하지 않는 Visual QA state: data=${dataState ?? '<missing>'}`);
              })();
    const accuracy = resolveDeclaredVariant(context, 'accuracy', {
      exact: 'exact',
      'missing-rank': 'missing-rank',
      mismatch: 'mismatch',
    });
    const teamDetails = baseDetails.map((detail, index) => ({
      ...detail,
      currentRank: accuracy === 'exact'
        ? index + 1
        : accuracy === 'missing-rank'
          ? null
          : ((index + 1) % Math.max(baseDetails.length, 2)) + 1,
      lastSeasonRank: index + 1,
    }));
    return {
      props: {
        result: {
          createdAt: '2026-08-23T00:00:00Z',
          exactMatchCount: accuracy === 'exact' ? teamDetails.length : 0,
          id: 1,
          seasonYear: resolveDeclaredVariant(context, 'season', {
            'boundary-maximum': 9999,
            current: 2026,
          }),
          settledAt: '2026-08-23T00:00:00Z',
          shareId: 'visual-qa-ranking',
          teamDetails: dataState === 'null-optional' ? undefined : teamDetails,
          teamIdsInOrder: teamDetails.map(({ teamId }) => teamId),
        },
      },
      captureSelector: '[data-testid="ranking-result-panel"]',
      surfaceClassName: 'block min-h-0 w-full max-w-[640px] overflow-visible bg-transparent p-0 shadow-none',
    };
  },
};
