import { useEffect, useId, useRef, useState } from "react";
import { Search } from "lucide-react";
import { CATEGORY_ICONS, ICON_KEYWORDS } from "./category-icons";
import { Icon } from "./Icon";

const label = (name) => name.replace(/-/g, " ").replace(/\d+$/, "").trim();
const matches = (key, q) => !q || `${label(key)} ${ICON_KEYWORDS[key] ?? ""}`.includes(q);

/**
 * Searchable radio grid of the category icons (Lucide names, stored as
 * `category.icon`). Works inside a plain form: the checked radio submits as
 * `name`. The search box has no name, so it never submits; icons the search
 * hides stay in the DOM, so the chosen one still submits.
 */
export const IconPicker = ({ name = "icon", defaultValue = "package", legend = "Icon", onChange }) => {
  const [value, setValue] = useState(defaultValue);
  const [query, setQuery] = useState("");
  const grid = useRef(null);
  const searchId = useId();
  const legendId = useId();
  const q = query.trim().toLowerCase();
  const shown = Object.keys(CATEGORY_ICONS).filter((k) => matches(k, q)).length;
  const Current = CATEGORY_ICONS[value];

  // Bring the current icon into the grid's own view (never scrolls the page).
  useEffect(() => {
    const box = grid.current;
    const picked = box?.querySelector("input:checked")?.parentElement;
    if (picked) box.scrollTop = picked.offsetTop - box.clientHeight / 2 + picked.offsetHeight / 2;
  }, []);

  return (
    // A labelled group, not a <fieldset>: a fieldset will not let the grid shrink in a short dialog.
    <div role="group" aria-labelledby={legendId} className="field gap-3 min-h-0">
      <div id={legendId} className="field__label flex flex-wrap items-center justify-between gap-2">
        {legend}
        {Current && (
          <span className="inline-flex items-center gap-2 font-normal">
            <Icon as={Current} size={20} />
            <span className="capitalize">{label(value)}</span>
          </span>
        )}
      </div>
      <div className="relative">
        <label htmlFor={searchId} className="sr-only">Search icons</label>
        <Icon as={Search} size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
        <input
          id={searchId}
          type="search"
          className="input pl-11"
          placeholder="Search, for example phone or food"
          autoComplete="off"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.preventDefault(); // never submit the form from here
            if (e.key === "Escape" && query) {
              e.preventDefault();
              e.stopPropagation(); // clear the search, keep the dialog open
              setQuery("");
            }
          }}
        />
      </div>
      <div ref={grid} className="icon-grid">
        {Object.entries(CATEGORY_ICONS).map(([key, Glyph]) => (
          <label key={key} className="icon-tile" hidden={!matches(key, q)}>
            <input
              type="radio"
              name={name}
              value={key}
              className="sr-only"
              checked={value === key}
              onChange={() => {
                setValue(key);
                onChange?.(key);
              }}
            />
            <Icon as={Glyph} size={32} />
            <span className="icon-tile__name">{label(key)}</span>
          </label>
        ))}
        {shown === 0 && <p className="col-span-full text-label text-muted p-2">No icon matches “{query.trim()}”. Try another word.</p>}
      </div>
    </div>
  );
};
