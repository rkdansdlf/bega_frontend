import assert from 'node:assert/strict';
import test from 'node:test';

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import SwipeToRevealRow from './SwipeToRevealRow';

test('닫힌 행은 가려진 삭제 버튼만 inert 로 막고 본문은 막지 않는다', () => {
  const html = renderToStaticMarkup(
    createElement(SwipeToRevealRow, { onDelete: () => {}, deleteLabel: '북마크 해제', children: createElement('a', { href: '#post' }, '본문') }),
  );

  assert.equal(html.match(/inert=""/g)?.length, 1);
  assert.match(html, /<div inert=""[^>]*><button[^>]*aria-label="북마크 해제"/);
});
