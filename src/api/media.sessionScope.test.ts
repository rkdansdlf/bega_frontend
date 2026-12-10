import assert from 'node:assert/strict';
import * as moduleApi from 'node:module';
import test from 'node:test';

type ModuleNextLoad = (url: string, context: unknown) => unknown;
type ModuleLoadHook = (url: string, context: unknown, nextLoad: ModuleNextLoad) => unknown;

type MediaUploadFixture = {
  isCurrent: boolean;
  privatePostCalls: string[];
  privatePostSignals: Array<{ path: string; signal?: AbortSignal | null }>;
  privateDeleteCalls: string[];
  privateDeleteSignals: Array<AbortSignal | null | undefined>;
  fetchCalls: number;
  fetchSignals: Array<AbortSignal | null | undefined>;
  fetchResponse?: () => Promise<Response>;
  createdImages: Array<{ onload: unknown; onerror: unknown }>;
  revokedUrls: string[];
  initResponse: () => Promise<unknown>;
  finalizeResponse: unknown;
};

declare global {
  // eslint-disable-next-line no-var
  var __mediaUploadSessionFixture: MediaUploadFixture | undefined;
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
          export const privatePost = async (path, _body, options = {}) => {
            const fixture = globalThis.__mediaUploadSessionFixture;
            fixture.privatePostCalls.push(path);
            fixture.privatePostSignals.push({ path, signal: options.signal });
            if (path === '/media/uploads/init') return fixture.initResponse();
            return fixture.finalizeResponse;
          };
          export const privateDelete = async (path, options = {}) => {
            const fixture = globalThis.__mediaUploadSessionFixture;
            fixture.privateDeleteCalls.push(path);
            fixture.privateDeleteSignals.push(options.signal);
          };
        `,
      };
    }
    if (url.endsWith('/src/utils/imageCompression.ts')) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `export const compressImage = async (file) => file;`,
      };
    }
    return nextLoad(url, context);
  },
});

const { uploadMediaFile, uploadMediaFiles } = await import('./media');
const { beginAuthLogout, getAuthSessionEpoch, markAuthSessionEstablished } = await import('./authSessionGeneration');

const createDeferred = <T,>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise;
  });
  return { promise, resolve };
};

const withImageBrowserGlobals = async (run: () => Promise<void>) => {
  const original = {
    document: globalThis.document,
    Image: globalThis.Image,
    fetch: globalThis.fetch,
    createObjectURL: URL.createObjectURL,
    revokeObjectURL: URL.revokeObjectURL,
  };
  class FakeImage {
    naturalWidth = 640;
    naturalHeight = 480;
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    constructor() {
      globalThis.__mediaUploadSessionFixture?.createdImages.push(this);
    }
    set src(_value: string) {
      queueMicrotask(() => this.onload?.());
    }
  }

  Object.defineProperty(globalThis, 'document', { configurable: true, value: {} });
  Object.defineProperty(globalThis, 'Image', { configurable: true, value: FakeImage });
  URL.createObjectURL = (() => 'blob:fixture') as typeof URL.createObjectURL;
  URL.revokeObjectURL = ((url: string) => {
    globalThis.__mediaUploadSessionFixture?.revokedUrls.push(url);
  }) as typeof URL.revokeObjectURL;
  globalThis.fetch = (async (_input, init) => {
    const fixture = globalThis.__mediaUploadSessionFixture!;
    fixture.fetchCalls += 1;
    fixture.fetchSignals.push(init?.signal);
    if (fixture.fetchResponse) return fixture.fetchResponse();
    return { ok: true, status: 200 } as Response;
  }) as typeof fetch;

  try {
    await run();
  } finally {
    for (const key of ['document', 'Image'] as const) {
      const value = original[key];
      if (value === undefined) Reflect.deleteProperty(globalThis, key);
      else Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
    }
    globalThis.fetch = original.fetch;
    URL.createObjectURL = original.createObjectURL;
    URL.revokeObjectURL = original.revokeObjectURL;
    delete globalThis.__mediaUploadSessionFixture;
  }
};

const createFixture = (initResponse: () => Promise<unknown>): MediaUploadFixture => ({
  isCurrent: true,
  privatePostCalls: [],
  privatePostSignals: [],
  privateDeleteCalls: [],
  privateDeleteSignals: [],
  fetchCalls: 0,
  fetchSignals: [],
  createdImages: [],
  revokedUrls: [],
  initResponse,
  finalizeResponse: {
    success: true,
    data: { assetId: 77, storagePath: 'fixture/diary-photo.png' },
  },
});

test('media upload stops before the presigned request when the viewer changes during initialization', async () => {
  const initRequest = createDeferred<unknown>();
  const fixture = createFixture(() => initRequest.promise);
  globalThis.__mediaUploadSessionFixture = fixture;

  await withImageBrowserGlobals(async () => {
    const upload = uploadMediaFile(
      'DIARY',
      { name: 'diary-photo.png', type: 'image/png', size: 12 } as File,
      () => fixture.isCurrent,
    );

    while (fixture.privatePostCalls.length === 0) {
      await new Promise<void>((resolve) => setImmediate(resolve));
    }

    fixture.isCurrent = false;
    initRequest.resolve({
      success: true,
      data: {
        assetId: 77,
        uploadUrl: 'https://storage.invalid/presigned',
        requiredHeaders: {},
      },
    });

    await assert.rejects(upload, /viewer session changed/i);
    assert.deepEqual(fixture.privatePostCalls, ['/media/uploads/init']);
    assert.equal(fixture.fetchCalls, 0, 'the stale session must not start the object storage PUT');
    assert.deepEqual(fixture.privateDeleteCalls, [], 'cleanup must not use the replacement session');
  });
});

test('media upload aborts when the authentication session changes without a caller predicate', async () => {
  const initRequest = createDeferred<unknown>();
  const fixture = createFixture(() => initRequest.promise);
  globalThis.__mediaUploadSessionFixture = fixture;
  const startingEpoch = getAuthSessionEpoch();

  await withImageBrowserGlobals(async () => {
    const upload = uploadMediaFile(
      'SEAT_VIEW',
      { name: 'seat-view.png', type: 'image/png', size: 12 } as File,
    );

    while (fixture.privatePostCalls.length === 0) {
      await new Promise<void>((resolve) => setImmediate(resolve));
    }

    markAuthSessionEstablished();
    assert.ok(getAuthSessionEpoch() > startingEpoch);
    initRequest.resolve({
      success: true,
      data: {
        assetId: 77,
        uploadUrl: 'https://storage.invalid/presigned',
        requiredHeaders: {},
      },
    });

    await assert.rejects(upload, /viewer session changed/i);
    assert.deepEqual(fixture.privatePostCalls, ['/media/uploads/init']);
    assert.equal(fixture.privatePostSignals[0]?.signal?.aborted, true);
    assert.equal(fixture.fetchCalls, 0, 'a stale authenticated session must not start the storage PUT');
    assert.deepEqual(fixture.privateDeleteCalls, [], 'cleanup must not use the replacement session');
  });
});

test('media upload aborts when logout begins before its session epoch changes', async () => {
  const initRequest = createDeferred<unknown>();
  const fixture = createFixture(() => initRequest.promise);
  globalThis.__mediaUploadSessionFixture = fixture;

  await withImageBrowserGlobals(async () => {
    let uploadOutcome: Promise<void> | undefined;
    try {
      const upload = uploadMediaFile(
        'SEAT_VIEW',
        { name: 'seat-view.png', type: 'image/png', size: 12 } as File,
      );
      uploadOutcome = assert.rejects(upload, /viewer session changed/i);

      while (fixture.privatePostCalls.length === 0) {
        await new Promise<void>((resolve) => setImmediate(resolve));
      }

      beginAuthLogout();
      assert.equal(fixture.privatePostSignals[0]?.signal?.aborted, true);
      initRequest.resolve({
        success: true,
        data: {
          assetId: 77,
          uploadUrl: 'https://storage.invalid/presigned',
          requiredHeaders: {},
        },
      });

      await uploadOutcome;
      assert.equal(fixture.fetchCalls, 0, 'logout intent must stop the upload before the storage PUT');
      assert.deepEqual(fixture.privateDeleteCalls, [], 'cleanup must not run while logout is pending');
    } finally {
      beginAuthLogout();
      initRequest.resolve({
        success: true,
        data: {
          assetId: 77,
          uploadUrl: 'https://storage.invalid/presigned',
          requiredHeaders: {},
        },
      });
      await uploadOutcome?.catch(() => {});
      markAuthSessionEstablished();
    }
  });
});

test('media upload does not finalize after the session changes during the presigned PUT', async () => {
  const putRequest = createDeferred<Response>();
  const fixture = createFixture(async () => ({
    success: true,
    data: {
      assetId: 77,
      uploadUrl: 'https://storage.invalid/presigned',
      requiredHeaders: {},
    },
  }));
  fixture.fetchResponse = () => putRequest.promise;
  globalThis.__mediaUploadSessionFixture = fixture;

  await withImageBrowserGlobals(async () => {
    const upload = uploadMediaFile(
      'SEAT_VIEW',
      { name: 'seat-view.png', type: 'image/png', size: 12 } as File,
    );

    while (fixture.fetchCalls === 0) {
      await new Promise<void>((resolve) => setImmediate(resolve));
    }

    markAuthSessionEstablished();
    putRequest.resolve({ ok: true, status: 200 } as Response);

    await assert.rejects(upload, /viewer session changed/i);
    assert.deepEqual(fixture.privatePostCalls, ['/media/uploads/init']);
    assert.equal(fixture.fetchCalls, 1, 'the already-started presigned PUT finishes before the stale boundary is checked');
    assert.equal(fixture.fetchSignals[0]?.aborted, true, 'the already-started presigned PUT should receive an abort signal');
    assert.deepEqual(fixture.privateDeleteCalls, [], 'cleanup must not use the replacement session');
  });
});

test('media upload does not expose a finalize result after the session changes during finalization', async () => {
  const finalizeRequest = createDeferred<unknown>();
  const fixture = createFixture(async () => ({
    success: true,
    data: {
      assetId: 77,
      uploadUrl: 'https://storage.invalid/presigned',
      requiredHeaders: {},
    },
  }));
  fixture.finalizeResponse = finalizeRequest.promise;
  globalThis.__mediaUploadSessionFixture = fixture;

  await withImageBrowserGlobals(async () => {
    const upload = uploadMediaFile(
      'SEAT_VIEW',
      { name: 'seat-view.png', type: 'image/png', size: 12 } as File,
    );

    while (!fixture.privatePostCalls.includes('/media/uploads/77/finalize')) {
      await new Promise<void>((resolve) => setImmediate(resolve));
    }

    markAuthSessionEstablished();
    finalizeRequest.resolve({
      success: true,
      data: { assetId: 77, storagePath: 'fixture/seat-view.png' },
    });

    await assert.rejects(upload, /viewer session changed/i);
    assert.deepEqual(fixture.privatePostCalls, [
      '/media/uploads/init',
      '/media/uploads/77/finalize',
    ]);
    assert.equal(fixture.fetchCalls, 1);
    assert.equal(fixture.privatePostSignals[1]?.signal?.aborted, true, 'the in-flight finalize request should be aborted');
    assert.deepEqual(fixture.privateDeleteCalls, [], 'cleanup must not use the replacement session');
  });
});

test('media upload completes normally while its viewer session remains current', async () => {
  const fixture = createFixture(async () => ({
    success: true,
    data: {
      assetId: 77,
      uploadUrl: 'https://storage.invalid/presigned',
      requiredHeaders: {},
    },
  }));
  globalThis.__mediaUploadSessionFixture = fixture;

  await withImageBrowserGlobals(async () => {
    const result = await uploadMediaFile(
      'DIARY',
      { name: 'diary-photo.png', type: 'image/png', size: 12 } as File,
      () => fixture.isCurrent,
    );

    assert.deepEqual(fixture.privatePostCalls, [
      '/media/uploads/init',
      '/media/uploads/77/finalize',
    ]);
    assert.equal(fixture.fetchCalls, 1);
    assert.deepEqual(fixture.privateDeleteCalls, []);
    assert.equal((result as { storagePath?: string }).storagePath, 'fixture/diary-photo.png');
  });
});

test('media upload releases the object URL and image handlers after measuring dimensions', async () => {
  const fixture = createFixture(async () => ({
    success: true,
    data: {
      assetId: 77,
      uploadUrl: 'https://storage.invalid/presigned',
      requiredHeaders: {},
    },
  }));
  globalThis.__mediaUploadSessionFixture = fixture;

  await withImageBrowserGlobals(async () => {
    await uploadMediaFile('DIARY', { name: 'diary-photo.png', type: 'image/png', size: 12 } as File);

    assert.deepEqual(fixture.revokedUrls, ['blob:fixture']);
    assert.equal(fixture.createdImages.length, 1);
    assert.equal(fixture.createdImages[0].onload, null, 'image onload handler must be released');
    assert.equal(fixture.createdImages[0].onerror, null, 'image onerror handler must be released');
  });
});

test('a failed file in a batch cancels in-flight siblings and cleans up their pending assets', async () => {
  const siblingInit = createDeferred<unknown>();
  let initCalls = 0;
  const fixture = createFixture(() => {
    initCalls += 1;
    if (initCalls === 1) return Promise.resolve({ success: false, message: 'init failed' });
    return siblingInit.promise;
  });
  globalThis.__mediaUploadSessionFixture = fixture;

  await withImageBrowserGlobals(async () => {
    const upload = uploadMediaFiles('CHEER', [
      { name: 'a.png', type: 'image/png', size: 12 } as File,
      { name: 'b.png', type: 'image/png', size: 12 } as File,
    ]);
    const outcome = assert.rejects(upload, /init failed/);

    while (fixture.privatePostCalls.length < 2) {
      await new Promise<void>((resolve) => setImmediate(resolve));
    }
    await outcome;
    assert.equal(fixture.privatePostSignals[1]?.signal?.aborted, true, 'the sibling in-flight request is aborted');

    siblingInit.resolve({
      success: true,
      data: { assetId: 78, uploadUrl: 'https://storage.invalid/presigned', requiredHeaders: {} },
    });
    while (fixture.privateDeleteCalls.length === 0) {
      await new Promise<void>((resolve) => setImmediate(resolve));
    }

    assert.equal(fixture.fetchCalls, 0, 'the cancelled sibling never starts the storage PUT');
    assert.deepEqual(fixture.privateDeleteCalls, ['/media/uploads/78']);
    assert.equal(fixture.privateDeleteSignals[0]?.aborted, false, 'cleanup delete must not inherit the cancel abort');
    assert.deepEqual(fixture.privatePostCalls, ['/media/uploads/init', '/media/uploads/init']);
  });
});
