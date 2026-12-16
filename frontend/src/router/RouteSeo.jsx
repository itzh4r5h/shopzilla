import { useEffect } from "react";
import { useLocation, useMatches } from "react-router";
import { applySeo, PRIVATE_PAGE } from "../lib/seo";

/**
 * Keeps <head> in step with the page (see src/lib/seo.js). Only the deepest
 * matched route speaks for the page, and only through its own `handle.seo`.
 * When its loader failed, `data` is undefined and `seo` returns nothing, so the
 * error page isn't indexed. `seo` may return a promise, for names that stream in.
 */
export const RouteSeo = () => {
  const matches = useMatches();
  const location = useLocation();

  useEffect(() => {
    let current = true;
    const page = matches[matches.length - 1];
    const read = page?.handle?.seo ?? null;

    Promise.resolve()
      .then(() => (read ? read({ data: page.loaderData, params: page.params, location }) : null))
      .catch(() => null)
      .then((seo) => {
        if (current) applySeo(seo ?? PRIVATE_PAGE, location);
      });
    return () => {
      current = false;
    };
  }, [matches, location]);

  return null;
};
