import { useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router";

/**
 * A page's data that its loader returned as a promise, so the page opens at once.
 * `fallback` (a skeleton shaped like the content) shows until it arrives; `children(data)` renders it.
 *
 * - A new address (another page of a list, a filter, a sort) shows the skeleton again. With
 *   `resetOn="path"` only a new path does (a product page whose `?reviews=` sort changes stays put).
 * - The same address loading again (after a form submit) keeps the content on screen until the new data is in.
 * - A redirect the promise throws (a 401 from lib/actions `load`) is followed. Any other error shows
 *   `errorElement` when one is given (null shows nothing), else goes to the route's ErrorPage.
 *
 * It does not suspend: React Router renders in a transition, and a suspended transition keeps the old
 * page on screen instead of showing a skeleton.
 */
const RETHROW = Symbol("rethrow");

export const Deferred = ({ resolve, fallback, resetOn = "location", errorElement = RETHROW, children }) => {
  const { key, pathname } = useLocation();
  const scope = resetOn === "path" ? pathname : key;
  const [settled, setSettled] = useState(null);

  useEffect(() => {
    let live = true;
    Promise.resolve(resolve).then(
      (value) => live && setSettled({ promise: resolve, scope, ok: true, value }),
      (error) => live && setSettled({ promise: resolve, scope, ok: false, error })
    );
    return () => {
      live = false;
    };
  }, [resolve, scope]);

  if (!settled || (settled.promise !== resolve && settled.scope !== scope)) return fallback;
  if (!settled.ok) {
    const { error } = settled;
    if (error instanceof Response && error.status >= 300 && error.status < 400) {
      return <Navigate to={error.headers.get("Location") ?? "/"} replace />;
    }
    if (errorElement !== RETHROW) return errorElement;
    throw error;
  }
  return children(settled.value);
};
