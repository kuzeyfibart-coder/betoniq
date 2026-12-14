import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

/** Changes every time the screen comes back into view; add it to a data effect's dependencies to refetch then. */
export function useFocusTick(): number {
  const [tick, setTick] = useState(0);
  useFocusEffect(
    useCallback(() => {
      setTick((n) => n + 1);
    }, []),
  );
  return tick;
}
