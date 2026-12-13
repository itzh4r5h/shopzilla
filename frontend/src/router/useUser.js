import { useRouteLoaderData } from "react-router";
import { peekSession } from "./session";

/**
 * The signed-in user from the root loader, or null. Falls back to the session
 * cache when a guard threw before any loader ran (the 404 page still knows you).
 */
export const useUser = () => {
  const data = useRouteLoaderData("root");
  return data ? (data.user ?? null) : peekSession();
};
