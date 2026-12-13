import { useSearchParams } from "react-router";
import { sentence } from "../lib/format";

/** Lime filter chips bound to one URL param (default `status`). `fallback` is the value the API uses when the param is absent. */
export const StatusChips = ({ options, param = "status", label = "Filter by status", allLabel = "All", fallback = "" }) => {
  const [params, setParams] = useSearchParams();
  const current = params.get(param) || fallback;
  const pick = (value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(param, value);
    else next.delete(param);
    next.delete("page");
    setParams(next);
  };
  return (
    <div className="flex gap-2 overflow-x-auto p-1 pb-2 -m-1 -mb-2" role="group" aria-label={label}>
      {allLabel && (
        <button type="button" className="chip" aria-pressed={!current} onClick={() => pick("")}>{allLabel}</button>
      )}
      {options.map((o) => {
        const value = typeof o === "string" ? o : o.value;
        const text = typeof o === "string" ? o : o.label;
        return (
          <button key={value} type="button" className="chip" aria-pressed={current === value} onClick={() => pick(value)}>
            {sentence(text)}
          </button>
        );
      })}
    </div>
  );
};
