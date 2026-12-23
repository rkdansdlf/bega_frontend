import { createElement, useEffect, useState, type ReactNode } from 'react';
import type { VisualQaSemanticHost } from '../semanticHost';

export const emitVisualQaInteraction = (eventName: string, detail: Record<string, unknown>) => {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(eventName, { detail }));
};

export function VisualQaInteractionMarker({ eventName, testId }: { eventName: string; testId: string }) {
  const [value, setValue] = useState('대기 중');

  useEffect(() => {
    const handleInteraction = (event: Event) => {
      const detail = (event as CustomEvent<Record<string, unknown>>).detail;
      const detailValue = typeof detail?.value === 'string' ? detail.value : '완료';
      setValue(detailValue);
    };
    window.addEventListener(eventName, handleInteraction);
    return () => window.removeEventListener(eventName, handleInteraction);
  }, [eventName]);

  return createElement(
    'output',
    {
      'aria-live': 'polite',
      'data-testid': testId,
      className: 'sr-only',
    },
    value,
  );
}

export type ComponentStateValues = Partial<Record<
  'data' | 'permissions' | 'interactions' | 'system',
  string
>>;

export type ComponentVariantValues = Record<string, string>;

export type ComponentStateAdapterContext = {
  componentId: string;
  states: ComponentStateValues;
  variants: ComponentVariantValues;
  interactionTargetId?: string;
};

export type ComponentStateAdapterResult = {
  // Adapter props intentionally vary by component; concrete builders retain
  // the component prop type before crossing the dynamic harness boundary.
  props: any;
  captureSelector?: string;
  companion?: ReactNode;
  expectedHash?: string;
  expectedPathname?: string;
  expectedSearch?: string;
  harnessAuthState?: {
    user: {
      id: number;
      email: string;
      name: string;
      handle?: string;
      favoriteTeam?: string;
      favoriteTeamColor?: string;
      role?: string;
      profileImageUrl?: string | null;
      provider?: string;
      bio?: string | null;
      cheerPoints?: number;
      hasPassword?: boolean;
    } | null;
  };
  initialPathname?: string;
  /** Seeded into the harness QueryClient before render, for components that read hook-backed data. */
  queryData?: ReadonlyArray<{ queryKey: readonly unknown[]; data: unknown }>;
  semanticHost?: VisualQaSemanticHost;
  surfaceClassName?: string;
  theme?: 'light' | 'dark';
};

export type ComponentStateAdapter = (
  context: ComponentStateAdapterContext,
) => ComponentStateAdapterResult;

export const resolveDeclaredVariant = <T>(
  context: ComponentStateAdapterContext,
  name: string,
  values: Record<string, T>,
): T => {
  const value = context.variants[name];
  if (value === undefined || !Object.prototype.hasOwnProperty.call(values, value)) {
    throw new Error(`지원하지 않는 Visual QA variant: ${name}=${value ?? '<missing>'}`);
  }
  return values[value];
};

export const requireStateValue = (
  context: ComponentStateAdapterContext,
  name: keyof ComponentStateValues,
  expected: string,
) => {
  const actual = context.states[name];
  if (actual !== expected) {
    throw new Error(`지원하지 않는 Visual QA state: ${name}=${actual ?? '<missing>'}`);
  }
};

export const requireStateValueFromMap = <T>(
  context: ComponentStateAdapterContext,
  name: keyof ComponentStateValues,
  values: Record<string, T>,
): T => {
  const value = context.states[name];
  if (value === undefined || !Object.prototype.hasOwnProperty.call(values, value)) {
    throw new Error(`지원하지 않는 Visual QA state: ${name}=${value ?? '<missing>'}`);
  }
  return values[value];
};
