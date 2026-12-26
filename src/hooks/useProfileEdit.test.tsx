import assert from 'node:assert/strict';
import * as moduleApi from 'node:module';
import test from 'node:test';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

type ModuleNextLoad = (url: string, context: unknown) => unknown;
type ModuleLoadHook = (url: string, context: unknown, nextLoad: ModuleNextLoad) => unknown;

const { registerHooks } = moduleApi as unknown as {
  registerHooks: (hooks: { load: ModuleLoadHook }) => void;
};

type ProfileEditFixture = {
  viewer: Record<string, unknown> | null;
  profilePatches: Array<Record<string, unknown>>;
  updateCalls: number;
  profileSyncCalls: number;
  successToasts: number;
  saveCallbacks: number;
  updateProfile: (data: unknown) => Promise<unknown>;
  fetchProfileAndAuthenticate: () => Promise<boolean>;
};

declare global {
  // eslint-disable-next-line no-var
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined;
  // eslint-disable-next-line no-var
  var __profileEditFixture: ProfileEditFixture | undefined;
}

registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith('/src/api/profile.ts')) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          export const updateProfile = (data) => globalThis.__profileEditFixture.updateProfile(data);
          export const uploadProfileImage = async () => ({ storagePath: 'unused' });
          export const checkNicknameAvailability = async () => ({ available: true });
        `,
      };
    }
    if (url.endsWith('/src/store/authStore.ts')) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          export const useAuthProfileSnapshot = () => globalThis.__profileEditFixture.viewer;
          export const useAuthStore = {
            getState: () => ({
              user: globalThis.__profileEditFixture.viewer
                ? { id: globalThis.__profileEditFixture.viewer.userId }
                : null,
            }),
          };
          export const useAuthProfileActions = () => ({
            setUserProfile: (profile) => {
              const fixture = globalThis.__profileEditFixture;
              fixture.profilePatches.push(profile);
              fixture.viewer = fixture.viewer ? { ...fixture.viewer, ...profile } : null;
            },
            fetchProfileAndAuthenticate: () => globalThis.__profileEditFixture.fetchProfileAndAuthenticate(),
          });
        `,
      };
    }
    if (url.endsWith('/src/hooks/profileQueryKeys.ts')) {
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export const invalidatePublicProfileQuery = async () => {};',
      };
    }
    if (url.endsWith('/src/utils/errorUtils.ts')) {
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export const getApiErrorMessage = (_error, fallback) => fallback;',
      };
    }
    if (url.includes('sonner')) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `export const toast = {
          success() { globalThis.__profileEditFixture.successToasts += 1; },
          error() {},
        };`,
      };
    }
    return nextLoad(url, context);
  },
});

const { useProfileEdit } = await import('./useProfileEdit');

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
    actEnvironment: originalActEnvironment,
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
      globalThis.IS_REACT_ACT_ENVIRONMENT = original.actEnvironment;
      delete globalThis.__profileEditFixture;
    },
  };
};

const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
};

test('late profile save from a previous viewer does not overwrite the newly authenticated profile', async () => {
  const request = deferred<{
    success: boolean;
    data: { name: string; profileImageUrl: string | null; favoriteTeam: string | null; bio: string | null };
  }>();
  const viewerA = {
    userId: 41,
    userEmail: 'a@example.invalid',
    userName: 'Viewer A',
    userHandle: 'viewer-a',
    userFavoriteTeam: null,
    userProfileImageUrl: null,
    userRole: 'ROLE_USER',
    userBio: null,
    userCheerPoints: 0,
  };
  const viewerB = {
    userId: 42,
    userEmail: 'b@example.invalid',
    userName: 'Viewer B',
    userHandle: 'viewer-b',
    userFavoriteTeam: null,
    userProfileImageUrl: null,
    userRole: 'ROLE_USER',
    userBio: null,
    userCheerPoints: 0,
  };
  globalThis.__profileEditFixture = {
    viewer: viewerA,
    profilePatches: [],
    updateCalls: 0,
    profileSyncCalls: 0,
    successToasts: 0,
    saveCallbacks: 0,
    updateProfile: async () => {
      globalThis.__profileEditFixture!.updateCalls += 1;
      return request.promise;
    },
    fetchProfileAndAuthenticate: async () => {
      globalThis.__profileEditFixture!.profileSyncCalls += 1;
      return false;
    },
  };

  const { container, cleanup } = setupFakeDom();
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  let hookValue: ReturnType<typeof useProfileEdit> | null = null;
  let root: ReturnType<typeof createRoot> | null = null;
  let savePromise: Promise<void> | null = null;

  function Probe() {
    hookValue = useProfileEdit({
      initialProfileImage: null,
      initialName: 'Viewer A',
      initialEmail: 'a@example.invalid',
      initialFavoriteTeam: '없음',
      onCancel() {},
      onSave() {},
    });
    return null;
  }

  try {
    root = createRoot(container as unknown as HTMLElement);
    act(() => {
      root!.render(createElement(QueryClientProvider, { client: queryClient }, createElement(Probe)));
    });

    await act(async () => {
      savePromise = hookValue!.handleSave();
      await new Promise<void>((resolve) => setImmediate(resolve));
    });
    assert.equal(globalThis.__profileEditFixture.updateCalls, 1, 'viewer A profile update must be in flight');
    assert.equal(globalThis.__profileEditFixture.profilePatches.length, 0);

    // Cross-tab auth sync clears A and the protected route unmounts the editor before B is loaded.
    globalThis.__profileEditFixture.viewer = null;
    act(() => {
      root!.unmount();
    });
    root = null;
    globalThis.__profileEditFixture.viewer = viewerB;

    request.resolve({
      success: true,
      data: {
        name: 'Viewer A Updated',
        profileImageUrl: null,
        favoriteTeam: null,
        bio: null,
      },
    });
    await act(async () => {
      await savePromise;
    });

    assert.equal(globalThis.__profileEditFixture.viewer?.userId, 42);
    assert.equal(globalThis.__profileEditFixture.viewer?.userEmail, 'b@example.invalid');
    assert.equal(globalThis.__profileEditFixture.viewer?.userName, 'Viewer B');
    assert.equal(globalThis.__profileEditFixture.profilePatches.length, 0, 'an unmounted mutation must not patch viewer B');
  } finally {
    if (root) act(() => root!.unmount());
    queryClient.clear();
    cleanup();
  }
});

test('profile save that resumes after viewer switch does not notify or finish the new viewer page', async () => {
  const request = deferred<{
    success: boolean;
    data: { name: string; profileImageUrl: string | null; favoriteTeam: string | null; bio: string | null };
  }>();
  const profileSync = deferred<boolean>();
  const viewerA = {
    userId: 51,
    userEmail: 'a@example.invalid',
    userName: 'Viewer A',
    userHandle: 'viewer-a',
    userFavoriteTeam: null,
    userProfileImageUrl: null,
    userRole: 'ROLE_USER',
    userBio: null,
    userCheerPoints: 0,
  };
  const viewerB = {
    userId: 52,
    userEmail: 'b@example.invalid',
    userName: 'Viewer B',
    userHandle: 'viewer-b',
    userFavoriteTeam: null,
    userProfileImageUrl: null,
    userRole: 'ROLE_USER',
    userBio: null,
    userCheerPoints: 0,
  };
  globalThis.__profileEditFixture = {
    viewer: viewerA,
    profilePatches: [],
    updateCalls: 0,
    profileSyncCalls: 0,
    successToasts: 0,
    saveCallbacks: 0,
    updateProfile: async () => {
      globalThis.__profileEditFixture!.updateCalls += 1;
      return request.promise;
    },
    fetchProfileAndAuthenticate: () => {
      globalThis.__profileEditFixture!.profileSyncCalls += 1;
      return profileSync.promise;
    },
  };

  const { container, cleanup } = setupFakeDom();
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  let hookValue: ReturnType<typeof useProfileEdit> | null = null;
  let root: ReturnType<typeof createRoot> | null = null;
  let savePromise: Promise<void> | null = null;
  let saveResolved = false;

  function Probe() {
    hookValue = useProfileEdit({
      initialProfileImage: null,
      initialName: 'Viewer A',
      initialEmail: 'a@example.invalid',
      initialFavoriteTeam: '없음',
      onCancel() {},
      onSave() {
        globalThis.__profileEditFixture!.saveCallbacks += 1;
      },
    });
    return null;
  }

  try {
    root = createRoot(container as unknown as HTMLElement);
    act(() => {
      root!.render(createElement(QueryClientProvider, { client: queryClient }, createElement(Probe)));
    });

    await act(async () => {
      savePromise = hookValue!.handleSave();
      await new Promise<void>((resolve) => setImmediate(resolve));
    });
    assert.equal(globalThis.__profileEditFixture.updateCalls, 1);

    await act(async () => {
      request.resolve({
        success: true,
        data: {
          name: 'Viewer A Updated',
          profileImageUrl: null,
          favoriteTeam: null,
          bio: null,
        },
      });
      await new Promise<void>((resolve) => setImmediate(resolve));
    });
    assert.equal(globalThis.__profileEditFixture.profileSyncCalls, 1);
    savePromise!.then(() => { saveResolved = true; });
    assert.equal(saveResolved, false, 'save remains pending while profile revalidation is unresolved');

    globalThis.__profileEditFixture.viewer = null;
    act(() => {
      root!.unmount();
    });
    root = null;
    globalThis.__profileEditFixture.viewer = viewerB;

    await act(async () => {
      profileSync.resolve(false);
      await savePromise;
    });

    assert.equal(globalThis.__profileEditFixture.viewer?.userId, 52);
    assert.equal(globalThis.__profileEditFixture.viewer?.userEmail, 'b@example.invalid');
    assert.equal(globalThis.__profileEditFixture.viewer?.userName, 'Viewer B');
    assert.equal(globalThis.__profileEditFixture.successToasts, 0);
    assert.equal(globalThis.__profileEditFixture.saveCallbacks, 0);
  } finally {
    if (root) act(() => root!.unmount());
    queryClient.clear();
    cleanup();
  }
});

test('handleFavoriteTeamApplied updates editingFavoriteTeam and profile caches without closing team test dialog', async () => {
  globalThis.__profileEditFixture = {
    viewer: {
      userId: 61,
      userEmail: 'fan@example.invalid',
      userName: 'Fan',
      userHandle: 'fan-handle',
      userFavoriteTeam: '없음',
      userProfileImageUrl: null,
      userRole: 'ROLE_USER',
      userBio: null,
      userCheerPoints: 10,
    },
    profilePatches: [],
    updateCalls: 0,
    profileSyncCalls: 0,
    successToasts: 0,
    saveCallbacks: 0,
    updateProfile: async () => ({ success: true, data: {} }),
    fetchProfileAndAuthenticate: async () => true,
  };

  const { container, cleanup } = setupFakeDom();
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  queryClient.setQueryData(['userProfile'], {
    id: 61,
    email: 'fan@example.invalid',
    name: 'Fan',
    handle: 'fan-handle',
    favoriteTeam: null,
    profileImageUrl: null,
    role: 'ROLE_USER',
    bio: null,
    cheerPoints: 10,
  });
  queryClient.setQueryData(['userProfile', 61], {
    id: 61,
    email: 'fan@example.invalid',
    name: 'Fan',
    handle: 'fan-handle',
    favoriteTeam: null,
    profileImageUrl: null,
    role: 'ROLE_USER',
    bio: null,
    cheerPoints: 10,
  });

  let hookValue: ReturnType<typeof useProfileEdit> | null = null;
  let root: ReturnType<typeof createRoot> | null = null;

  function Probe() {
    hookValue = useProfileEdit({
      initialProfileImage: null,
      initialName: 'Fan',
      initialEmail: 'fan@example.invalid',
      initialFavoriteTeam: '없음',
      onCancel() {},
      onSave() {},
    });
    return null;
  }

  try {
    root = createRoot(container as unknown as HTMLElement);
    act(() => {
      root!.render(createElement(QueryClientProvider, { client: queryClient }, createElement(Probe)));
    });

    act(() => {
      hookValue!.setShowTeamTest(true);
    });
    assert.equal(hookValue!.showTeamTest, true);

    act(() => {
      hookValue!.handleFavoriteTeamApplied('LG');
    });

    assert.equal(hookValue!.editingFavoriteTeam, 'LG');
    assert.equal(hookValue!.showTeamTest, true);
    assert.equal(
      (queryClient.getQueryData(['userProfile']) as { favoriteTeam?: string | null } | undefined)?.favoriteTeam,
      'LG',
    );
    assert.equal(
      (queryClient.getQueryData(['userProfile', 61]) as { favoriteTeam?: string | null } | undefined)?.favoriteTeam,
      'LG',
    );
  } finally {
    if (root) act(() => root!.unmount());
    queryClient.clear();
    cleanup();
  }
});
