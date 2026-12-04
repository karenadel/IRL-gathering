import { useCallback, useSyncExternalStore } from "react";
import {
  clearCooldown,
  getCooldownRemaining,
  startCooldown,
  subscribeToCooldowns,
} from "../utils/cooldownStore";

/**
 * Reads a cooldown from the shared auth cooldown store. The store lives outside
 * React, so navigating between auth screens does not reset the countdown.
 */
export function useCooldown(key: string | null) {
  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      if (!key) return () => {};

      const unsubscribe = subscribeToCooldowns(onStoreChange);
      const interval = window.setInterval(onStoreChange, 1000);

      return () => {
        unsubscribe();
        window.clearInterval(interval);
      };
    },
    [key]
  );

  const secondsLeft = useSyncExternalStore(
    subscribe,
    () => (key ? getCooldownRemaining(key) : 0),
    () => 0
  );

  const start = useCallback(
    (seconds: number) => {
      if (key) startCooldown(key, seconds);
    },
    [key]
  );

  const clear = useCallback(() => {
    if (key) clearCooldown(key);
  }, [key]);

  return {
    secondsLeft,
    isCoolingDown: secondsLeft > 0,
    start,
    clear,
  };
}
