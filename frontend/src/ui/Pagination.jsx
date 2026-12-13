import MuiPagination from "@mui/material/Pagination";
import { useSearchParams } from "react-router";

/** Page links driven by `?page=`, so the loader does the fetching. */
export const Pagination = ({ totalPages = 1, page = 1 }) => {
  const [params, setParams] = useSearchParams();
  if (totalPages <= 1) return null;
  return (
    <nav aria-label="Pages" className="flex justify-center pt-6">
      <MuiPagination
        count={totalPages}
        page={Number(page)}
        variant="outlined"
        shape="circular"
        onChange={(_, p) => {
          const next = new URLSearchParams(params);
          next.set("page", String(p));
          setParams(next, { preventScrollReset: false });
        }}
      />
    </nav>
  );
};
