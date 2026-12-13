import assert from 'node:assert/strict';
import test from 'node:test';
import { PrivateApiError } from '../api/privateClient';
import { diaryDeleteErrorMessage, diaryUpdateErrorMessage } from './diaryDeleteError';

test('explains the specific legacy image hold and keeps unrelated errors generic', () => {
  assert.equal(
    diaryDeleteErrorMessage(new PrivateApiError(409, 'conflict', { code: 'LEGACY_DIARY_MEDIA_DELETE_UNAVAILABLE' })),
    '확인이 필요한 사진이 있어 현재 다이어리를 삭제할 수 없습니다.',
  );
  assert.equal(diaryDeleteErrorMessage(new PrivateApiError(409, 'other', { code: 'OTHER' })), '다이어리 삭제에 실패했습니다.');
  assert.equal(diaryDeleteErrorMessage(new PrivateApiError(500, 'secret', { code: 'LEGACY_DIARY_MEDIA_DELETE_UNAVAILABLE' })), '다이어리 삭제에 실패했습니다.');
  assert.equal(diaryDeleteErrorMessage(new Error('network')), '다이어리 삭제에 실패했습니다.');
});

test('explains the photo-removal hold during updates without exposing unrelated errors', () => {
  assert.equal(diaryUpdateErrorMessage(new PrivateApiError(409, 'conflict', {
    code: 'LEGACY_DIARY_MEDIA_DELETE_UNAVAILABLE',
  })), '확인이 필요한 사진은 현재 제거할 수 없습니다. 사진을 유지한 채 다시 시도해 주세요.');
  assert.equal(diaryUpdateErrorMessage(new Error('network')), '다이어리 수정에 실패했습니다.');
});
