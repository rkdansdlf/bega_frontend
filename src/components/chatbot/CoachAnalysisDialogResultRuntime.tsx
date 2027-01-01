import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Button } from '../ui/button';
import ErrorBoundary from '../common/ErrorBoundary';
import { CoachAnalysisResultLoaderIcon } from '../icons/CoachAnalysisResultIcons';

import {
    type CoachAnalyzeResponse,
    type CoachDataQuality,
} from '../../api/coach';
import {
    getCoachBriefingDataQualityNotice,
} from '../../utils/predictionCoachPresentation';
import { MANUAL_BASEBALL_DATA_REQUIRED_MESSAGE } from '../../utils/errorUtils';
import {
    getAnalysisData,
    getCoachDataQualityLabel,
} from './coachAnalysisResultParser';

export { getAnalysisData } from './coachAnalysisResultParser';

const CoachAnalysisResultView = lazy(() => import('../prediction/CoachAnalysisResultView'));

interface CoachAnalysisDialogResultRuntimeProps {
    loading: boolean;
    analysisStep: string;
    result: CoachAnalyzeResponse | null;
    isPastGame: boolean;
    isFutureGame: boolean;
    gameStatusBucket?: string | null;
    errorAction: 'login' | null;
    onLoginAction: () => void;
    onRetry?: () => void;
    loadingFallbackMessage: string;
    homeTeamId?: string;
    awayTeamId?: string;
    homeScore?: number | string | null;
    awayScore?: number | string | null;
    initialHomeRank?: number | null;
    initialAwayRank?: number | null;
    initialWinProbabilityHome?: number | null;
    initialDataQuality?: CoachDataQuality;
    initialSupportedFactCount?: number;
    initialUsedEvidence?: string[];
    initialGroundingWarnings?: string[];
    initialGroundingReasons?: string[];
    initialFreshnessLabel?: string | null;
}

function CoachAnalysisResultViewLoadFailureFallback({
    onRetry,
    onReload,
}: {
    onRetry: () => void;
    onReload: () => void;
}) {
    return (
        <div className="rounded-xl border border-amber-200/80 bg-amber-50/70 p-4 text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-100">
            <p className="mb-3 text-body font-bold">
                코치 분석을 불러오지 못했습니다.
            </p>
            <p className="mb-4 text-15 leading-relaxed text-amber-800/90 dark:text-amber-200/90">
                네트워크 연결을 확인한 뒤 다시 시도해주세요.
            </p>
            <div className="flex flex-wrap items-center gap-2">
                <Button
                    type="button"
                    onClick={onRetry}
                    variant="outline"
                    className="border-amber-300/80 text-amber-800 hover:bg-amber-100 dark:border-amber-700/60 dark:text-amber-100 dark:hover:bg-amber-900/40"
                >
                    다시 시도
                </Button>
                <Button
                    type="button"
                    onClick={onReload}
                    variant="outline"
                    className="border-amber-300/80 text-amber-800 hover:bg-amber-100 dark:border-amber-700/60 dark:text-amber-100 dark:hover:bg-amber-900/40"
                >
                    페이지 새로고침
                </Button>
            </div>
        </div>
    );
}

export default function CoachAnalysisDialogResultRuntime({
    loading,
    analysisStep,
    result,
    isPastGame,
    isFutureGame,
    gameStatusBucket,
    errorAction,
    onLoginAction,
    onRetry,
    loadingFallbackMessage,
    homeTeamId,
    awayTeamId,
    homeScore,
    awayScore,
    initialHomeRank = null,
    initialAwayRank = null,
    initialWinProbabilityHome = null,
    initialDataQuality,
    initialSupportedFactCount,
    initialUsedEvidence,
    initialGroundingWarnings,
    initialGroundingReasons,
    initialFreshnessLabel,
}: CoachAnalysisDialogResultRuntimeProps) {
    const [resultViewRetryKey, setResultViewRetryKey] = useState(0);
    const resultBoundaryToken = useMemo(
        () => [
            result?.cache_key_version ?? '',
            result?.question_signature ?? '',
            result?.focus_signature ?? '',
            result?.game_status_bucket ?? '',
            result?.request_mode ?? '',
            result?.win_probability_home ?? '',
            homeTeamId ?? '',
            awayTeamId ?? '',
            homeScore ?? '',
            awayScore ?? '',
            initialHomeRank ?? '',
            initialAwayRank ?? '',
        ].join('|'),
        [
            initialAwayRank,
            initialHomeRank,
            awayScore,
            awayTeamId,
            homeScore,
            homeTeamId,
            result?.cache_key_version,
            result?.focus_signature,
            result?.game_status_bucket,
            result?.question_signature,
            result?.request_mode,
            result?.win_probability_home,
        ],
    );
    const analysisData = useMemo(
        () => getAnalysisData({ result, isPastGame, isFutureGame, gameStatusBucket }),
        [gameStatusBucket, isFutureGame, isPastGame, result],
    );
    useEffect(() => {
        setResultViewRetryKey(0);
    }, [resultBoundaryToken]);
    const analysisDataQuality = result?.data_quality ?? initialDataQuality;
    const analysisDataQualityNotice = useMemo(
        () => (
            result?.error
                ? null
                : result?.manual_data_request
                ? {
                    message: MANUAL_BASEBALL_DATA_REQUIRED_MESSAGE,
                    reasons: [],
                    details: [],
                }
                : getCoachBriefingDataQualityNotice(
                    analysisDataQuality,
                    result?.grounding_reasons ?? initialGroundingReasons,
                    result?.grounding_warnings ?? initialGroundingWarnings,
                )
        ),
        [
            analysisDataQuality,
            result?.error,
            result?.grounding_reasons,
            result?.grounding_warnings,
            result?.manual_data_request,
            initialDataQuality,
            initialGroundingReasons,
            initialGroundingWarnings,
        ],
    );
    const analysisDataQualityLabel = useMemo(
        () => getCoachDataQualityLabel(analysisDataQuality),
        [analysisDataQuality],
    );
    const freshnessLabel = result ? '방금 갱신' : initialFreshnessLabel;
    const isPartialDataQualityNotice = analysisDataQuality === 'partial' && !result?.manual_data_request;
    const analysisDataQualityNoteClassName = isPartialDataQualityNotice
        ? 'm-6 rounded-14 border border-slate-200 bg-slate-50 px-4 py-3 text-slate-700 dark:border-white/10 dark:bg-white/[0.04] dark:text-white'
        : 'm-6 rounded-14 border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-100';
    const analysisDataQualityBadgeClassName = isPartialDataQualityNotice
        ? 'inline-flex items-center rounded-full border border-slate-200 bg-white px-2.5 py-1 text-12 font-extrabold text-slate-700 dark:border-white/10 dark:bg-white/[0.05] dark:text-white'
        : 'inline-flex items-center rounded-full border border-amber-300 bg-white px-2.5 py-1 text-12 font-extrabold text-amber-800 dark:border-amber-700 dark:bg-amber-900 dark:text-amber-100';

    return (
        <>
            {loading && !analysisData && (
                <div data-testid="coach-analysis-result-loading" className="p-6">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 dark:border-white/10 dark:bg-white/[0.03]">
                        <div className="flex items-center gap-3 text-emerald-800 dark:text-emerald-200">
                            <CoachAnalysisResultLoaderIcon className="h-5 w-5 animate-spin shrink-0" aria-hidden="true" />
                            <span className="text-15 font-extrabold">{analysisStep || loadingFallbackMessage}</span>
                        </div>
                        <p className="mt-2 break-keep text-13 font-bold leading-relaxed text-slate-500 dark:text-white">
                            분석 결과를 정리하고 있습니다.
                        </p>
                    {!result && (
                        <div className="mt-5 space-y-3">
                            {[1, 2, 3, 4].map((i) => (
                                <div
                                    key={i}
                                    className="h-4 rounded-lg bg-slate-200 dark:bg-slate-700 animate-pulse"
                                    style={{ width: `${95 - i * 12}%` }}
                                />
                            ))}
                        </div>
                    )}
                    </div>
                </div>
            )}

            {analysisDataQualityNotice && !analysisData && (
                <div
                    data-testid="coach-analysis-data-quality-note"
                    className={analysisDataQualityNoteClassName}
                >
                    <div className="flex flex-wrap items-center gap-2">
                        <span
                            data-testid="coach-analysis-data-quality-badge"
                            className={analysisDataQualityBadgeClassName}
                        >
                            {analysisDataQualityLabel}
                        </span>
                        <p className="text-caption font-bold">
                            {analysisDataQualityNotice.message}
                        </p>
                    </div>
                </div>
            )}

            {analysisData && (
                <div data-testid="coach-analysis-result-view" className="contents">
                    <ErrorBoundary
                        key={`coach-analysis-result-boundary-${resultBoundaryToken}-${resultViewRetryKey}`}
                        fallback={(
                            <CoachAnalysisResultViewLoadFailureFallback
                                onRetry={() => {
                                    setResultViewRetryKey((prev) => prev + 1);
                                }}
                                onReload={() => {
                                    if (typeof window !== 'undefined') {
                                        window.location.reload();
                                    }
                                }}
                            />
                        )}
                    >
                        <Suspense fallback={null}>
                            <CoachAnalysisResultView
                                key={`${resultBoundaryToken}-${resultViewRetryKey}`}
                                analysisData={analysisData}
                                homeTeamId={homeTeamId}
                                awayTeamId={awayTeamId}
                                homeScore={homeScore}
                                awayScore={awayScore}
                                homeRank={initialHomeRank}
                                awayRank={initialAwayRank}
                                winProbabilityHome={result?.win_probability_home ?? initialWinProbabilityHome ?? null}
                                dataQualityLabel={analysisDataQualityLabel}
                                dataQualityMessage={analysisDataQualityNotice?.message}
                                supportedFactCount={result?.supported_fact_count ?? initialSupportedFactCount}
                                usedEvidence={result?.used_evidence ?? initialUsedEvidence}
                                groundingWarnings={result?.grounding_warnings ?? initialGroundingWarnings}
                                groundingReasons={result?.grounding_reasons ?? initialGroundingReasons}
                                dataQuality={result?.data_quality ?? initialDataQuality}
                                generationMode={result?.generation_mode}
                                freshnessLabel={freshnessLabel}
                            />
                        </Suspense>
                    </ErrorBoundary>
                </div>
            )}

            {result?.error && !analysisData && (
                <div data-testid="coach-analysis-result-error" className="m-6 rounded-14 border border-red-200 bg-red-50 p-4 dark:border-red-900/50 dark:bg-red-950/30">
                    <p className="text-caption font-bold text-red-700 dark:text-red-300">
                        {result.error}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                    {onRetry && (
                        <Button
                            type="button"
                            variant="outline"
                            data-testid="coach-analysis-retry-cta"
                            className="border-red-300/70 text-red-700 hover:bg-red-100 dark:border-red-800/50 dark:text-red-200 dark:hover:bg-red-950/40"
                            onClick={onRetry}
                        >
                            다시 시도
                        </Button>
                    )}
                    {errorAction === 'login' && (
                        <Button
                            type="button"
                            variant="outline"
                            data-testid="coach-analysis-login-cta"
                            className="border-red-300/70 text-red-700 hover:bg-red-100 dark:border-red-800/50 dark:text-red-200 dark:hover:bg-red-950/40"
                            onClick={onLoginAction}
                        >
                            로그인하기
                        </Button>
                    )}
                    </div>
                </div>
            )}
        </>
    );
}
