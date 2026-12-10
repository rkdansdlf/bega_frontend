import type { DiaryFormData } from '../types/diary';

const sameStringList = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((value, index) => value === b[index]);

/**
 * 사용자가 직접 입력·변경한 내용이 있는지 판단한다.
 * gameId·인증 토큰처럼 화면이 자동으로 채우는 값은 비교하지 않는다.
 */
export const isDiaryFormDirty = (form: DiaryFormData, baseline: DiaryFormData): boolean =>
  form.memo !== baseline.memo
  || form.emoji !== baseline.emoji
  || form.emojiName !== baseline.emojiName
  || form.winningName !== baseline.winningName
  || form.section !== baseline.section
  || form.block !== baseline.block
  || form.seatRow !== baseline.seatRow
  || form.seatNumber !== baseline.seatNumber
  || form.photoFiles.length !== baseline.photoFiles.length
  || !sameStringList(form.photos, baseline.photos)
  || !sameStringList(form.photoStoragePaths, baseline.photoStoragePaths);
