import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createElement, isValidElement, type ReactElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import type { PartyFavoriteSummary } from '../../api/mateFavoriteSummary';
import { MateFavoriteClosingSoonView } from './MateFavoriteClosingSoonCard';

const summary: PartyFavoriteSummary = {
  totalFavoriteCount: 2,
  closingSoonCount: 1,
  remainingSeatTotal: 4,
  closingSoonDays: 3,
  closingSoonOnly: false,
  items: [
    {
      partyId: 101,
      homeTeam: 'LG',
      awayTeam: 'OB',
      stadium: '잠실야구장',
      section: '레드석',
      gameDate: '2026-04-11',
      status: 'PENDING',
      currentParticipants: 3,
      maxParticipants: 4,
      remainingSeats: 1,
      daysUntilGame: 1,
      closingSoon: true,
    },
  ],
};

const render = (data: PartyFavoriteSummary, closingSoonOnly: boolean) =>
  renderToStaticMarkup(
    createElement(
      MemoryRouter,
      null,
      createElement(MateFavoriteClosingSoonView, {
        summary: data,
        closingSoonOnly,
        onFilterChange: () => {},
      }),
    ),
  );

type ButtonProps = { 'data-testid'?: string; onClick?: () => void; children?: ReactNode };

const findByTestId = (node: ReactNode, testId: string): ReactElement<ButtonProps> | undefined => {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findByTestId(child, testId);
      if (found) return found;
    }
    return undefined;
  }
  if (!isValidElement<ButtonProps>(node)) return undefined;
  return node.props['data-testid'] === testId ? node : findByTestId(node.props.children, testId);
};

describe('MateFavoriteClosingSoonView', () => {
  it('shows filter counts, D-day, remaining seats, and a detail link', () => {
    const html = render(summary, false);

    assert.match(html, /전체 찜 \(2\)/);
    assert.match(html, /마감 임박 \(1\)/);
    assert.match(html, /D-1/);
    assert.match(html, /잔여 1석/);
    assert.match(html, /href="\/mate\/101"/);
    assert.match(html, /aria-pressed="true"[^>]*>전체 찜/);
  });

  it('shows the closing-soon empty message', () => {
    assert.match(render({ ...summary, items: [] }, true), /마감 임박한 찜 파티가 없습니다\./);
  });

  it('requests the matching filter when a button is clicked', () => {
    const changes: boolean[] = [];
    const tree = MateFavoriteClosingSoonView({
      summary,
      closingSoonOnly: false,
      onFilterChange: (value) => changes.push(value),
    });

    findByTestId(tree, 'mate-favorites-filter-closing-soon')?.props.onClick?.();
    findByTestId(tree, 'mate-favorites-filter-all')?.props.onClick?.();

    assert.deepEqual(changes, [true, false]);
  });
});
