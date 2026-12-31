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

test('getDerivedStateFromError preserves resetCount across repeated error and retry cycles', () => {
  const firstDerived = ErrorBoundary.getDerivedStateFromError(new Error('first crash'));
  assert.equal(firstDerived.hasError, true);
  assert.equal('resetCount' in firstDerived, false);

  const boundary = new ErrorBoundary({});
  boundary.state = {
    hasError: true,
    error: new Error('first crash'),
    errorId: 'event-1',
    resetCount: 0,
  };
  boundary.setState = ((update: unknown) => {
    const patch = typeof update === 'function' ? update(boundary.state, boundary.props) : update;
    boundary.state = { ...boundary.state, ...(patch as Record<string, unknown>) };
  }) as typeof boundary.setState;

  // First retry advances resetCount to 1
  (boundary as unknown as { resetErrorBoundary: () => void }).resetErrorBoundary();
  assert.equal(boundary.state.hasError, false);
  assert.equal(boundary.state.resetCount, 1);

  // Subsequent error merges Partial<State> without resetting resetCount back to 0
  const secondDerived = ErrorBoundary.getDerivedStateFromError(new Error('second crash'));
  boundary.state = { ...boundary.state, ...secondDerived };
  assert.equal(boundary.state.hasError, true);
  assert.equal(boundary.state.resetCount, 1);

  // Second retry advances resetCount to 2
  (boundary as unknown as { resetErrorBoundary: () => void }).resetErrorBoundary();
  assert.equal(boundary.state.hasError, false);
  assert.equal(boundary.state.resetCount, 2);
});

test('componentDidUpdate resets error state when resetKey changes', () => {
  const boundary = new ErrorBoundary({ resetKey: '/home' });
  boundary.state = {
    hasError: true,
    error: new Error('route crash'),
    errorId: 'event-route',
    resetCount: 0,
  };
  boundary.setState = ((update: unknown) => {
    const patch = typeof update === 'function' ? update(boundary.state, boundary.props) : update;
    boundary.state = { ...boundary.state, ...(patch as Record<string, unknown>) };
  }) as typeof boundary.setState;

  // Same resetKey keeps error state
  boundary.componentDidUpdate({ resetKey: '/home' });
  assert.equal(boundary.state.hasError, true);
  assert.equal(boundary.state.resetCount, 0);

  // Navigating to a new route clears error state and increments resetCount
  Object.assign(boundary, { props: { resetKey: '/prediction' } });
  boundary.componentDidUpdate({ resetKey: '/home' });
  assert.equal(boundary.state.hasError, false);
  assert.equal(boundary.state.error, undefined);
  assert.equal(boundary.state.errorId, undefined);
  assert.equal(boundary.state.resetCount, 1);
});
