import { me } from "../api/auth";

/**
 * The signed-in user, fetched from GET /users/me once and kept in memory so
 * every navigation doesn't refetch it. Auth and profile actions call
 * `setSession` or `clearSession` after they change who is signed in.
 */
let cached; // undefined: not fetched yet · null: signed out · object: { user, isPasswordExists }
let inflight = null;

export const getSession = async () => {
  if (cached !== undefined) return cached;
  inflight ??= me()
    .then(({ data }) => (cached = data))
    .catch((e) => {
      if (e.status === 401 || e.status === 403) return (cached = null);
      throw e; // network or server failure: let the error boundary show it
    })
    .finally(() => (inflight = null));
  return inflight;
};

/**
 * The user the session middleware already fetched, without waiting. For
 * renders where the root loader never ran (a guard threw before loaders).
 */
export const peekSession = () => cached?.user ?? null;

export const setSession = (data) => (cached = data);
export const clearSession = () => (cached = null);
/** Forget the cache so the next navigation refetches /users/me. */
export const staleSession = () => (cached = undefined);

/**
 * Adds products to the cached user's `orderedProducts` (the ones they received), once a page has seen
 * them delivered. The session is fetched once, so without this the product page would not offer a
 * review for an order delivered after sign-in until the app reloads.
 */
export const noteReceived = (productIds) => {
  if (!cached?.user) return;
  const known = new Set((cached.user.orderedProducts ?? []).map(String));
  const fresh = productIds.map(String).filter((id) => !known.has(id));
  if (fresh.length) cached = { ...cached, user: { ...cached.user, orderedProducts: [...known, ...fresh] } };
};
