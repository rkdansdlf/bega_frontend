import { useEffect, useState } from 'react';

import { getKstDateKey, getNextKstMidnightDelayMs } from '../utils/kstDate';

export const useKstTodayKey = (): string => {
  const [todayKey, setTodayKey] = useState(() => getKstDateKey());

  useEffect(() => {
    let timeoutId: number | undefined;

    const scheduleNextMidnight = () => {
      timeoutId = window.setTimeout(() => {
        setTodayKey(getKstDateKey());
        scheduleNextMidnight();
      }, getNextKstMidnightDelayMs());
    };

    scheduleNextMidnight();

    return () => {
      if (timeoutId !== undefined) {
        window.clearTimeout(timeoutId);
      }
    };
  }, []);

  return todayKey;
};
