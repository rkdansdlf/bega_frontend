import assert from 'node:assert/strict';
import * as moduleApi from 'node:module';
import test from 'node:test';
import { act, createElement, useLayoutEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { DiaryViewVisualQaStateOverride, useDiaryView as UseDiaryView } from './useDiaryView';

type ModuleNextLoad = (url: string, context: unknown) => unknown;
type ModuleLoadHook = (url: string, context: unknown, nextLoad: ModuleNextLoad) => unknown;

type DiaryViewFixture = {
  scope: { viewerId: number | null; sessionEpoch: number };
  listeners: Set<() => void>;
  diaryStoreState: {
    viewerId: number | null;
    pendingDraft: null;
    clearPendingDraft: () => void;
    setViewerId: (viewerId: number) => void;
  };
  saveDiary: () => Promise<{ id: number; unlockedAchievements?: unknown[] }>;
  updateDiary: () => Promise<void>;
  deleteDiary: () => Promise<void>;
  confirm: () => Promise<boolean>;
  uploadDiaryImages: (diaryId: number, files: unknown[]) => Promise<{ photos: string[]; candidates: never[] }>;
  saveCalls: number;
  updateCalls: number;
  deleteCalls: number;
  uploadCalls: number;
  visualQaStateOverride?: unknown;
  captureSaveForViewerId: number | null;
  transitionSaveCompletion: Promise<void> | null;
  renderSnapshots: Array<{
    viewerId: number | null;
    memo: string | undefined;
    hasAchievement: boolean;
  }>;
  hook: ReturnType<typeof UseDiaryView> | null;
};

declare global {
  // eslint-disable-next-line no-var
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined;
  // eslint-disable-next-line no-var
  var __diaryViewSessionFixture: DiaryViewFixture | undefined;
}

const { registerHooks } = moduleApi as unknown as {
  registerHooks: (hooks: { load: ModuleLoadHook }) => void;
};

registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith('/src/api/diary.ts')) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          export const fetchGames = async () => [];
          export const fetchDiaries = async () => [];
          export const saveDiary = () => {
            const fixture = globalThis.__diaryViewSessionFixture;
            fixture.saveCalls += 1;
            return fixture.saveDiary();
          };
          export const updateDiary = () => {
            const fixture = globalThis.__diaryViewSessionFixture;
            fixture.updateCalls += 1;
            return fixture.updateDiary();
          };
          export const deleteDiary = () => {
            const fixture = globalThis.__diaryViewSessionFixture;
            fixture.deleteCalls += 1;
            return fixture.deleteDiary();
          };
          export const uploadDiaryImages = (diaryId, files) => globalThis.__diaryViewSessionFixture.uploadDiaryImages(diaryId, files);
          export const submitSeatViewSelections = async () => [];
        `,
      };
    }
    if (url.endsWith('/src/hooks/useViewerQueryScope.ts')) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          import { useSyncExternalStore } from 'react';
          const subscribe = (listener) => {
            const fixture = globalThis.__diaryViewSessionFixture;
            fixture.listeners.add(listener);
            return () => fixture.listeners.delete(listener);
          };
          const getSnapshot = () => globalThis.__diaryViewSessionFixture.scope;
          export const useViewerQueryScope = () => useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
        `,
      };
    }
    if (url.endsWith('/src/hooks/useDiaryForm.ts')) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          import { useState } from 'react';
          const createForm = () => ({ type: 'attended', gameId: 0, winningName: '', emojiName: '', memo: '', section: '', photoFiles: [], photoStoragePaths: [], photos: [] });
          export const createInitialDiaryFormData = createForm;
          export const useDiaryForm = () => {
            const [diaryForm, setDiaryForm] = useState(createForm);
            return {
              diaryForm,
              setDiaryForm,
              resetForm: () => setDiaryForm(createForm()),
              updateForm: (updates) => setDiaryForm((current) => ({ ...current, ...updates })),
              handlePhotoUpload: async () => {},
              removePhoto: () => {},
              validateForm: (formData = diaryForm) => {
                if (!formData.gameId) return { valid: false, error: '경기를 선택해주세요.' };
                if (formData.type === 'attended' && (!formData.winningName || !formData.emojiName)) {
                  return { valid: false, error: '입력값을 확인해주세요.' };
                }
                return { valid: true };
              },
            };
          };
        `,
      };
    }
    if (url.endsWith('/src/utils/diary.ts')) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `export const formatDateString = () => '2026-06-01';`,
      };
    }
    if (url.endsWith('/src/utils/viewerQueryScope.ts')) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          export const getViewerQueryScope = () => globalThis.__diaryViewSessionFixture.scope;
          export const isViewerQueryScopeCurrent = (scope) => {
            const current = globalThis.__diaryViewSessionFixture.scope;
            return current.viewerId === scope.viewerId && current.sessionEpoch === scope.sessionEpoch;
          };
          export const viewerScopedQueryKey = (queryKey, scope) => [...queryKey, 'viewer', scope.viewerId ?? 'guest', scope.sessionEpoch];
        `,
      };
    }
    if (url.endsWith('/src/utils/privateQueryKeys.ts')) {
      return {
        format: 'module',
        shortCircuit: true,
          source: `export const PRIVATE_QUERY_KEYS = {
            diaries: (scope) => ['diaries', 'viewer', scope.viewerId, scope.sessionEpoch],
            diaryStatistics: (scope) => ['statistics', 'viewer', scope.viewerId, scope.sessionEpoch],
          };`,
      };
    }
    if (url.endsWith('/src/store/diaryStore.ts')) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          const getState = () => globalThis.__diaryViewSessionFixture.diaryStoreState;
          export const useDiaryStore = (selector) => selector(getState());
          useDiaryStore.getState = getState;
          useDiaryStore.persist = { rehydrate: async () => {} };
        `,
      };
    }
    if (url.endsWith('/src/components/contexts/ConfirmDialogContext.tsx')) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `export const useConfirmDialog = () => ({ confirm: () => globalThis.__diaryViewSessionFixture.confirm() });`,
      };
    }
    return nextLoad(url, context);
  },
});

const { useDiaryView } = await import('./useDiaryView');

class FakeNode {
  nodeType = 1;
  nodeName = 'DIV';
  tagName = 'DIV';
  style = {};
  childNodes: FakeNode[] = [];
  ownerDocument: unknown = null;
  setAttribute() {}
  removeAttribute() {}
  appendChild<T extends FakeNode>(child: T): T {
    this.childNodes.push(child);
    return child;
  }
  removeChild<T extends FakeNode>(child: T): T {
    const index = this.childNodes.indexOf(child);
    if (index >= 0) this.childNodes.splice(index, 1);
    return child;
  }
  insertBefore<T extends FakeNode>(child: T): T {
    this.childNodes.push(child);
    return child;
  }
  addEventListener() {}
  removeEventListener() {}
}

const setupFakeDom = () => {
  const originalActEnvironment = globalThis.IS_REACT_ACT_ENVIRONMENT;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  const fakeWindow = Object.assign(new EventTarget(), {
    setTimeout: globalThis.setTimeout,
    clearTimeout: globalThis.clearTimeout,
    HTMLIFrameElement: class extends FakeNode {},
    HTMLElement: FakeNode,
    Element: FakeNode,
    Node: FakeNode,
  });
  const fakeDocument = {
    nodeType: 9,
    nodeName: '#document',
    ownerDocument: null,
    activeElement: null,
    defaultView: fakeWindow,
    addEventListener() {},
    removeEventListener() {},
    createElement() {
      const element = new FakeNode();
      element.ownerDocument = fakeDocument;
      return element;
    },
    createTextNode(text: string) {
      return { nodeType: 3, nodeName: '#text', nodeValue: text, ownerDocument: fakeDocument };
    },
    body: null as unknown as FakeNode,
    documentElement: null as unknown as FakeNode,
  };
  const container = new FakeNode();
  container.ownerDocument = fakeDocument;
  fakeDocument.body = container;
  fakeDocument.documentElement = container;
  (fakeWindow as unknown as { document: unknown }).document = fakeDocument;

  const original = {
    window: globalThis.window,
    document: globalThis.document,
    HTMLElement: globalThis.HTMLElement,
    Element: globalThis.Element,
    Node: globalThis.Node,
  };
  Object.assign(globalThis, {
    window: fakeWindow,
    document: fakeDocument,
    HTMLElement: FakeNode,
    Element: FakeNode,
    Node: FakeNode,
  });

  return {
    container,
    cleanup() {
      for (const key of ['window', 'document', 'HTMLElement', 'Element', 'Node'] as const) {
        const value = original[key];
        if (value === undefined) Reflect.deleteProperty(globalThis, key);
        else Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
      }
      globalThis.IS_REACT_ACT_ENVIRONMENT = originalActEnvironment;
      delete globalThis.__diaryViewSessionFixture;
    },
  };
};

const createDeferred = <T,>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise;
  });
  return { promise, resolve };
};

const createFixture = (saveDiary: DiaryViewFixture['saveDiary']): DiaryViewFixture => ({
  scope: { viewerId: 101, sessionEpoch: 4 },
  listeners: new Set(),
  diaryStoreState: {
    viewerId: 101,
    pendingDraft: null,
    clearPendingDraft: () => {},
    setViewerId: (viewerId) => {
      globalThis.__diaryViewSessionFixture!.diaryStoreState.viewerId = viewerId;
    },
  },
  saveDiary,
  updateDiary: async () => {},
  deleteDiary: async () => {},
  confirm: async () => false,
  uploadDiaryImages: async (_diaryId, _files) => {
    const fixture = globalThis.__diaryViewSessionFixture!;
    fixture.uploadCalls += 1;
    return { photos: [], candidates: [] };
  },
  saveCalls: 0,
  updateCalls: 0,
  deleteCalls: 0,
  uploadCalls: 0,
  captureSaveForViewerId: null,
  transitionSaveCompletion: null,
  renderSnapshots: [],
  hook: null,
});

const visualQaOverride = {
  selectedDate: new Date('2026-06-01T12:00:00'),
  currentMonth: new Date('2026-06-01T12:00:00'),
  isEditMode: true,
  selectedDiary: { id: 909 },
  availableGames: [],
  diaryEntries: [],
} as unknown as DiaryViewVisualQaStateOverride;

const DiaryViewProbe = () => {
  const fixture = globalThis.__diaryViewSessionFixture!;
  fixture.hook = useDiaryView(
    undefined,
    fixture.visualQaStateOverride as DiaryViewVisualQaStateOverride | undefined,
  );
  useLayoutEffect(() => {
    if (fixture.scope.viewerId !== fixture.captureSaveForViewerId) return;
    fixture.captureSaveForViewerId = null;
    fixture.transitionSaveCompletion = fixture.hook!.handleSaveDiary();
  }, [fixture.scope.sessionEpoch, fixture.scope.viewerId]);
  fixture.renderSnapshots.push({
    viewerId: fixture.scope.viewerId,
    memo: fixture.hook.diaryForm.memo,
    hasAchievement: fixture.hook.currentAchievement !== null,
  });
  return null;
};

const createRender = () => {
  const { container, cleanup } = setupFakeDom();
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  let invalidationCalls = 0;
  const originalInvalidateQueries = queryClient.invalidateQueries.bind(queryClient);
  queryClient.invalidateQueries = ((...args: Parameters<typeof queryClient.invalidateQueries>) => {
    invalidationCalls += 1;
    return originalInvalidateQueries(...args);
  }) as typeof queryClient.invalidateQueries;
  const root = createRoot(container as unknown as HTMLElement);

  return {
    queryClient,
    get invalidationCalls() {
      return invalidationCalls;
    },
    async render() {
      await act(async () => {
        root.render(createElement(QueryClientProvider, { client: queryClient }, createElement(DiaryViewProbe)));
        await new Promise<void>((resolve) => setImmediate(resolve));
      });
    },
    unmount() {
      act(() => root.unmount());
      queryClient.clear();
      cleanup();
    },
  };
};

test('stale diary save cannot use the replacement viewer form or invalidate their cache', async () => {
  const request = createDeferred<{ id: number }>();
  globalThis.__diaryViewSessionFixture = createFixture(() => request.promise);
  const render = createRender();

  try {
    await render.render();
    await act(async () => {
      globalThis.__diaryViewSessionFixture!.hook!.updateForm({
        photoFiles: [{ file: {} as File, sourceType: 'DIARY_UPLOAD' }],
      });
    });
    assert.equal(globalThis.__diaryViewSessionFixture!.hook!.diaryForm.photoFiles.length, 1);

    let completion!: Promise<unknown>;
    await act(async () => {
      completion = globalThis.__diaryViewSessionFixture!.hook!.saveMutation.mutateAsync({} as never);
      await Promise.resolve();
    });

    await act(async () => {
      const fixture = globalThis.__diaryViewSessionFixture!;
      fixture.scope = { viewerId: 202, sessionEpoch: 5 };
      fixture.listeners.forEach((listener) => listener());
      await new Promise<void>((resolve) => setImmediate(resolve));
    });

    await act(async () => {
      const fixture = globalThis.__diaryViewSessionFixture!;
      fixture.hook!.updateForm({
        photoFiles: [{ file: { name: 'viewer-b-photo.png' } as File, sourceType: 'DIARY_UPLOAD' }],
      });
      fixture.hook!.setIsEditMode(true);
    });
    assert.equal(globalThis.__diaryViewSessionFixture!.hook!.diaryForm.photoFiles.length, 1);

    request.resolve({ id: 909 });
    await act(async () => {
      await completion;
    });

    assert.equal(
      globalThis.__diaryViewSessionFixture!.saveCalls,
      1,
      'the regression must exercise a save request that started in the original viewer session',
    );
    assert.equal(
      globalThis.__diaryViewSessionFixture!.uploadCalls,
      0,
      'a completed save from the previous account must not start authenticated follow-up uploads',
    );
    assert.equal(globalThis.__diaryViewSessionFixture!.hook!.isEditMode, true);
    assert.equal(render.invalidationCalls, 0, 'a stale save must not invalidate the replacement viewer cache');
  } finally {
    render.unmount();
    delete globalThis.__diaryViewSessionFixture;
  }
});

test('seat-view candidates from a previous scope are hidden on the first new-session render', async () => {
  const fixture = createFixture(async () => ({ id: 909 }));
  fixture.scope = { viewerId: 202, sessionEpoch: 5 };
  fixture.visualQaStateOverride = {
    ...visualQaOverride,
    seatViewSelectionState: {
      open: true,
      diaryId: 909,
      candidates: [],
      selectedIds: [],
      submitting: false,
      viewerScope: { viewerId: 101, sessionEpoch: 4 },
    },
  } as never;
  globalThis.__diaryViewSessionFixture = fixture;
  const render = createRender();

  try {
    await render.render();
    assert.equal(fixture.hook!.seatViewSelectionState.open, false);
    assert.deepEqual(fixture.hook!.seatViewSelectionState.candidates, []);
  } finally {
    render.unmount();
    delete globalThis.__diaryViewSessionFixture;
  }
});

test('diary save still refreshes the active viewer after a current-session success', async () => {
  globalThis.__diaryViewSessionFixture = createFixture(async () => ({ id: 909 }));
  const render = createRender();

  try {
    await render.render();
    let completion!: Promise<unknown>;
    await act(async () => {
      completion = globalThis.__diaryViewSessionFixture!.hook!.saveMutation.mutateAsync({} as never);
      await Promise.resolve();
    });

    await act(async () => {
      await completion;
    });

    assert.equal(globalThis.__diaryViewSessionFixture!.saveCalls, 1);
    assert.equal(globalThis.__diaryViewSessionFixture!.hook!.isEditMode, false);
    assert.equal(render.invalidationCalls, 2);
  } finally {
    render.unmount();
    delete globalThis.__diaryViewSessionFixture;
  }
});

test('previous viewer diary form and achievement are hidden on the first account-switch render', async () => {
  const fixture = createFixture(async () => ({
    id: 909,
    unlockedAchievements: [{ id: 17, name: 'A account achievement' }],
  }));
  globalThis.__diaryViewSessionFixture = fixture;
  const render = createRender();

  try {
    await render.render();
    await act(async () => {
      fixture.hook!.updateForm({ memo: 'A account private diary note' });
    });

    let completion!: Promise<unknown>;
    await act(async () => {
      completion = fixture.hook!.saveMutation.mutateAsync({} as never);
      await Promise.resolve();
    });
    await act(async () => {
      await completion;
    });
    assert.equal(fixture.hook!.currentAchievement?.name, 'A account achievement');

    fixture.renderSnapshots.length = 0;
    await act(async () => {
      fixture.scope = { viewerId: 202, sessionEpoch: 5 };
      fixture.listeners.forEach((listener) => listener());
      await new Promise<void>((resolve) => setImmediate(resolve));
    });

    const replacementViewerRenders = fixture.renderSnapshots.filter(({ viewerId }) => viewerId === 202);
    assert.ok(replacementViewerRenders.length > 0);
    assert.equal(replacementViewerRenders[0].memo, '');
    assert.equal(replacementViewerRenders[0].hasAchievement, false);
  } finally {
    render.unmount();
    delete globalThis.__diaryViewSessionFixture;
  }
});

test('diary save is rejected on the first account-switch render before the form reset effect', async () => {
  const request = createDeferred<{ id: number }>();
  const fixture = createFixture(() => request.promise);
  fixture.captureSaveForViewerId = 202;
  globalThis.__diaryViewSessionFixture = fixture;
  const render = createRender();

  try {
    await render.render();
    await act(async () => {
      fixture.hook!.updateForm({
        gameId: 1,
        winningName: 'WIN',
        emojiName: '기쁨',
        memo: 'A account private diary note',
      });
    });

    await act(async () => {
      fixture.scope = { viewerId: 202, sessionEpoch: 5 };
      fixture.listeners.forEach((listener) => listener());
      await new Promise<void>((resolve) => setImmediate(resolve));
    });

    assert.equal(fixture.transitionSaveCompletion !== null, true);
    assert.equal(fixture.saveCalls, 0, 'a new viewer must not submit using the previous viewer form validation');
    request.resolve({ id: 909 });
    await act(async () => {
      await fixture.transitionSaveCompletion;
      await new Promise<void>((resolve) => setImmediate(resolve));
    });
  } finally {
    await act(async () => {
      fixture.scope = { viewerId: 303, sessionEpoch: 6 };
      fixture.listeners.forEach((listener) => listener());
      request.resolve({ id: 909 });
      await new Promise<void>((resolve) => setImmediate(resolve));
    });
    render.unmount();
    delete globalThis.__diaryViewSessionFixture;
  }
});

test('diary delete confirmation cannot start a request after the viewer changes', async () => {
  const confirmation = createDeferred<boolean>();
  const fixture = createFixture(async () => ({ id: 909 }));
  fixture.confirm = () => confirmation.promise;
  fixture.visualQaStateOverride = visualQaOverride;
  globalThis.__diaryViewSessionFixture = fixture;
  const render = createRender();

  try {
    await render.render();
    let deletion!: Promise<void>;
    await act(async () => {
      deletion = fixture.hook!.handleDeleteDiary();
      await Promise.resolve();
    });

    await act(async () => {
      fixture.scope = { viewerId: 202, sessionEpoch: 5 };
      fixture.listeners.forEach((listener) => listener());
      await new Promise<void>((resolve) => setImmediate(resolve));
    });

    confirmation.resolve(true);
    await act(async () => {
      await deletion;
      await new Promise<void>((resolve) => setImmediate(resolve));
    });

    assert.equal(fixture.deleteCalls, 0);
  } finally {
    render.unmount();
    delete globalThis.__diaryViewSessionFixture;
  }
});

test('stale diary update completion does not upload current form files or refresh the new viewer', async () => {
  const request = createDeferred<void>();
  const fixture = createFixture(async () => ({ id: 909 }));
  fixture.updateDiary = () => request.promise;
  globalThis.__diaryViewSessionFixture = fixture;
  const render = createRender();

  try {
    await render.render();
    let completion!: Promise<unknown>;
    await act(async () => {
      completion = fixture.hook!.updateMutation.mutateAsync({ id: 909, data: {} as never });
      await Promise.resolve();
    });

    await act(async () => {
      fixture.scope = { viewerId: 202, sessionEpoch: 5 };
      fixture.listeners.forEach((listener) => listener());
      await new Promise<void>((resolve) => setImmediate(resolve));
    });
    await act(async () => {
      fixture.hook!.updateForm({
        photoFiles: [{ file: { name: 'viewer-b-photo.png' } as File, sourceType: 'DIARY_UPLOAD' }],
      });
      fixture.hook!.setIsEditMode(true);
    });

    request.resolve();
    await act(async () => {
      await completion;
    });

    assert.equal(fixture.updateCalls, 1);
    assert.equal(fixture.uploadCalls, 0);
    assert.equal(fixture.hook!.isEditMode, true);
    assert.equal(render.invalidationCalls, 0);
  } finally {
    render.unmount();
    delete globalThis.__diaryViewSessionFixture;
  }
});

test('stale diary delete completion does not invalidate the replacement viewer cache', async () => {
  const request = createDeferred<void>();
  const fixture = createFixture(async () => ({ id: 909 }));
  fixture.deleteDiary = () => request.promise;
  globalThis.__diaryViewSessionFixture = fixture;
  const render = createRender();

  try {
    await render.render();
    await act(async () => {
      fixture.hook!.setIsEditMode(true);
    });
    let completion!: Promise<unknown>;
    await act(async () => {
      completion = fixture.hook!.deleteMutation.mutateAsync(909);
      await Promise.resolve();
    });

    await act(async () => {
      fixture.scope = { viewerId: 202, sessionEpoch: 5 };
      fixture.listeners.forEach((listener) => listener());
      await new Promise<void>((resolve) => setImmediate(resolve));
    });

    request.resolve();
    await act(async () => {
      await completion;
    });

    assert.equal(fixture.deleteCalls, 1);
    assert.equal(fixture.hook!.isEditMode, true);
    assert.equal(render.invalidationCalls, 0);
  } finally {
    render.unmount();
    delete globalThis.__diaryViewSessionFixture;
  }
});
