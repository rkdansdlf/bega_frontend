import assert from 'node:assert/strict';
import test from 'node:test';

import ErrorBoundary from './ErrorBoundary';

test('late error reporter load does not write a stale event ID after retry', async () => {
  await import('../../utils/clientErrorReporter');

  const boundary = new ErrorBoundary({});
  const error = new Error('synthetic first render error');
  const stateUpdates: unknown[] = [];
  const originalConsoleError = console.error;
  boundary.setState = ((update) => stateUpdates.push(update)) as typeof boundary.setState;
  boundary.state = { hasError: true, error, errorId: 'event-A', resetCount: 0 };

  try {
    console.error = () => {};
    boundary.componentDidCatch(error, { componentStack: 'synthetic stack' });
  } finally {
    console.error = originalConsoleError;
  }
  boundary.state = { hasError: false, resetCount: 1 };

  await new Promise((resolve) => setImmediate(resolve));

  assert.deepEqual(stateUpdates, []);
  assert.equal(boundary.state.errorId, undefined);
});
