import { PrivateApiError } from '../api/privateClient';

export function diaryDeleteErrorMessage(error: unknown): string {
  if (isDiaryMediaHold(error)) {
    return '확인이 필요한 사진이 있어 현재 다이어리를 삭제할 수 없습니다.';
  }
  return '다이어리 삭제에 실패했습니다.';
}

export function diaryUpdateErrorMessage(error: unknown): string {
  if (isDiaryMediaHold(error)) {
    return '확인이 필요한 사진은 현재 제거할 수 없습니다. 사진을 유지한 채 다시 시도해 주세요.';
  }
  return '다이어리 수정에 실패했습니다.';
}

function isDiaryMediaHold(error: unknown): boolean {
  return error instanceof PrivateApiError && error.status === 409
    && error.data?.code === 'LEGACY_DIARY_MEDIA_DELETE_UNAVAILABLE';
}
