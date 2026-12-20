import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';

import MobilePageActions from './MobilePageActions';
import { reservesMobileActionSpace } from './mobilePageActionRoutes';

test('page tools sit between the home link and the shared menu opener at phone and tablet widths', () => {
  const markup = renderToStaticMarkup(
    <StaticRouter location="/cheer">
      <MobilePageActions label="응원석 하단 메뉴">
        <button type="button">글쓰기</button>
        <a href="/cheer/bookmarks">저장한 글</a>
      </MobilePageActions>
    </StaticRouter>,
  );

  assert.match(markup, /data-mobile-page-actions/);
  assert.match(markup, /lg:hidden/);
  assert.match(markup, /aria-label="응원석 하단 메뉴"/);
  assert.match(markup, /href="\/home"[\s\S]*홈[\s\S]*글쓰기[\s\S]*저장한 글[\s\S]*전체 메뉴/);
});

test('page menus and form controls own the bottom edge on their routes', () => {
  for (const path of ['/cheer', '/cheer/bookmarks', '/cheer/write', '/cheer/write/', '/cheer/edit/52', '/stadium', '/stadium/1', '/prediction', '/prediction/matches/52', '/mate', '/mate/52', '/mate/create', '/mate/52/apply', '/mate/52/manage', '/mate/52/checkin', '/mate/52/chat']) {
    assert.equal(reservesMobileActionSpace(path), true, path);
  }

  for (const path of ['/home', '/cheer/52', '/mypage', '/notice', '/messages', '/predictions/ranking/share/52/2026']) {
    assert.equal(reservesMobileActionSpace(path), false, path);
  }
});
