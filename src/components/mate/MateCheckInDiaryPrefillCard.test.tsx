import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MATE_DIARY_PREFILL_STORAGE_KEY } from '../../api/mateCheckInDiaryPrefill';
import MateCheckInDiaryPrefillCard from './MateCheckInDiaryPrefillCard';

const mockFetch = vi.fn();
const mockNavigate = vi.fn();

vi.mock('../../api/mateCheckInDiaryPrefill', async () => {
  const actual = await vi.importActual<typeof import('../../api/mateCheckInDiaryPrefill')>(
    '../../api/mateCheckInDiaryPrefill',
  );
  return {
    ...actual,
    fetchCheckInDiaryPrefill: (...args: unknown[]) => mockFetch(...args),
  };
});

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

describe('MateCheckInDiaryPrefillCard', () => {
  beforeEach(() => {
    mockFetch.mockReset();
    mockNavigate.mockReset();
    window.sessionStorage.clear();
  });

  it('미작성 체크인 경기에서 버튼 클릭 시 초안을 저장하고 일기 에디터로 이동한다', async () => {
    mockFetch.mockResolvedValueOnce({
      eligible: true,
      partyId: 10,
      gameDate: '2026-04-12',
      stadium: '잠실야구장',
      homeTeam: 'LG',
      awayTeam: 'OB',
      teamId: 'LG',
      section: '레드석',
      seatDetail: '105블록',
      alreadyWritten: false,
      suggestedMemo: '잠실야구장 레드석 105블록에서 OB vs LG 메이트 직관!',
      diaryEditorPath: '/mypage?view=diaryEditor&date=2026-04-12&partyId=10',
    });

    render(
      <MemoryRouter>
        <MateCheckInDiaryPrefillCard partyId={10} />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('mate-checkin-diary-prefill-card')).toBeTruthy();
    });

    fireEvent.click(screen.getByTestId('mate-checkin-diary-prefill-cta'));

    expect(window.sessionStorage.getItem(MATE_DIARY_PREFILL_STORAGE_KEY)).toContain('잠실야구장');
    expect(mockNavigate).toHaveBeenCalledWith('/mypage?view=diaryEditor&date=2026-04-12&partyId=10');
  });

  it('이미 작성된 날짜면 작성 완료 배지와 일기 보기 버튼을 표시한다', async () => {
    mockFetch.mockResolvedValueOnce({
      eligible: true,
      partyId: 10,
      gameDate: '2026-04-12',
      stadium: '잠실야구장',
      section: '레드석',
      alreadyWritten: true,
      existingDiaryId: 555,
      diaryEditorPath: '/mypage?view=diaryEditor&date=2026-04-12&partyId=10',
    });

    render(
      <MemoryRouter>
        <MateCheckInDiaryPrefillCard partyId={10} />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('mate-checkin-diary-written-badge')).toBeTruthy();
    });
    expect(screen.getByTestId('mate-checkin-diary-prefill-cta').textContent).toBe('작성한 일기 보기');
  });
});
