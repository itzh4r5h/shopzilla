import { useId } from "react";

/**
 * Labelled input (DESIGN.md, Input). `as` may be "input" or "textarea";
 * for a choice use `<Select field>` from ./Select. Native constraint attributes do
 * the client-side checks; the API's message covers the rest.
 */
export const Field = ({ label, hint, error, as: Control = "input", className = "", children, ...props }) => {
  const id = useId();
  const note = hint || error ? `${id}-note` : undefined;
  return (
    <div className={`field ${className}`}>
      <label htmlFor={id} className="field__label">{label}</label>
      <Control id={id} className="input" aria-invalid={error ? "true" : undefined} aria-describedby={note} {...props}>
        {children}
      </Control>
      {note && <p id={note} className={error ? "field__error" : "text-caption text-muted"}>{error ?? hint}</p>}
    </div>
  );
};
