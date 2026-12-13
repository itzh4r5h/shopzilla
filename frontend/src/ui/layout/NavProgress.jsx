import { useNavigation } from "react-router";

/** A lime line across the top while a page's loader runs. */
export const NavProgress = () => {
  const { state } = useNavigation();
  return state === "idle" ? null : <div className="nav-progress" role="progressbar" aria-label="Loading page" />;
};
