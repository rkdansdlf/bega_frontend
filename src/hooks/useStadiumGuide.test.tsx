import assert from 'node:assert/strict';
import * as moduleApi from 'node:module';
import test from 'node:test';
import { createElement, act } from 'react';
import { createRoot } from 'react-dom/client';
import type { CategoryType, Place, Stadium } from '../types/stadium';

type ModuleNextLoad = (url: string, context: unknown) => unknown;
type ModuleLoadHook = (url: string, context: unknown, nextLoad: ModuleNextLoad) => unknown;

const { registerHooks } = moduleApi as unknown as {
  registerHooks: (hooks: { load: ModuleLoadHook }) => void;
};

type MockKakaoMap = {
  loadKakaoMapScript: (
    onLoad?: () => void,
    onError?: (message?: string, reason?: string) => void,
  ) => void;
  searchNearbyPlaces: (
    keyword: string,
    category: CategoryType,
    stadium: Stadium,
    map: unknown,
    onSuccess: (places: Place[]) => void,
    onError: (message?: string) => void,
  ) => void;
  updateMapMarkers: () => void;
};

type MockQueryResult = {
  data?: unknown;
  error?: unknown;
  isPending: boolean;
  isError: boolean;
  isSuccess: boolean;
};

type StadiumGuideProbeValue = {
  selectedStadium: Stadium | null;
  setSelectedCategory: (category: CategoryType) => void;
  handleStadiumChange: (stadiumId: string) => void;
  places: Place[];
  nearbyStatus: string;
  nearbyError: string | null;
  retryPlaces: () => void;
};

declare global {
  // eslint-disable-next-line no-var
  var __mockKakaoMap: MockKakaoMap | undefined;
  // eslint-disable-next-line no-var
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined;
  // eslint-disable-next-line no-var
  var __mockStadiumGuideQueries: { stadiums: MockQueryResult; places: MockQueryResult } | undefined;
}

let currentHookValue: StadiumGuideProbeValue | null = null;

registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith('.png') || url.endsWith('.webp')) {
      return { format: 'module', shortCircuit: true, source: 'export default "/test.png";' };
    }
    if (url.endsWith('.css')) {
      return { format: 'module', shortCircuit: true, source: 'export default {};' };
    }
    if (url.endsWith('/src/utils/constants.ts')) {
      return {
        format: 'module',
        shortCircuit: true,
        source:
          'export const KAKAO_API_KEY = "test-key"; export const MAP_CONFIG = { DEFAULT_LEVEL: 3 }; export const THEME_COLORS = {}; export const CATEGORY_CONFIGS = {};',
      };
    }
    if (url.includes('react-router-dom')) {
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export const useNavigate = () => () => {}; export const useParams = () => ({});',
      };
    }
    if (url.includes('@tanstack/react-query')) {
      return {
        format: 'module',
        shortCircuit: true,
        source:
          'const STABLE = { data: undefined, isPending: false, isError: false, isSuccess: false }; export const useQuery = (options) => { const mocks = globalThis.__mockStadiumGuideQueries; if (!mocks) return STABLE; return options.queryKey?.[1] === "stadiums" ? mocks.stadiums : mocks.places; };',
      };
    }
    if (url.endsWith('/src/hooks/useKakaoMap.ts')) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          const STABLE_MAP = {
            mapContainer: { current: {} },
            map: {},
            markersRef: { current: [] },
            infowindowsRef: { current: [] },
            clearMarkers: () => {},
            initializeMap: () => {},
          };
          export const useKakaoMap = () => STABLE_MAP;
        `,
      };
    }
    if (url.endsWith('/src/utils/kakaoMap.ts')) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          export const loadKakaoMapScript = (...args) => globalThis.__mockKakaoMap?.loadKakaoMapScript(...args);
          export const searchNearbyPlaces = (...args) => globalThis.__mockKakaoMap?.searchNearbyPlaces(...args);
          export const updateMapMarkers = (...args) => globalThis.__mockKakaoMap?.updateMapMarkers(...args);
        `,
      };
    }
    return nextLoad(url, context);
  },
});

const { useStadiumGuide } = await import('./useStadiumGuide');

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
    const idx = this.childNodes.indexOf(child);
    if (idx >= 0) this.childNodes.splice(idx, 1);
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
  const originalGlobals = {
    window: globalThis.window,
    document: globalThis.document,
    IS_REACT_ACT_ENVIRONMENT: globalThis.IS_REACT_ACT_ENVIRONMENT,
    HTMLIFrameElement: globalThis.HTMLIFrameElement,
    HTMLElement: globalThis.HTMLElement,
    Element: globalThis.Element,
    Node: globalThis.Node,
  };
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;

  const windowTarget = new EventTarget();
  const fakeWindow = Object.assign(windowTarget, {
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
    createElement(tag: string) {
      const el = new FakeNode();
      el.nodeName = tag.toUpperCase();
      el.tagName = tag.toUpperCase();
      el.ownerDocument = fakeDocument;
      return el;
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

  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    writable: true,
    value: fakeWindow,
  });
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    writable: true,
    value: fakeDocument,
  });
  Object.defineProperty(globalThis, 'HTMLIFrameElement', {
    configurable: true,
    writable: true,
    value: fakeWindow.HTMLIFrameElement,
  });
  Object.defineProperty(globalThis, 'HTMLElement', {
    configurable: true,
    writable: true,
    value: FakeNode,
  });
  Object.defineProperty(globalThis, 'Element', {
    configurable: true,
    writable: true,
    value: FakeNode,
  });
  Object.defineProperty(globalThis, 'Node', {
    configurable: true,
    writable: true,
    value: FakeNode,
  });

  const cleanup = () => {
    for (const key of Object.keys(originalGlobals) as Array<keyof typeof originalGlobals>) {
      const value = originalGlobals[key];
      if (value === undefined) {
        Reflect.deleteProperty(globalThis, key);
      } else {
        Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
      }
    }
    currentHookValue = null;
    delete globalThis.__mockKakaoMap;
    delete globalThis.__mockStadiumGuideQueries;
  };

  return { container, fakeWindow, cleanup };
};

function Probe() {
  currentHookValue = useStadiumGuide();
  return null;
}

const getCurrentHookValue = () => {
  assert.ok(currentHookValue, 'hook has rendered');
  return currentHookValue;
};

test('useStadiumGuide: offline 실패 시 online 이벤트로 재시도하고, 성공 후 리스너를 정리한다', () => {
  const { container, fakeWindow, cleanup } = setupFakeDom();
  let root: ReturnType<typeof createRoot> | null = null;

  try {
    let loadCalls = 0;
    globalThis.__mockKakaoMap = {
      loadKakaoMapScript(onLoad, onError) {
        loadCalls += 1;
        if (loadCalls === 1) {
          // 첫 시도는 오프라인으로 실패
          onError?.('네트워크 연결 끊김', 'offline');
        } else {
          // 재시도는 성공
          onLoad?.();
        }
      },
      searchNearbyPlaces() {},
      updateMapMarkers() {},
    };

    root = createRoot(container as unknown as HTMLElement);
    act(() => {
      root?.render(createElement(Probe));
    });

    assert.equal(loadCalls, 1, '컴포넌트 마운트 시 카카오맵 스크립트를 1회 요청해야 한다');

    // (a) dispatching 'online' calls the SDK loader exactly once more
    act(() => {
      fakeWindow.dispatchEvent(new Event('online'));
    });

    assert.equal(loadCalls, 2, 'online 이벤트 발생 시 SDK 로더가 정확히 1회 더 호출되어야 한다');

    // (b) after that retry succeeds, the 'online' listener is removed, so another 'online' event does not trigger another load
    act(() => {
      fakeWindow.dispatchEvent(new Event('online'));
    });

    assert.equal(
      loadCalls,
      2,
      '재시도 성공 후에는 online 리스너가 제거되어 추가 online 이벤트가 발생해도 SDK 로드를 호출하지 않아야 한다',
    );

  } finally {
    if (root) act(() => root?.unmount());
    cleanup();
  }
});

test('useStadiumGuide ignores nearby-search results after stadium selection changes', () => {
  const { container, cleanup } = setupFakeDom();
  let root: ReturnType<typeof createRoot> | null = null;
  const stadiums: Stadium[] = [
    { stadiumId: 'JAMSIL', stadiumName: 'Stadium A', lat: 37.5, lng: 127.0 },
    { stadiumId: 'SAJIK', stadiumName: 'Stadium B', lat: 35.2, lng: 129.1 },
  ];
  const searches: Array<{
    stadiumId: string;
    onSuccess: (places: Place[]) => void;
  }> = [];
  globalThis.__mockStadiumGuideQueries = {
    stadiums: { data: stadiums, isPending: false, isError: false, isSuccess: true },
    places: { data: undefined, isPending: false, isError: false, isSuccess: false },
  };
  globalThis.__mockKakaoMap = {
    loadKakaoMapScript(onLoad) {
      onLoad?.();
    },
    searchNearbyPlaces(_keyword, _category, stadium, _map, onSuccess) {
      searches.push({ stadiumId: stadium.stadiumId, onSuccess });
    },
    updateMapMarkers() {},
  };

  try {
    root = createRoot(container as unknown as HTMLElement);
    act(() => {
      root?.render(createElement(Probe));
    });

    act(() => {
      getCurrentHookValue().setSelectedCategory('store');
    });
    assert.equal(searches.length, 1);
    assert.equal(searches[0].stadiumId, 'JAMSIL');

    act(() => {
      getCurrentHookValue().handleStadiumChange('SAJIK');
    });
    assert.equal(searches.length, 2);
    assert.equal(searches[1].stadiumId, 'SAJIK');

    const place = (id: number, stadiumName: string, name: string): Place => ({
      id,
      stadiumName,
      category: 'store',
      name,
      lat: 35.2,
      lng: 129.1,
      rating: null,
    });

    act(() => {
      searches[1].onSuccess([place(2, 'Stadium B', 'Current result')]);
    });
    assert.equal(getCurrentHookValue().places[0]?.name, 'Current result');

    act(() => {
      searches[0].onSuccess([place(1, 'Stadium A', 'Stale result')]);
    });
    assert.equal(getCurrentHookValue().places[0]?.name, 'Current result');

  } finally {
    if (root) act(() => root?.unmount());
    cleanup();
  }
});

test('useStadiumGuide ignores stale success and error callbacks across A-B-A and duplicate searches', () => {
  const { container, cleanup } = setupFakeDom();
  let root: ReturnType<typeof createRoot> | null = null;
  const stadiums: Stadium[] = [
    { stadiumId: 'JAMSIL', stadiumName: 'Stadium A', lat: 37.5, lng: 127.0 },
    { stadiumId: 'SAJIK', stadiumName: 'Stadium B', lat: 35.2, lng: 129.1 },
  ];
  const searches: Array<{
    stadiumId: string;
    onSuccess: (places: Place[]) => void;
    onError: (message?: string) => void;
  }> = [];
  globalThis.__mockStadiumGuideQueries = {
    stadiums: { data: stadiums, isPending: false, isError: false, isSuccess: true },
    places: { data: undefined, isPending: false, isError: false, isSuccess: false },
  };
  globalThis.__mockKakaoMap = {
    loadKakaoMapScript(onLoad) {
      onLoad?.();
    },
    searchNearbyPlaces(_keyword, _category, stadium, _map, onSuccess, onError) {
      searches.push({ stadiumId: stadium.stadiumId, onSuccess, onError });
    },
    updateMapMarkers() {},
  };

  try {
    root = createRoot(container as unknown as HTMLElement);
    act(() => root?.render(createElement(Probe)));

    act(() => getCurrentHookValue().setSelectedCategory('store'));
    act(() => getCurrentHookValue().handleStadiumChange('SAJIK'));
    act(() => getCurrentHookValue().handleStadiumChange('JAMSIL'));
    assert.deepEqual(searches.map(({ stadiumId }) => stadiumId), ['JAMSIL', 'SAJIK', 'JAMSIL']);

    const makePlace = (name: string): Place => ({
      id: name.length,
      stadiumName: 'Stadium A',
      category: 'store',
      name,
      lat: 37.5,
      lng: 127.0,
      rating: null,
    });
    act(() => searches[2].onSuccess([makePlace('first A result')]));
    assert.equal(getCurrentHookValue().nearbyStatus, 'success');

    act(() => getCurrentHookValue().retryPlaces());
    assert.equal(searches.length, 4, 'retry starts a duplicate search for the same stadium');
    act(() => searches[3].onSuccess([makePlace('latest A result')]));

    const originalConsoleError = console.error;
    const loggedErrors: unknown[][] = [];
    console.error = (...args: unknown[]) => loggedErrors.push(args);
    try {
      act(() => searches[0].onSuccess([makePlace('stale A result')]));
      act(() => searches[1].onError('stale stadium B error'));
      act(() => searches[2].onError('stale duplicate A error'));
    } finally {
      console.error = originalConsoleError;
    }

    assert.equal(getCurrentHookValue().places[0]?.name, 'latest A result');
    assert.equal(getCurrentHookValue().nearbyStatus, 'success');
    assert.equal(getCurrentHookValue().nearbyError, null);
    assert.deepEqual(loggedErrors, [], 'stale errors do not leak into the current request state');

  } finally {
    if (root) act(() => root?.unmount());
    cleanup();
  }
});

test('useStadiumGuide ignores a nearby-search error callback after unmount', () => {
  const { container, cleanup } = setupFakeDom();
  let root: ReturnType<typeof createRoot> | null = null;
  const stadiums: Stadium[] = [
    { stadiumId: 'JAMSIL', stadiumName: 'Stadium A', lat: 37.5, lng: 127.0 },
  ];
  const searches: Array<{ onError: (message?: string) => void }> = [];
  globalThis.__mockStadiumGuideQueries = {
    stadiums: { data: stadiums, isPending: false, isError: false, isSuccess: true },
    places: { data: undefined, isPending: false, isError: false, isSuccess: false },
  };
  globalThis.__mockKakaoMap = {
    loadKakaoMapScript(onLoad) {
      onLoad?.();
    },
    searchNearbyPlaces(_keyword, _category, _stadium, _map, _onSuccess, onError) {
      searches.push({ onError });
    },
    updateMapMarkers() {},
  };

  try {
    root = createRoot(container as unknown as HTMLElement);
    act(() => root?.render(createElement(Probe)));
    act(() => getCurrentHookValue().setSelectedCategory('store'));
    assert.equal(searches.length, 1);
    act(() => root?.unmount());
    root = null;

    const originalConsoleError = console.error;
    const loggedErrors: unknown[][] = [];
    console.error = (...args: unknown[]) => loggedErrors.push(args);
    try {
      act(() => searches[0].onError('late error after unmount'));
    } finally {
      console.error = originalConsoleError;
    }
    assert.deepEqual(loggedErrors, []);
  } finally {
    if (root) act(() => root?.unmount());
    cleanup();
  }
});
