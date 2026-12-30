import { privateGet } from './privateClient';

export interface CheckInDiaryPrefill {
  eligible: boolean;
  partyId: number;
  gameDate?: string | null;
  gameTime?: string | null;
  stadium?: string | null;
  homeTeam?: string | null;
  awayTeam?: string | null;
  teamId?: string | null;
  section?: string | null;
  seatDetail?: string | null;
  checkedInAt?: string | null;
  alreadyWritten: boolean;
  existingDiaryId?: number | null;
  suggestedMemo?: string | null;
  diaryEditorPath?: string | null;
}

interface ApiEnvelope<T> {
  success?: boolean;
  message?: string;
  data?: T;
}

export const fetchCheckInDiaryPrefill = async (
  partyId: number | string,
  signal?: AbortSignal,
): Promise<CheckInDiaryPrefill> => {
  const response = await privateGet<
    ApiEnvelope<CheckInDiaryPrefill> | CheckInDiaryPrefill
  >(`/checkin/party/${partyId}/diary-prefill`, { signal });

  if (response && typeof response === 'object' && 'data' in response && response.data) {
    return response.data;
  }

  return response as CheckInDiaryPrefill;
};
