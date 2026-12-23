/**
 * localStorage that never throws. A browser that blocks site data for this origin (cookies set to
 * "Block", Brave Shields, some in-app browsers) throws a SecurityError on merely reading
 * `window.localStorage`. Then values live in memory for this tab only.
 */
const memory = new Map();

const local = () => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

export const storage = {
  get(key) {
    try {
      const value = local()?.getItem(key);
      if (value != null) return value;
    } catch { /* blocked or full: use memory */ }
    return memory.get(key) ?? null;
  },
  set(key, value) {
    memory.set(key, String(value));
    try {
      local()?.setItem(key, String(value));
    } catch { /* blocked or full: memory has it */ }
  },
  remove(key) {
    memory.delete(key);
    try {
      local()?.removeItem(key);
    } catch { /* blocked */ }
  },
};

let blocked;
/**
 * True when the browser keeps no cookies or site data for ShopZilla. Sign-in sets a session
 * cookie, so it cannot work then. Checked once.
 */
export const siteDataBlocked = () => {
  if (blocked !== undefined) return blocked;
  if (navigator.cookieEnabled === false) return (blocked = true);
  try {
    const probe = "sz-probe";
    window.localStorage.setItem(probe, "1");
    window.localStorage.removeItem(probe);
    // Some browsers block cookies but allow storage (Firefox exceptions), so write a cookie too.
    document.cookie = `${probe}=1; path=/; SameSite=Lax`;
    blocked = !document.cookie.includes(`${probe}=1`);
    document.cookie = `${probe}=; path=/; max-age=0`;
  } catch {
    blocked = true;
  }
  return blocked;
};
