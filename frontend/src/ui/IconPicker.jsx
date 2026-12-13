import { useEffect, useRef, useState } from "react";
import { CATEGORY_ICONS } from "./category-icons";
import { Icon } from "./Icon";

const label = (name) => name.replace(/-/g, " ").replace(/\d+$/, "").trim();

/**
 * Radio grid of the category icons (Lucide names, stored as `category.icon`).
 * Works inside a plain form: the checked radio submits as `name`.
 */
export const IconPicker = ({ name = "icon", defaultValue = "package", legend = "Icon", onChange }) => {
  const [value, setValue] = useState(defaultValue);
  const grid = useRef(null);
  // Bring the current icon into the grid's own view (never scrolls the page).
  useEffect(() => {
    const box = grid.current;
    const picked = box?.querySelector("input:checked")?.parentElement;
    if (picked) box.scrollTop = picked.offsetTop - box.clientHeight / 2 + picked.offsetHeight / 2;
  }, []);
  return (
    <fieldset className="field">
      <legend className="field__label">{legend}</legend>
      <div ref={grid} className="relative grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-2 max-h-56 overflow-y-auto p-1">
        {Object.entries(CATEGORY_ICONS).map(([key, Glyph]) => (
          <label key={key} className="icon-btn icon-btn--plain cursor-pointer" title={label(key)}>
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
            <Icon as={Glyph} label={label(key)} />
          </label>
        ))}
      </div>
    </fieldset>
  );
};
