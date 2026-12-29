import assert from 'node:assert/strict';
import * as moduleApi from 'node:module';
import test from 'node:test';
import { act, createElement, useLayoutEffect } from 'react';
import { createRoot } from 'react-dom/client';
import type { useMateCreateDraft as UseMateCreateDraft } from './useMateCreateDraft';

type ModuleNextLoad = (url: string, context: unknown) => unknown;
type ModuleLoadHook = (url: string, context: unknown, nextLoad: ModuleNextLoad) => unknown;

type AuthSessionFixture = {
  userId: number | null;
  sessionEpoch: number;
};

declare global {
  // eslint-disable-next-line no-var
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined;
  // eslint-disable-next-line no-var
  var __mateCreateDraftAuthFixture: AuthSessionFixture | undefined;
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
          export const useAuthSession = () => ({
            isLoggedIn: globalThis.__mateCreateDraftAuthFixture?.userId !== null,
            isAuthLoading: false,
            userId: globalThis.__mateCreateDraftAuthFixture?.userId ?? null,
            sessionEpoch: globalThis.__mateCreateDraftAuthFixture?.sessionEpoch ?? 0,
          });
        `,
      };
    }
    return nextLoad(url, context);
  },
});

class FakeNode {
  nodeType = 1;
  nodeName = 'DIV';
  tagName = 'DIV';
  ownerDocument: unknown = null;
  childNodes: FakeNode[] = [];
  style: Record<string, string> = {};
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

const createMemoryStorage = (): Storage => {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
};

const setupFakeDom = () => {
  const originalActEnvironment = globalThis.IS_REACT_ACT_ENVIRONMENT;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  const sessionStorage = createMemoryStorage();
  const fakeWindow = Object.assign(new EventTarget(), {
    sessionStorage,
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
    sessionStorage,
    cleanup() {
      for (const key of ['window', 'document', 'HTMLElement', 'Element', 'Node'] as const) {
        const value = original[key];
        if (value === undefined) Reflect.deleteProperty(globalThis, key);
        else Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
      }
      globalThis.IS_REACT_ACT_ENVIRONMENT = originalActEnvironment;
      delete globalThis.__mateCreateDraftAuthFixture;
    },
  };
};

test('preserves in-memory ticketFile across initial mount effect when viewer scope is unchanged', async () => {
  const dom = setupFakeDom();
  try {
    globalThis.__mateCreateDraftAuthFixture = { userId: 123, sessionEpoch: 1 };
    const { useMateCreateDraft } = (await import('./useMateCreateDraft')) as {
      useMateCreateDraft: typeof UseMateCreateDraft;
    };

    const ticketFile = new File(['ticket'], 'ticket.png', { type: 'image/png' });
    // Assigned inside the render callback; the cast stops TypeScript narrowing it to null.
    let latest = null as ReturnType<typeof UseMateCreateDraft> | null;
    let uploadedBeforeEffect = false;

    function Harness() {
      const draft = useMateCreateDraft();
      latest = draft;
      useLayoutEffect(() => {
        if (!uploadedBeforeEffect) {
          uploadedBeforeEffect = true;
          draft.updateFormData({ ticketFile });
        }
      }, [draft]);
      return null;
    }

    const root = createRoot(dom.container as unknown as Element);

    await act(async () => {
      root.render(createElement(Harness));
    });

    assert.ok(latest);
    assert.equal(latest.formData.ticketFile, ticketFile);

    await act(async () => {
      root.unmount();
    });
  } finally {
    dom.cleanup();
  }
});

test('reloads viewer-scoped draft and clears previous ticketFile when viewer or sessionEpoch changes', async () => {
  const dom = setupFakeDom();
  try {
    globalThis.__mateCreateDraftAuthFixture = { userId: 123, sessionEpoch: 1 };
    const { useMateCreateDraft } = (await import('./useMateCreateDraft')) as {
      useMateCreateDraft: typeof UseMateCreateDraft;
    };

    dom.sessionStorage.setItem(
      'mate-storage:viewer:202',
      JSON.stringify({
        createStep: 4,
        formData: { description: 'Viewer B saved draft description' },
      }),
    );

    const ticketFile = new File(['ticket'], 'ticket.png', { type: 'image/png' });
    // Assigned inside the render callback; the cast stops TypeScript narrowing it to null.
    let latest = null as ReturnType<typeof UseMateCreateDraft> | null;

    function Harness() {
      latest = useMateCreateDraft();
      return null;
    }

    const root = createRoot(dom.container as unknown as Element);

    await act(async () => {
      root.render(createElement(Harness));
    });

    await act(async () => {
      latest?.updateFormData({ ticketFile, description: 'Viewer A draft description' });
    });
    assert.equal(latest?.formData.ticketFile, ticketFile);

    globalThis.__mateCreateDraftAuthFixture = { userId: 202, sessionEpoch: 2 };
    await act(async () => {
      root.render(createElement(Harness));
    });

    assert.equal(latest?.createStep, 4);
    assert.equal(latest?.formData.description, 'Viewer B saved draft description');
    assert.equal(latest?.formData.ticketFile, null);

    await act(async () => {
      root.unmount();
    });
  } finally {
    dom.cleanup();
  }
});
