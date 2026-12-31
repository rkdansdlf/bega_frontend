import React, { Component, ErrorInfo, lazy, ReactNode, Suspense } from 'react';

const renderMinimalErrorFallback = (onRetry: () => void) => (
  <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 p-4">
    <div className="max-w-md w-full bg-white dark:bg-gray-800 rounded-2xl shadow-sm p-8 text-center border border-gray-100 dark:border-gray-700">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">문제가 발생했습니다</h1>
      <p className="text-gray-600 dark:text-white mb-6">
        일시적인 오류가 발생했습니다. 페이지를 새로고침하거나 잠시 후 다시 시도해주세요.
      </p>
      <div className="flex justify-center gap-2">
        <button
          type="button"
          onClick={onRetry}
          className="min-h-11 rounded-xl bg-primary px-4 py-2 text-body font-semibold text-primary-foreground"
        >
          다시 시도
        </button>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="min-h-11 rounded-xl border border-gray-300 bg-white px-4 py-2 text-body font-semibold text-gray-700"
        >
          페이지 새로고침
        </button>
      </div>
    </div>
  </div>
);

const ErrorBoundaryFallback = lazy(() =>
  import('./ErrorBoundaryFallback').catch(() => ({
    default: ({ onRetry }: { onRetry: () => void }) => renderMinimalErrorFallback(onRetry),
  })),
);

interface Props {
  children?: ReactNode;
  fallback?: ReactNode;
  resetKey?: string | number;
}

interface State {
  hasError: boolean;
  error?: Error;
  errorId?: string;
  resetCount: number;
}

const createClientErrorEventId = (): string => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }

  return `client-error-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
};

class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    resetCount: 0,
  };

  public static getDerivedStateFromError(error: Error): Partial<State> {
    // 다음 렌더링에서 폴백 UI가 보이도록 상태를 업데이트합니다.
    return {
      hasError: true,
      error,
      errorId: createClientErrorEventId(),
    };
  }

  public componentDidUpdate(prevProps: Props) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.resetErrorBoundary();
    }
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    const eventId = this.state.errorId ?? createClientErrorEventId();
    console.error('Uncaught error:', error, errorInfo);
    void import('../../utils/clientErrorReporter')
      .then(({ reportRuntimeError }) => {
        reportRuntimeError({
          eventId,
          error,
          source: 'runtime',
          componentStack: errorInfo.componentStack ?? undefined,
        });
      })
      .catch(() => {
        // Swallow dynamic import failures so error reporting never causes an unhandled rejection.
      });
  }

  private resetErrorBoundary = () => {
    this.setState((prevState) => ({
      hasError: false,
      error: undefined,
      errorId: undefined,
      resetCount: prevState.resetCount + 1,
    }));
  }

  public render() {
    if (this.state.hasError) {
      return (
        this.props.fallback ?? (
          <Suspense fallback={renderMinimalErrorFallback(this.resetErrorBoundary)}>
            <ErrorBoundaryFallback
              errorId={this.state.errorId}
              debugMessage={this.state.error?.message}
              onRetry={this.resetErrorBoundary}
            />
          </Suspense>
        )
      );
    }

    return <React.Fragment key={this.state.resetCount}>{this.props.children}</React.Fragment>;
  }
}

export default ErrorBoundary;
