import { Button } from '../ui/button';
import { Card } from '../ui/card';
import EmptyState from '../common/EmptyState';
import { isManualBaseballDataRequiredCode } from '../../utils/errorUtils';
import { PredictionTrendingUpIcon } from './PredictionShellIcons';
import { PREDICTION_SOFT_CHIP_CLASS, PREDICTION_SURFACE_CARD_CLASS } from './predictionUiTokens';

interface PredictionMatchesErrorViewProps {
  matchesLoadErrorMessage: string | null;
  matchesLoadErrorCode: string | null;
  predictionRecoveryPath: string;
  onReloadMatches: () => void;
  isRetrying?: boolean;
}

export default function PredictionMatchesErrorView({
  matchesLoadErrorMessage,
  matchesLoadErrorCode,
  predictionRecoveryPath,
  onReloadMatches,
  isRetrying = false,
}: PredictionMatchesErrorViewProps) {
  const isManualDataRequired = isManualBaseballDataRequiredCode(matchesLoadErrorCode);
  const title = isManualDataRequired
    ? '야구 데이터 준비가 필요합니다'
    : '예측 경기 데이터를 불러오지 못했습니다.';
  const helperText = isManualDataRequired
    ? '운영자가 데이터를 제공하면 다시 확인할 수 있습니다.'
    : '잠시 후 다시 시도하거나 새로고침해 주세요.';
  const description = isManualDataRequired
    ? helperText
    : matchesLoadErrorMessage || '서비스 연결이 불안정합니다. 잠시 후 다시 시도해주세요.';

  return (
    <Card
      data-testid="prediction-empty-state"
      className={`rounded-2xl p-5 text-center sm:p-8 ${PREDICTION_SURFACE_CARD_CLASS}`}
    >
      <EmptyState
        testId="prediction-empty-state-content"
        title={title}
        description={description}
        tone={isManualDataRequired ? 'warning' : 'danger'}
        className="min-h-0 border-0 bg-transparent p-0 text-foreground shadow-none dark:bg-transparent dark:text-foreground [&_h3]:break-keep [&_h3]:[overflow-wrap:anywhere] [&_p]:break-keep [&_p]:[overflow-wrap:anywhere]"
        icon={(
          <div className={`flex h-12 w-12 items-center justify-center rounded-full ${
            isManualDataRequired
              ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
              : PREDICTION_SOFT_CHIP_CLASS
          }`}
          >
            <PredictionTrendingUpIcon className="h-6 w-6" />
          </div>
        )}
        action={(
          <>
            <Button
              data-testid="prediction-empty-retry"
              size="touch"
              variant="brand"
              disabled={isRetrying}
              aria-busy={isRetrying}
              onClick={onReloadMatches}
            >
              {isRetrying ? '확인 중' : '다시 불러오기'}
            </Button>
            <Button
              data-testid="prediction-empty-recovery"
              size="touch"
              variant="outline"
              className="border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-border dark:bg-card dark:text-white"
              onClick={() => {
                window.location.href = predictionRecoveryPath;
              }}
            >
              예측 목록으로 이동
            </Button>
          </>
        )}
      />
    </Card>
  );
}
