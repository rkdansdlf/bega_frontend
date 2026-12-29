import assert from 'node:assert/strict';
import test from 'node:test';

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import HomeRecoveryBanner from './HomeRecoveryBanner';

const render = (isRetrying?: boolean) => renderToStaticMarkup(
  createElement(HomeRecoveryBanner, {
    loadFailureReason: 'request-failed',
    manualDataRequest: null,
    isRetrying,
    onRetry: () => undefined,
  }),
);

const retryButtonOf = (markup: string) => markup.match(/<button[^>]*>[\s\S]*?<\/button>/)?.[0] ?? '';

test('HomeRecoveryBanner keeps the retry button enabled when not retrying', () => {
  const button = retryButtonOf(render());

  assert.doesNotMatch(button, /\sdisabled=""/);
  assert.match(button, /aria-busy="false"/);
  assert.match(button, /전체 다시 시도/);
  assert.doesNotMatch(button, /다시 시도 중\.\.\./);
});

test('HomeRecoveryBanner disables the retry button and announces progress while retrying', () => {
  const button = retryButtonOf(render(true));

  assert.match(button, /\sdisabled=""/);
  assert.match(button, /aria-busy="true"/);
  assert.match(button, /disabled:cursor-not-allowed/);
  assert.match(button, /다시 시도 중\.\.\./);
  assert.doesNotMatch(button, /전체 다시 시도/);
});
