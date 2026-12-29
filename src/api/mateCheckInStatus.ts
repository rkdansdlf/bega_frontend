import { privateGet } from './privateClient';

export const fetchMyCheckInStatus = async (partyId: number, signal?: AbortSignal): Promise<boolean> =>
  (await privateGet<boolean>('/checkin/check', { params: { partyId }, signal })) === true;
