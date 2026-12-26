import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildTicketAutoFillSummary,
  normalizeTicketCheeringSide,
  normalizeTicketSeatCategory,
  toTicketPartySize,
  validateTicketUploadFile,
} from './ticketAutoFill';
import type { TicketInfo } from '../api/ticket';

const baseTicket: TicketInfo = {
  date: '2026-07-11',
  time: '18:30',
  stadium: '잠실야구장',
  homeTeam: 'LG 트윈스',
  awayTeam: '두산 베어스',
  section: '1루 레드석 205블록',
  row: '10열',
  seat: '12번',
  peopleCount: 2,
  price: 22000,
  reservationNumber: 'T-123456',
  gameId: 77,
  verificationToken: 'tok-1',
  cheeringSide: 'HOME',
  seatCategory: 'CHEERING',
  confidence: 0.94,
};

describe('ticketAutoFill', () => {
  it('validates 5MB limit and JPG/PNG/WEBP mime types', () => {
    const valid = new File(['abc'], 'ticket.webp', { type: 'image/webp' });
    assert.equal(validateTicketUploadFile(valid), null);

    const gif = new File(['abc'], 'ticket.gif', { type: 'image/gif' });
    assert.match(validateTicketUploadFile(gif) ?? '', /JPG, PNG, WEBP/);

    const big = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'big.jpg', {
      type: 'image/jpeg',
    });
    assert.match(validateTicketUploadFile(big) ?? '', /5MB/);
  });

  it('normalizes cheeringSide, seatCategory, and peopleCount safely', () => {
    assert.equal(normalizeTicketCheeringSide('home'), 'HOME');
    assert.equal(normalizeTicketCheeringSide('unknown'), '');
    assert.equal(normalizeTicketSeatCategory('table'), 'TABLE');
    assert.equal(normalizeTicketSeatCategory('invalid'), '');
    assert.equal(toTicketPartySize(2), 2);
    assert.equal(toTicketPartySize(4), 4);
    assert.equal(toTicketPartySize(1), undefined);
    assert.equal(toTicketPartySize(14), undefined);
  });

  it('builds summary from server lists or derives fallback when absent', () => {
    const derived = buildTicketAutoFillSummary(baseTicket);
    assert.equal(derived.gameMatched, true);
    assert.equal(derived.confidence, 0.94);
    assert.ok(derived.filledLabels.includes('경기일'));
    assert.ok(derived.filledLabels.includes('응원 방향'));
    assert.deepEqual(derived.missingLabels, []);

    const partial = buildTicketAutoFillSummary({
      ...baseTicket,
      cheeringSide: null,
      price: null,
      gameId: null,
      autoFilledFields: ['gameDate', 'stadium'],
      missingRequiredFields: ['cheeringSide', 'ticketPrice'],
    });
    assert.equal(partial.gameMatched, false);
    assert.deepEqual(partial.filledLabels, ['경기일', '구장']);
    assert.deepEqual(partial.missingLabels, ['응원 방향', '티켓 가격']);
  });

  it('does not report a party size that the form cannot select', () => {
    const summary = buildTicketAutoFillSummary({
      ...baseTicket,
      peopleCount: 1,
      autoFilledFields: ['gameDate', 'maxParticipants'],
    });
    assert.deepEqual(summary.filledFields, ['gameDate']);
  });
});
