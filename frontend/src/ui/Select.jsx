import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { Icon } from "./Icon";

const GAP = 8;
const MAX_LIST = 288; // 18rem
const TYPEAHEAD_MS = 600;

/** `options` may be strings or `{ value, label }`; values are always strings. */
const normalise = (options) =>
  options.map((o) => (typeof o === "object" ? { value: String(o.value), label: String(o.label ?? o.value) } : { value: String(o), label: String(o) }));

/**
 * The app's one select (DESIGN.md, Select): a trigger and a list that opens as
 * an outlined card. It works like a native select from the keyboard (Enter,
 * Space, arrows, Home, End, typing a name, Escape, Tab) and in forms: give it
 * a `name` (and `required`) and a hidden input carries the value, so
 * FormData and the browser's required check work as before.
 *
 * - `field`: a labelled form field, full width, shaped like `.input`.
 *   Otherwise a pill (`size="sm"` for table rows) with a screen-reader label.
 * - Controlled with `value`, or uncontrolled with `defaultValue`.
 * - `placeholder`: shown while the value is "" (not an option you can pick).
 *
 * Motion: the list grows from the trigger (160ms, strong ease-out) and leaves
 * faster (120ms). Opened from the keyboard it appears at once. The list is
 * fixed-positioned, so scrolling tables and dialogs never cut it off, and it
 * opens upward when there is no room below.
 */
export const Select = ({
  label,
  options: rawOptions,
  value: controlled,
  defaultValue = "",
  onChange,
  name,
  required = false,
  disabled = false,
  placeholder = "Choose",
  field = false,
  size,
  hint,
  error,
  className = "",
}) => {
  const id = useId();
  const options = normalise(rawOptions);
  const [own, setOwn] = useState(String(defaultValue ?? ""));
  const value = controlled === undefined ? own : String(controlled ?? "");
  const [open, setOpen] = useState(false);
  const [instant, setInstant] = useState(false);
  const [active, setActive] = useState(0);
  const [place, setPlace] = useState(null);
  const [invalid, setInvalid] = useState(false);
  const root = useRef(null);
  const button = useRef(null);
  const list = useRef(null);
  const typed = useRef({ text: "", at: 0 });
  const current = options.find((o) => o.value === value);
  const note = hint || error ? `${id}-note` : undefined;

  // Where the list goes: under the trigger, or over it when there is no room below.
  const measure = useCallback(() => {
    const r = button.current?.getBoundingClientRect();
    if (!r) return;
    const below = window.innerHeight - r.bottom - GAP * 2;
    const above = r.top - GAP * 2;
    const up = below < Math.min(MAX_LIST, 200) && above > below;
    setPlace({
      up,
      maxHeight: Math.min(MAX_LIST, up ? above : below),
      top: up ? undefined : r.bottom + GAP,
      bottom: up ? window.innerHeight - r.top + GAP : undefined,
      ...(field ? { left: r.left, width: r.width } : { right: window.innerWidth - r.right, minWidth: r.width }),
    });
  }, [field]);

  const show = (viaKeyboard, index) => {
    if (disabled) return;
    measure();
    setInstant(viaKeyboard);
    const at = options.findIndex((o) => o.value === value);
    setActive(index ?? Math.max(0, at));
    setOpen(true);
  };
  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) button.current?.focus();
  };
  const pick = (option) => {
    close();
    setInvalid(false);
    if (option.value === value) return;
    if (controlled === undefined) setOwn(option.value);
    onChange?.(option.value);
  };

  // Focus moves into the list when it opens, so the arrow keys work there.
  useEffect(() => {
    if (open) list.current?.focus({ preventScroll: true });
  }, [open]);

  // Keep the highlighted option in view in a long list.
  useLayoutEffect(() => {
    if (open) document.getElementById(`${id}-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [open, active, id]);

  // While open: a click outside closes it; page scroll and resize move it with the trigger.
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => !root.current?.contains(e.target) && close(false);
    const onMove = (e) => e.target !== list.current && measure();
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("scroll", onMove, true);
    window.addEventListener("resize", onMove);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("scroll", onMove, true);
      window.removeEventListener("resize", onMove);
    };
  }, [open, measure]);

  // Typing jumps to the first option that starts with what was typed ("ka" → Karnataka).
  const jump = (key, from) => {
    const now = Date.now();
    const t = typed.current;
    t.text = now - t.at < TYPEAHEAD_MS ? t.text + key.toLowerCase() : key.toLowerCase();
    t.at = now;
    const starts = (o) => o.label.toLowerCase().startsWith(t.text);
    const after = options.findIndex((o, i) => i > from && starts(o));
    return after >= 0 && t.text.length === 1 ? after : options.findIndex(starts);
  };

  const onButtonKey = (e) => {
    if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
      e.preventDefault();
      show(true, e.key === "ArrowUp" ? options.length - 1 : undefined);
    } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const i = jump(e.key, options.findIndex((o) => o.value === value));
      if (i >= 0) pick(options[i]);
    }
  };

  const onListKey = (e) => {
    const last = options.length - 1;
    const page = 8;
    const keys = {
      ArrowDown: () => setActive((i) => Math.min(last, i + 1)),
      ArrowUp: () => setActive((i) => Math.max(0, i - 1)),
      PageDown: () => setActive((i) => Math.min(last, i + page)),
      PageUp: () => setActive((i) => Math.max(0, i - page)),
      Home: () => setActive(0),
      End: () => setActive(last),
      Enter: () => options[active] && pick(options[active]),
      Escape: () => close(),
    };
    if (e.key === "Tab") return close(false);
    if (e.key === " " && Date.now() - typed.current.at > TYPEAHEAD_MS) {
      e.preventDefault();
      return options[active] && pick(options[active]);
    }
    if (keys[e.key]) {
      e.preventDefault();
      return keys[e.key]();
    }
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const i = jump(e.key, active);
      if (i >= 0) setActive(i);
    }
  };

  const showInvalid = invalid || Boolean(error);
  const trigger = (
    <button
      ref={button}
      type="button"
      id={`${id}-button`}
      className={`select__trigger ${size === "sm" ? "select__trigger--sm" : ""}`}
      aria-haspopup="listbox"
      aria-expanded={open}
      aria-labelledby={`${id}-label ${id}-button`}
      aria-describedby={note}
      aria-invalid={showInvalid || undefined}
      aria-required={required || undefined}
      disabled={disabled}
      onClick={() => (open ? close() : show(false))}
      onKeyDown={onButtonKey}
    >
      <span className={`select__value ${current ? "" : "select__value--empty"}`}>{current?.label ?? placeholder}</span>
      <Icon as={ChevronDown} size={16} className="select__chevron" />
    </button>
  );

  return (
    <div ref={root} className={`select ${field ? "select--field field" : ""} ${className}`} data-open={open || undefined}>
      {field ? (
        <span id={`${id}-label`} className="field__label" onClick={() => button.current?.focus()}>{label}</span>
      ) : (
        <span id={`${id}-label`} className="sr-only">{label}</span>
      )}
      <div className="select__control">
        {trigger}
        {name && (
          // Carries the value into FormData; `required` makes the browser check it like a native select.
          <input
            className="select__native"
            name={name}
            value={value}
            required={required}
            disabled={disabled}
            tabIndex={-1}
            aria-hidden="true"
            onChange={() => {}}
            onInvalid={(e) => {
              e.preventDefault();
              setInvalid(true);
              button.current?.focus();
            }}
          />
        )}
      </div>
      <ul
        ref={list}
        role="listbox"
        tabIndex={-1}
        aria-labelledby={`${id}-label`}
        aria-activedescendant={open && options.length ? `${id}-${active}` : undefined}
        className="select__list"
        data-instant={instant || undefined}
        data-up={place?.up || undefined}
        style={place ? { ...place, up: undefined } : undefined}
        onKeyDown={onListKey}
        inert={!open || undefined}
      >
        {options.length === 0 && <li className="select__empty">{placeholder}</li>}
        {options.map((o, i) => (
          <li
            key={`${o.value}-${i}`}
            id={`${id}-${i}`}
            role="option"
            aria-selected={o.value === value}
            data-active={i === active || undefined}
            className="select__option"
            onPointerEnter={() => setActive(i)}
            onClick={() => pick(o)}
          >
            <span>{o.label}</span>
            <Icon as={Check} size={16} className="select__check" />
          </li>
        ))}
      </ul>
      {note && <p id={note} className={error ? "field__error" : "text-caption text-muted"}>{error ?? hint}</p>}
      {invalid && !error && <p className="field__error">Select an option.</p>}
    </div>
  );
};
