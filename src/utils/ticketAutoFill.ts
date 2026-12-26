import type { TicketInfo } from '../api/ticket';
import type { CheeringSide } from './mateCreateDraft';
import type { SeatCategory } from './stadiumData';

export const MAX_TICKET_IMAGE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_TICKET_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export interface TicketAutoFillSummary {
  filledFields: string[];
  filledLabels: string[];
  missingFields: string[];
  missingLabels: string[];
  confidence: number | null;
  gameMatched: boolean;
}

const FIELD_LABELS: Record<string, string> = {
  gameDate: '경기일',
  gameTime: '경기 시간',
  stadium: '구장',
  homeTeam: '홈팀',
  awayTeam: '원정팀',
  matchup: '매치업',
  section: '좌석 정보',
  cheeringSide: '응원 방향',
  seatCategory: '좌석 등급',
  maxParticipants: '모집 인원',
  ticketPrice: '티켓 가격',
  reservationNumber: '예매번호',
};

const VALID_SEAT_CATEGORIES = new Set([
  'CHEERING',
  'TABLE',
  'PREMIUM',
  'EXCITING',
  'COMFORT',
  'SPECIAL',
  'OUTFIELD',
]);

export const validateTicketUploadFile = (file: File): string | null => {
  if (file.size > MAX_TICKET_IMAGE_BYTES) {
    return '파일 크기는 5MB 이하여야 합니다.';
  }
  const normalizedType = (file.type || '').toLowerCase();
  if (!ALLOWED_TICKET_IMAGE_TYPES.has(normalizedType)) {
    return 'JPG, PNG, WEBP 형식의 이미지 파일만 업로드 가능합니다.';
  }
  return null;
};

export const normalizeTicketCheeringSide = (
  value: string | null | undefined,
): CheeringSide => {
  if (!value) {
    return '';
  }
  const upper = value.trim().toUpperCase();
  if (upper === 'HOME' || upper === 'AWAY' || upper === 'NEUTRAL') {
    return upper;
  }
  return '';
};

export const normalizeTicketSeatCategory = (
  value: string | null | undefined,
): SeatCategory | '' => {
  if (!value) {
    return '';
  }
  const upper = value.trim().toUpperCase();
  return VALID_SEAT_CATEGORIES.has(upper) ? upper as SeatCategory : '';
};

// 모집 인원 선택지는 2~4명이다. 범위를 벗어난 매수는 임의로 보정하지 않고 비워 둔다.
export const toTicketPartySize = (
  value: number | null | undefined,
): number | undefined => (
  typeof value === 'number' && Number.isInteger(value) && value >= 2 && value <= 4
    ? value
    : undefined
);

export const getTicketFieldLabel = (fieldKey: string): string =>
  FIELD_LABELS[fieldKey] ?? fieldKey;

export const buildTicketAutoFillSummary = (
  ticketInfo: TicketInfo,
): TicketAutoFillSummary => {
  const reportedFields = Array.isArray(ticketInfo.autoFilledFields)
    ? ticketInfo.autoFilledFields.filter(Boolean)
    : deriveFilledFields(ticketInfo);
  const filledFields = reportedFields.filter(
    (field) => field !== 'maxParticipants' || toTicketPartySize(ticketInfo.peopleCount) !== undefined,
  );

  const missingFields = Array.isArray(ticketInfo.missingRequiredFields)
    ? ticketInfo.missingRequiredFields.filter(Boolean)
    : deriveMissingRequiredFields(ticketInfo);

  const filledLabels = Array.from(
    new Set(filledFields.map((key) => getTicketFieldLabel(key))),
  );
  const missingLabels = Array.from(
    new Set(missingFields.map((key) => getTicketFieldLabel(key))),
  );
  const confidence = typeof ticketInfo.confidence === 'number'
    && Number.isFinite(ticketInfo.confidence)
    ? Math.min(1, Math.max(0, ticketInfo.confidence))
    : null;

  return {
    filledFields,
    filledLabels,
    missingFields,
    missingLabels,
    confidence,
    gameMatched: typeof ticketInfo.gameId === 'number' && ticketInfo.gameId > 0,
  };
};

const deriveFilledFields = (ticketInfo: TicketInfo): string[] => {
  const filled: string[] = [];
  if (ticketInfo.date) filled.push('gameDate');
  if (ticketInfo.time) filled.push('gameTime');
  if (ticketInfo.stadium) filled.push('stadium');
  if (ticketInfo.homeTeam) filled.push('homeTeam');
  if (ticketInfo.awayTeam) filled.push('awayTeam');
  if (ticketInfo.section || ticketInfo.row || ticketInfo.seat) filled.push('section');
  if (normalizeTicketCheeringSide(ticketInfo.cheeringSide)) filled.push('cheeringSide');
  if (normalizeTicketSeatCategory(ticketInfo.seatCategory)) filled.push('seatCategory');
  if (toTicketPartySize(ticketInfo.peopleCount)) filled.push('maxParticipants');
  if (typeof ticketInfo.price === 'number' && ticketInfo.price > 0) filled.push('ticketPrice');
  if (ticketInfo.reservationNumber) filled.push('reservationNumber');
  return filled;
};

const deriveMissingRequiredFields = (ticketInfo: TicketInfo): string[] => {
  const missing: string[] = [];
  if (!ticketInfo.date) missing.push('gameDate');
  if (!ticketInfo.stadium) missing.push('stadium');
  if (!ticketInfo.homeTeam || !ticketInfo.awayTeam) missing.push('matchup');
  if (!ticketInfo.section && !ticketInfo.row && !ticketInfo.seat) missing.push('section');
  if (!normalizeTicketCheeringSide(ticketInfo.cheeringSide)) missing.push('cheeringSide');
  if (typeof ticketInfo.price !== 'number' || ticketInfo.price <= 0) missing.push('ticketPrice');
  return missing;
};
