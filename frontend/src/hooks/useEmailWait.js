import { useEffect, useState } from "react";

const keyOf = (email) => String(email ?? "").trim().toLowerCase();

/**
 * The wait before another email can go to an address (the API's resend cooldown). It starts from the
 * `retryAfter` of the action's result (a sent email, or a 429) and belongs to the email in that
 * result, so another email is never held up. It lives only while the page is open: coming back,
 * the button is free until the API answers this email with a wait again.
 * Returns `secondsFor(email)`.
 */
export const useEmailWait = (result) => {
  const [until, setUntil] = useState({});
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const secs = result?.data?.retryAfter ?? result?.retryAfter;
    if (!secs || !result?.email) return;
    const at = Date.now();
    setUntil((u) => ({ ...u, [keyOf(result.email)]: at + secs * 1000 }));
    setNow(at);
  }, [result]);

  // Tick while any wait is running, so switching back to a waiting email shows the right time.
  const running = Object.values(until).some((t) => t > now);
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [running]);

  return (email) => Math.max(0, Math.ceil(((until[keyOf(email)] ?? 0) - now) / 1000));
};
