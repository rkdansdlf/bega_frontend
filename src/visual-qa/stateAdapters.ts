import type {
  ComponentStateAdapter,
  ComponentStateAdapterContext,
} from './adapters/shared';
import { mateStateAdapters } from './adapters/mate';
import { adminStateAdapters } from './adapters/admin';
import { cheerStateAdapters } from './adapters/cheer';
import { mypageStateAdapters } from './adapters/mypage';
import { predictionStateAdapters } from './adapters/prediction';
import { stadiumStateAdapters } from './adapters/stadium';
import { homeStateAdapters } from './adapters/home';
import { authStateAdapters } from './adapters/auth';
import { chatbotStateAdapters } from './adapters/chatbot';
import { commonStateAdapters } from './adapters/common';
import { uiStateAdapters } from './adapters/ui';
import { layoutStateAdapters } from './adapters/layout';
import { retroStateAdapters } from './adapters/retro';
import { landingStateAdapters } from './adapters/landing';
import { dmStateAdapters } from './adapters/dm';
import { profileStateAdapters } from './adapters/profile';
import { rankingStateAdapters } from './adapters/ranking';
import { pageStateAdapters } from './adapters/pages';

export type {
  ComponentStateValues,
  ComponentVariantValues,
  ComponentStateAdapterContext,
  ComponentStateAdapterResult,
} from './adapters/shared';

const adapters: Record<string, ComponentStateAdapter> = {
  ...mateStateAdapters,
  ...adminStateAdapters,
  ...cheerStateAdapters,
  ...mypageStateAdapters,
  ...predictionStateAdapters,
  ...stadiumStateAdapters,
  ...homeStateAdapters,
  ...authStateAdapters,
  ...chatbotStateAdapters,
  ...commonStateAdapters,
  ...uiStateAdapters,
  ...layoutStateAdapters,
  ...retroStateAdapters,
  ...landingStateAdapters,
  ...dmStateAdapters,
  ...profileStateAdapters,
  ...rankingStateAdapters,
  ...pageStateAdapters,
};

export const KNOWN_COMPONENT_STATE_ADAPTER_IDS = Object.freeze(Object.keys(adapters).sort());

export const resolveComponentStateAdapter = (
  adapterId: string,
  context: ComponentStateAdapterContext,
) => {
  const adapter = adapters[adapterId];
  if (!adapter) throw new Error(`등록되지 않은 Visual QA state adapter: ${adapterId}`);
  return adapter(context);
};
