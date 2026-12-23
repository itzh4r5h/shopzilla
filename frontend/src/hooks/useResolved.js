import { useEffect, useState } from "react";

/**
 * The value a loader's promise settles to, or undefined until it does (and if it fails).
 * For small extras that must not hold up the page, such as a tab that hides when a count is 0.
 * A new promise (after a reload) keeps the last value until it settles.
 */
export const useResolved = (promise) => {
  const [value, setValue] = useState();
  useEffect(() => {
    let live = true;
    Promise.resolve(promise).then((v) => live && setValue(v), () => {});
    return () => {
      live = false;
    };
  }, [promise]);
  return value;
};
