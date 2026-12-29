import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import MateQuickCheckInCard from './MateQuickCheckInCard';

const render = (checkedIn: boolean | undefined, now: string) =>
  renderToStaticMarkup(
    createElement(MateQuickCheckInCard, {
      partyId: 7,
      gameDate: '2026-05-01',
      gameTime: '18:30:00',
      onOpenCheckInPage: () => {},
      initialCheckedIn: checkedIn,
      initialNow: new Date(now),
    }),
  );

describe('MateQuickCheckInCard', () => {
  it('offers check-in with the remaining time on the game day', () => {
    const html = render(false, '2026-05-01T17:00:00+09:00');
    assert.match(html, /data-phase="upcoming"/);
    assert.match(html, /1시간 30분 남았습니다/);
    assert.match(html, /지금 체크인/);
  });

  it('confirms a completed check-in without the button', () => {
    const html = render(true, '2026-05-01T18:00:00+09:00');
    assert.match(html, /data-phase="done"/);
    assert.doesNotMatch(html, /지금 체크인/);
  });

  it('renders nothing before the game day or while the status is unknown', () => {
    assert.equal(render(false, '2026-04-30T12:00:00+09:00'), '');
    assert.equal(render(undefined, '2026-05-01T12:00:00+09:00'), '');
  });
});
