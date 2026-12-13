import { createContext } from "react-router";

/** The signed-in user (api-guide §2 user object), or null. Set by `session`. */
export const userContext = createContext(null);
