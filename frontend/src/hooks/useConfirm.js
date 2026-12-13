import { createContext, useContext } from "react";

export const ConfirmContext = createContext(null);

/** `{ confirm, guard }`: `await confirm({ title, body, action })` is true on yes; `guard(opts)` wraps a submit button's onClick. */
export const useConfirm = () => {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error("useConfirm needs <ConfirmProvider> above it.");
  return ctx;
};
