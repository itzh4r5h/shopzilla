import { createContext } from "react-router";

/** The signed-in user (the user object from the API), or null. Set by `session`. */
export const userContext = createContext(null);
