import { createContext, type ReactNode } from 'react';

export interface AuthHeaderActionValue {
  action: ReactNode;
  /** AuthHeader가 화면에 있는 동안 true. 레이아웃은 이 값으로 제목 줄에 버튼을 맡길지 정한다. */
  onHeaderPresenceChange: (isPresent: boolean) => void;
}

export const AuthHeaderActionContext = createContext<AuthHeaderActionValue | null>(null);
