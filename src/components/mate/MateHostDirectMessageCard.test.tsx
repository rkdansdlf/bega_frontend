import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { PrivateApiError } from '../../api/privateClient';
import MateHostDirectMessageCard, { isDmFollowRequiredError } from './MateHostDirectMessageCard';

const render = (props: { hostHandle: string; hostName?: string; section?: string }) =>
  renderToStaticMarkup(
    createElement(MemoryRouter, null, createElement(MateHostDirectMessageCard, props)),
  );

test('MateHostDirectMessageCard renders host inquiry prompt and DM button', () => {
  const html = render({ hostHandle: 'host_kim', hostName: '김호스트', section: '1루 네이비' });

  assert.match(html, /data-testid="mate-host-dm-card"/);
  assert.match(html, /김호스트 호스트를 팔로우하면 1루 네이비 좌석·집합 시간/);
  assert.match(html, /data-testid="mate-host-dm-cta"/);
  assert.match(html, /호스트에게 1:1 문의/);
});

test('MateHostDirectMessageCard falls back to the handle without name or section', () => {
  const html = render({ hostHandle: 'host_lee' });

  assert.match(html, /host_lee 호스트를 팔로우하면 좌석·집합 시간/);
});

test('MateHostDirectMessageCard renders nothing for a blank handle', () => {
  assert.equal(render({ hostHandle: '   ' }), '');
});

test('isDmFollowRequiredError matches only the follow requirement code', () => {
  assert.equal(
    isDmFollowRequiredError(new PrivateApiError(403, 'follow', { code: 'DM_FOLLOW_REQUIRED' })),
    true,
  );
  assert.equal(
    isDmFollowRequiredError(new PrivateApiError(403, 'blocked', { code: 'DM_BLOCKED' })),
    false,
  );
  assert.equal(isDmFollowRequiredError(new Error('network')), false);
});
