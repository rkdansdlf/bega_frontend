import assert from 'node:assert/strict';
import * as moduleApi from 'node:module';
import test from 'node:test';

type ModuleNextLoad = (url: string, context: unknown) => unknown;
type ModuleLoadHook = (url: string, context: unknown, nextLoad: ModuleNextLoad) => unknown;

type DiaryApiFixture = {
  isCurrent: boolean;
  switchAfterMedia: boolean;
  mediaCalls: number;
  candidateCalls: number;
};

declare global {
  // eslint-disable-next-line no-var
  var __diaryApiSessionFixture: DiaryApiFixture | undefined;
}

const { registerHooks } = moduleApi as unknown as {
  registerHooks: (hooks: { load: ModuleLoadHook }) => void;
};

registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith('/src/api/privateClient.ts')) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          export const privateGet = async () => [];
          export const privatePost = async (path) => {
            const fixture = globalThis.__diaryApiSessionFixture;
            if (path.includes('/seat-view-candidates')) fixture.candidateCalls += 1;
            return { candidates: [] };
          };
        `,
      };
    }
    if (url.endsWith('/src/api/publicClient.ts')) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `export const publicGet = async () => [];`,
      };
    }
    if (url.endsWith('/src/api/media.ts')) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          export const uploadMediaFiles = async () => {
            const fixture = globalThis.__diaryApiSessionFixture;
            fixture.mediaCalls += 1;
            if (fixture.switchAfterMedia) fixture.isCurrent = false;
            return [{ storagePath: 'fixture/diary-photo.png' }];
          };
        `,
      };
    }
    return nextLoad(url, context);
  },
});

const { uploadDiaryImages } = await import('./diary');

const createFixture = (switchAfterMedia: boolean): DiaryApiFixture => ({
  isCurrent: true,
  switchAfterMedia,
  mediaCalls: 0,
  candidateCalls: 0,
});

const uploadInput = [{ file: {} as File, sourceType: 'DIARY_UPLOAD' }] as never;

test('diary upload skips candidate creation when the session changes after media upload', async () => {
  const fixture = createFixture(true);
  globalThis.__diaryApiSessionFixture = fixture;

  try {
    await assert.rejects(
      uploadDiaryImages(909, uploadInput, () => fixture.isCurrent),
      /viewer session changed/i,
    );
    assert.equal(fixture.mediaCalls, 1);
    assert.equal(fixture.candidateCalls, 0);
  } finally {
    delete globalThis.__diaryApiSessionFixture;
  }
});

test('diary upload creates candidates while the original session remains current', async () => {
  const fixture = createFixture(false);
  globalThis.__diaryApiSessionFixture = fixture;

  try {
    const result = await uploadDiaryImages(909, uploadInput, () => fixture.isCurrent);
    assert.equal(fixture.mediaCalls, 1);
    assert.equal(fixture.candidateCalls, 1);
    assert.deepEqual(result.photos, ['fixture/diary-photo.png']);
  } finally {
    delete globalThis.__diaryApiSessionFixture;
  }
});
