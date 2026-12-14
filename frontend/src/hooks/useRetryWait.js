import { useEffect, useState } from "react";
import { useSyncedCountdown } from "./useSyncedCountdown";

/**
 * Seconds left before a form may be sent again after a 429 (api-guide §1: "disable the button until
 * the time passes"). The wait comes from the response's Retry-After and survives a reload.
 * `over` is true only once this response's wait has started and run out, so the "Too many tries"
 * message shows from the first render (before the countdown starts) until the wait ends.
 */
export const useRetryWait = (key, result) => {
  const { secondsLeft, reset } = useSyncedCountdown(key);
  const [started, setStarted] = useState(null);
  useEffect(() => {
    if (result?.status !== 429 || !result.retryAfter) return;
    reset(Date.now() + result.retryAfter * 1000);
    setStarted(result);
    // Once per response: reset is a new function on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result]);
  return { secondsLeft, over: started === result && secondsLeft === 0 };
};
