import assert from 'node:assert/strict';
import test from 'node:test';

import type { DiaryFormData } from '../types/diary';
import { isDiaryFormDirty } from './diaryFormDirty';

const createInitialDiaryFormData = (): DiaryFormData => ({
  type: 'attended',
  emoji: '😀',
  emojiName: '최고',
  winningName: '',
  gameId: 0,
  memo: '',
  photos: [],
  photoStoragePaths: [],
  photoFiles: [],
  section: '',
  block: '',
  seatRow: '',
  seatNumber: '',
  ticketVerificationToken: undefined,
  ticketVerified: false,
});

test('초기 폼은 변경되지 않은 것으로 본다', () => {
  const baseline = createInitialDiaryFormData();
  assert.equal(isDiaryFormDirty({ ...baseline }, baseline), false);
});

test('경기 선택·티켓 인증처럼 자동으로 채워지는 값은 변경으로 보지 않는다', () => {
  const baseline = createInitialDiaryFormData();
  assert.equal(
    isDiaryFormDirty({ ...baseline, gameId: 77, ticketVerified: true, ticketVerificationToken: 't' }, baseline),
    false,
  );
});

test('메모·승패·좌석·사진을 바꾸면 변경으로 본다', () => {
  const baseline = createInitialDiaryFormData();
  assert.equal(isDiaryFormDirty({ ...baseline, memo: '오늘 직관 최고' }, baseline), true);
  assert.equal(isDiaryFormDirty({ ...baseline, winningName: '승' as never }, baseline), true);
  assert.equal(isDiaryFormDirty({ ...baseline, seatRow: '5' }, baseline), true);
  assert.equal(
    isDiaryFormDirty({ ...baseline, photoFiles: [{ file: {} as File, sourceType: 'DIARY_UPLOAD' }] }, baseline),
    true,
  );
  assert.equal(
    isDiaryFormDirty({ ...baseline, photos: ['a.webp'], photoStoragePaths: ['p/a.webp'] }, baseline),
    true,
  );
});

test('저장된 일기와 같은 값이면 변경이 아니다', () => {
  const baseline = { ...createInitialDiaryFormData(), memo: '저장된 메모', photos: ['a.webp'], photoStoragePaths: ['p/a.webp'] };
  assert.equal(isDiaryFormDirty({ ...baseline }, baseline), false);
  assert.equal(isDiaryFormDirty({ ...baseline, memo: '저장된 메모 수정' }, baseline), true);
});
