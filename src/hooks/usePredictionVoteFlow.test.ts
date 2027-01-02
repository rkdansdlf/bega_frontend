import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const readHookSource = (filename: string) => readFileSync(
  new URL(filename, import.meta.url),
  'utf-8'
);

test('usePredictionVoteFlow는 runSession, submit, cancel 훅을 조합하고 기존 반환 필드를 유지한다', () => {
  const source = readHookSource('./usePredictionVoteFlow.ts');

  assert.match(source, /import \{ usePredictionRunSession \} from '\.\/usePredictionRunSession';/);
  assert.match(source, /import \{ usePredictionVoteSubmit \} from '\.\/usePredictionVoteSubmit';/);
  assert.match(source, /import \{ usePredictionVoteCancel \} from '\.\/usePredictionVoteCancel';/);
  assert.match(source, /handleVote,/);
  assert.match(source, /isRunInProgress: runSession\.isRunInProgress,/);
  assert.match(source, /isRunBannerDismissed: runSession\.isRunBannerDismissed,/);
  assert.match(source, /runProgressMessage: runSession\.runProgressMessage,/);
  assert.match(source, /runStartAt: runSession\.runStartAt,/);
  assert.match(source, /dismissRunProgressBanner: runSession\.dismissRunProgressBanner,/);
  assert.match(source, /resumeRunProgressBanner: runSession\.resumeRunProgressBanner,/);
});

test('usePredictionRunSession은 세션 신선도 가드와 viewer scope 전환 초기화를 유지한다', () => {
  const source = readHookSource('./usePredictionRunSession.ts');

  assert.match(source, /if \(isPredictionRunSessionTooFreshToRestore\(parsedSession\.startedAt\)\) \{/);
  assert.match(source, /if \(sameViewerScope\(activeViewerScopeRef\.current, activeViewerScope\)\) return;/);
  assert.match(source, /document\.addEventListener\('visibilitychange', handleVisibilityChange\);/);
  assert.match(source, /window\.addEventListener\('pageshow', handlePageShow\);/);
});

test('usePredictionVoteSubmit은 경고/치명 타임아웃 타이머를 finally에서 정리하고 포인트·콤보를 처리한다', () => {
  const source = readHookSource('./usePredictionVoteSubmit.ts');

  assert.match(source, /PREDICTION_RUN_WARNING_TIMEOUT_MS/);
  assert.match(source, /PREDICTION_RUN_FATAL_TIMEOUT_MS/);
  assert.match(source, /clearTimeout\(warningTimeoutId\);/);
  assert.match(source, /clearTimeout\(fatalTimeoutId\);/);
  assert.match(source, /invalidatePredictionUserVoteCache\(\);/);
  assert.match(source, /deductCheerPoints\(1\);/);
  assert.match(source, /triggerCombo\(resolvedCurrentStreak\);/);
});

test('usePredictionVoteCancel은 취소 후 캐시 무효화와 실행 상태 정리를 유지한다', () => {
  const source = readHookSource('./usePredictionVoteCancel.ts');

  assert.match(source, /await cancelVote\(gameId\);/);
  assert.match(source, /invalidatePredictionUserVoteCache\(\);/);
  assert.match(source, /resetNetworkRetryAttempt\('cancelVote'\);/);
  assert.match(source, /resetRunProgressState\(runScope\);/);
});
