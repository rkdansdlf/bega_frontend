import assert from 'node:assert/strict';
import * as moduleApi from 'node:module';
import test, { mock } from 'node:test';
import { act, createElement, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

type ModuleNextLoad = (url: string, context: unknown) => unknown;
type ModuleLoadHook = (url: string, context: unknown, nextLoad: ModuleNextLoad) => unknown;

type AdminRouteFixture = {
  session: { isAuthLoading: boolean; isLoggedIn: boolean };
  userRole: string;
  hasPersistedHint: boolean;
  path: string;
  search: string;
  fetchCalls: number;
  outletRenders: number;
  navigations: string[];
  listeners: Set<() => void>;
  fetchProfileAndAuthenticate: () => Promise<boolean>;
};

declare global {
  // eslint-disable-next-line no-var
  var __adminRouteFixture: AdminRouteFixture | undefined;
  // eslint-disable-next-line no-var
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined;
}

const { registerHooks } = moduleApi as unknown as {
  registerHooks: (hooks: { load: ModuleLoadHook }) => void;
};

registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith('/src/store/authStore.ts')) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          import { useSyncExternalStore } from 'react';
          export const isAdminRole = (role) => role === 'ROLE_ADMIN' || role === 'ROLE_SUPER_ADMIN';
          export const useAuthSession = () => useSyncExternalStore(
            (listener) => {
              globalThis.__adminRouteFixture.listeners.add(listener);
              return () => globalThis.__adminRouteFixture.listeners.delete(listener);
            },
            () => globalThis.__adminRouteFixture.session,
          );
          export const useAuthProfileSnapshot = () => ({ userRole: globalThis.__adminRouteFixture.userRole });
          export const useAuthProfileActions = () => ({
            fetchProfileAndAuthenticate: globalThis.__adminRouteFixture.fetchProfileAndAuthenticate,
          });
        `,
      };
    }
    if (url.endsWith('/src/utils/authBootstrap.ts')) {
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export const hasPersistedAuthBootstrapHint = () => globalThis.__adminRouteFixture.hasPersistedHint;',
      };
    }
    if (url.endsWith('/src/components/common/LoadingSpinner.tsx')) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          import { createElement } from 'react';
          export default function LoadingSpinner({ message }) {
            return createElement('div', { 'data-testid': 'admin-route-spinner' }, message);
          }
        `,
      };
    }
    if (url.includes('/node_modules/react-router-dom/') || url.includes('/node_modules/react-router/')) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          import { useEffect } from 'react';
          export const useLocation = () => ({
            pathname: globalThis.__adminRouteFixture.path,
            search: globalThis.__adminRouteFixture.search,
            hash: '',
          });
          // Like the real <Navigate>, navigate in an effect keyed on the target, not once per render.
          export const Navigate = ({ to }) => {
            useEffect(() => {
              globalThis.__adminRouteFixture.navigations.push(to);
            }, [to]);
            return null;
          };
          export const Outlet = () => {
            globalThis.__adminRouteFixture.outletRenders += 1;
            return null;
          };
        `,
      };
    }
    return nextLoad(url, context);
  },
});

const { default: AdminRoute, ADMIN_BOOTSTRAP_TIMEOUT_MS } = await import('./AdminRoute');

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
      delete globalThis.__adminRouteFixture;
    },
  };
};

const createFixture = (fetchResult: Promise<boolean>): AdminRouteFixture => ({
  session: { isAuthLoading: false, isLoggedIn: false },
  userRole: 'ROLE_ADMIN',
  hasPersistedHint: true,
  path: '/admin',
  search: '?tab=users',
  fetchCalls: 0,
  outletRenders: 0,
  navigations: [],
  listeners: new Set(),
  fetchProfileAndAuthenticate: () => {
    globalThis.__adminRouteFixture!.fetchCalls += 1;
    return fetchResult;
  },
});

const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
};

test('admin route starts persisted-session bootstrap only once under React StrictMode', async () => {
  globalThis.__adminRouteFixture = createFixture(new Promise<boolean>(() => {}));
  const { container, cleanup } = setupFakeDom();
  const root = createRoot(container as unknown as HTMLElement);

  try {
    await act(async () => {
      root.render(createElement(StrictMode, null, createElement(AdminRoute)));
      await new Promise<void>((resolve) => setImmediate(resolve));
    });

    assert.equal(globalThis.__adminRouteFixture.fetchCalls, 1);
    assert.deepEqual(globalThis.__adminRouteFixture.navigations, []);
  } finally {
    act(() => root.unmount());
    cleanup();
  }
});

test('admin route reveals the protected outlet after session bootstrap succeeds', async () => {
  const request = deferred<boolean>();
  const fixture = createFixture(request.promise);
  fixture.fetchProfileAndAuthenticate = () => {
    fixture.fetchCalls += 1;
    return request.promise.then((isAuthenticated) => {
      fixture.session = { ...fixture.session, isLoggedIn: isAuthenticated };
      fixture.listeners.forEach((listener) => listener());
      return isAuthenticated;
    });
  };
  globalThis.__adminRouteFixture = fixture;
  const { container, cleanup } = setupFakeDom();
  const root = createRoot(container as unknown as HTMLElement);

  try {
    await act(async () => {
      root.render(createElement(AdminRoute));
      await new Promise<void>((resolve) => setImmediate(resolve));
    });

    assert.equal(fixture.fetchCalls, 1);
    assert.equal(fixture.outletRenders, 0, 'protected content stays hidden while bootstrap is pending');

    request.resolve(true);
    await act(async () => {
      await request.promise;
    });

    assert.ok(fixture.outletRenders > 0, 'protected outlet is shown after the auth store becomes authenticated');
    assert.deepEqual(fixture.navigations, []);
  } finally {
    act(() => root.unmount());
    cleanup();
  }
});

test('admin route redirects after persisted-session bootstrap returns unauthenticated', async () => {
  globalThis.__adminRouteFixture = createFixture(Promise.resolve(false));
  const { container, cleanup } = setupFakeDom();
  const root = createRoot(container as unknown as HTMLElement);

  try {
    await act(async () => {
      root.render(createElement(AdminRoute));
      await new Promise<void>((resolve) => setImmediate(resolve));
    });

    assert.equal(globalThis.__adminRouteFixture.fetchCalls, 1);
    assert.deepEqual(globalThis.__adminRouteFixture.navigations, ['/login?redirect=%2Fadmin%3Ftab%3Dusers']);
  } finally {
    act(() => root.unmount());
    cleanup();
  }
});

test('admin route denies a regular user after persisted-session bootstrap succeeds', async () => {
  const request = deferred<boolean>();
  const fixture = createFixture(request.promise);
  fixture.userRole = '';
  fixture.fetchProfileAndAuthenticate = () => {
    fixture.fetchCalls += 1;
    return request.promise.then((isAuthenticated) => {
      fixture.userRole = 'ROLE_USER';
      fixture.session = { ...fixture.session, isLoggedIn: isAuthenticated };
      fixture.listeners.forEach((listener) => listener());
      return isAuthenticated;
    });
  };
  globalThis.__adminRouteFixture = fixture;
  const { container, cleanup } = setupFakeDom();
  const root = createRoot(container as unknown as HTMLElement);

  try {
    await act(async () => {
      root.render(createElement(AdminRoute));
      await new Promise<void>((resolve) => setImmediate(resolve));
    });
    assert.equal(fixture.outletRenders, 0, 'protected content stays hidden during bootstrap');

    request.resolve(true);
    await act(async () => {
      await request.promise;
    });

    assert.equal(fixture.outletRenders, 0, 'a regular user never sees the admin outlet');
    assert.deepEqual(fixture.navigations, ['/']);
  } finally {
    act(() => root.unmount());
    cleanup();
  }
});

test('admin route settles to done (no spinner) when bootstrap succeeds but the store stays logged out', async () => {
  const request = deferred<boolean>();
  const fixture = createFixture(request.promise);
  globalThis.__adminRouteFixture = fixture;
  const { container, cleanup } = setupFakeDom();
  const root = createRoot(container as unknown as HTMLElement);

  try {
    await act(async () => {
      root.render(createElement(AdminRoute));
      await new Promise<void>((resolve) => setImmediate(resolve));
    });
    assert.deepEqual(fixture.navigations, [], 'spinner (no redirect) while the request is pending');

    // Success is reported but the session never flips to logged in: the attempt must still be 'done',
    // so the route falls through to the login redirect instead of spinning forever.
    request.resolve(true);
    await act(async () => {
      await request.promise;
    });

    assert.equal(fixture.fetchCalls, 1);
    assert.equal(fixture.outletRenders, 0);
    assert.deepEqual(fixture.navigations, ['/login?redirect=%2Fadmin%3Ftab%3Dusers']);
  } finally {
    act(() => root.unmount());
    cleanup();
  }
});

test('admin route stops spinning and redirects when bootstrap hangs past the timeout', async () => {
  const fixture = createFixture(new Promise<boolean>(() => {}));
  globalThis.__adminRouteFixture = fixture;
  const { container, cleanup } = setupFakeDom();
  const root = createRoot(container as unknown as HTMLElement);
  mock.timers.enable({ apis: ['setTimeout'] });

  try {
    await act(async () => {
      root.render(createElement(StrictMode, null, createElement(AdminRoute)));
      await new Promise<void>((resolve) => setImmediate(resolve));
    });
    assert.equal(fixture.fetchCalls, 1);
    assert.deepEqual(fixture.navigations, []);

    await act(async () => {
      mock.timers.tick(ADMIN_BOOTSTRAP_TIMEOUT_MS - 1);
    });
    assert.deepEqual(fixture.navigations, [], 'still pending just before the timeout');

    await act(async () => {
      mock.timers.tick(1);
    });
    assert.equal(fixture.fetchCalls, 1, 'timeout does not restart bootstrap');
    assert.equal(fixture.outletRenders, 0);
    assert.deepEqual(fixture.navigations.at(-1), '/login?redirect=%2Fadmin%3Ftab%3Dusers');
  } finally {
    mock.timers.reset();
    act(() => root.unmount());
    cleanup();
  }
});

test('admin route clears the bootstrap timeout on unmount', async () => {
  const fixture = createFixture(new Promise<boolean>(() => {}));
  globalThis.__adminRouteFixture = fixture;
  const { container, cleanup } = setupFakeDom();
  const root = createRoot(container as unknown as HTMLElement);
  mock.timers.enable({ apis: ['setTimeout'] });

  try {
    await act(async () => {
      root.render(createElement(AdminRoute));
      await new Promise<void>((resolve) => setImmediate(resolve));
    });
    act(() => root.unmount());
    // A leaked timer would setState on the unmounted tree / navigate; nothing may happen.
    mock.timers.tick(ADMIN_BOOTSTRAP_TIMEOUT_MS * 2);
    assert.deepEqual(fixture.navigations, []);
  } finally {
    mock.timers.reset();
    cleanup();
  }
});
