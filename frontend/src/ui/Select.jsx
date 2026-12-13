import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { Icon } from "./Icon";

/**
 * A select whose open list is an outlined card (DESIGN.md, Select).
 * Works like a native select: Enter, Space or the arrow keys open it, the
 * arrows move, Enter picks, Escape and Tab close, Home and End jump, and a
 * letter jumps to the first option that starts with it.
 *
 * Motion: the list grows from the trigger (scale 0.96 + fade, 160ms ease-out)
 * and leaves faster (120ms). Opened from the keyboard it appears at once.
 */
export const Select = ({ label, value, options, onChange, className = "" }) => {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [instant, setInstant] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef(null);
  const button = useRef(null);
  const list = useRef(null);
  const current = options.find((o) => o.value === value) ?? options[0];

  const show = (viaKeyboard, index = options.indexOf(current)) => {
    setInstant(viaKeyboard);
    setActive(Math.max(0, index));
    setOpen(true);
  };
  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) button.current?.focus();
  };
  const pick = (option) => {
    close();
    if (option.value !== value) onChange(option.value);
  };

  // Move focus into the list once it is open, so the arrow keys work there.
  useEffect(() => {
    if (open) list.current?.focus({ preventScroll: true });
  }, [open]);

  // A click outside closes it.
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => !root.current?.contains(e.target) && close(false);
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  const onButtonKey = (e) => {
    if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
      e.preventDefault();
      show(true, e.key === "ArrowUp" ? options.length - 1 : undefined);
    }
  };

  const onListKey = (e) => {
    const last = options.length - 1;
    const keys = {
      ArrowDown: () => setActive((i) => Math.min(last, i + 1)),
      ArrowUp: () => setActive((i) => Math.max(0, i - 1)),
      Home: () => setActive(0),
      End: () => setActive(last),
      Enter: () => pick(options[active]),
      " ": () => pick(options[active]),
      Escape: () => close(),
    };
    if (e.key === "Tab") return close(false);
    if (keys[e.key]) {
      e.preventDefault();
      return keys[e.key]();
    }
    if (e.key.length === 1) {
      const i = options.findIndex((o) => o.label.toLowerCase().startsWith(e.key.toLowerCase()));
      if (i >= 0) setActive(i);
    }
  };

  return (
    <div ref={root} className={`select ${className}`} data-open={open || undefined}>
      <span id={`${id}-label`} className="sr-only">{label}</span>
      <button
        ref={button}
        type="button"
        className="select__trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-labelledby={`${id}-label ${id}-value`}
        onClick={() => (open ? close() : show(false))}
        onKeyDown={onButtonKey}
      >
        <span id={`${id}-value`}>{current.label}</span>
        <Icon as={ChevronDown} size={16} className="select__chevron" />
      </button>
      <ul
        ref={list}
        role="listbox"
        tabIndex={-1}
        aria-labelledby={`${id}-label`}
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        className="select__list"
        data-instant={instant || undefined}
        onKeyDown={onListKey}
        inert={!open || undefined}
      >
        {options.map((o, i) => (
          <li
            key={o.value}
            id={`${id}-${i}`}
            role="option"
            aria-selected={o.value === value}
            data-active={i === active || undefined}
            className="select__option"
            onPointerEnter={() => setActive(i)}
            onClick={() => pick(o)}
          >
            {o.label}
            <Icon as={Check} size={16} className="select__check" />
          </li>
        ))}
      </ul>
    </div>
  );
};
