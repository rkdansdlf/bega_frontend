import assert from 'node:assert/strict';
import test from 'node:test';

import {
  beginAuthLogout,
  claimAuthSessionExpiry,
  finishAuthLogout,
  getAuthOperationRevision,
  getAuthSessionGeneration,
  isAuthLogoutPending,
  markAuthSessionEstablished,
  subscribeAuthOperationRevision,
} from './authSessionGeneration';

test('인증 작업 revision 변경을 구독 중인 작업에 알리고 해제 이후에는 알리지 않는다', () => {
  const revisions: number[] = [];
  const startingRevision = getAuthOperationRevision();
  const unsubscribe = subscribeAuthOperationRevision((revision) => revisions.push(revision));

  beginAuthLogout();
  markAuthSessionEstablished();
  unsubscribe();
  markAuthSessionEstablished();

  assert.deepEqual(revisions, [startingRevision + 1, startingRevision + 2]);
});

test('revision subscriber errors do not interrupt logout or later subscribers', () => {
  const listenerError = new Error('listener fixture failure');
  const loggedErrors: unknown[] = [];
  const observedRevisions: number[] = [];
  const startingRevision = getAuthOperationRevision();
  const originalConsoleError = console.error;
  console.error = (...messages: Parameters<typeof console.error>) => {
    loggedErrors.push(messages[1]);
  };
  const unsubscribeFailing = subscribeAuthOperationRevision(() => {
    throw listenerError;
  });
  const unsubscribeObserver = subscribeAuthOperationRevision((revision) => {
    observedRevisions.push(revision);
  });

  try {
    const logoutIntent = beginAuthLogout();
    assert.equal(logoutIntent, startingRevision + 1);
    assert.equal(isAuthLogoutPending(), true);
    finishAuthLogout(logoutIntent);
    markAuthSessionEstablished();

    assert.deepEqual(observedRevisions, [startingRevision + 1, startingRevision + 2]);
    assert.deepEqual(loggedErrors, [listenerError, listenerError]);
  } finally {
    unsubscribeFailing();
    unsubscribeObserver();
    markAuthSessionEstablished();
    console.error = originalConsoleError;
  }
});

test('auth session expiry claim은 같은 세대에서 한 번만 성공한다', () => {
  markAuthSessionEstablished();

  assert.equal(claimAuthSessionExpiry(), true);
  assert.equal(claimAuthSessionExpiry(), false);
});

test('새 인증 세션이 수립되면 expiry claim이 다시 열린다', () => {
  markAuthSessionEstablished();
  assert.equal(claimAuthSessionExpiry(), true);

  markAuthSessionEstablished();
  assert.equal(claimAuthSessionExpiry(), true);
});

test('이전 세대에서 늦게 도착한 실패는 새 세션을 만료시키지 않는다', () => {
  markAuthSessionEstablished();
  const previousGeneration = getAuthSessionGeneration();

  markAuthSessionEstablished();

  assert.equal(claimAuthSessionExpiry(previousGeneration), false);
  assert.equal(claimAuthSessionExpiry(), true);
});
