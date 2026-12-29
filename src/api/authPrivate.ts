import { getApiErrorMessage } from '../utils/errorUtils';
import { privateGet } from './privateClient';

export interface LinkTokenResponse {
  linkToken: string;
  expiresIn: number;
}

export const getLinkToken = async (): Promise<LinkTokenResponse> => {
  try {
    return await privateGet<LinkTokenResponse>('/auth/link-token');
  } catch (error: unknown) {
    throw new Error(getApiErrorMessage(error, '계정을 연동하지 못했습니다.'));
  }
};
