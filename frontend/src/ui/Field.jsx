import { useId } from "react";
import { FieldNote } from "./FieldNote";

/**
 * Labelled input (DESIGN.md, Input). `as` may be "input" or "textarea";
 * for a choice use `<Select field>` from ./Select. Native constraint attributes do
 * the client-side checks; the API's message covers the rest. An error takes the hint's place;
 * `reserve` keeps a line for it on a field with no hint, so the form does not move (FieldNote).
 */
export const Field = ({ label, hint, error, reserve, as: Control = "input", className = "", children, ...props }) => {
  const id = useId();
  const note = hint || error ? `${id}-note` : undefined;
  return (
    <div className={`field ${className}`}>
      <label htmlFor={id} className="field__label">{label}</label>
      <Control id={id} className="input" aria-invalid={error ? "true" : undefined} aria-describedby={note} {...props}>
        {children}
      </Control>
      <FieldNote id={`${id}-note`} hint={hint} error={error} reserve={reserve} />
    </div>
  );
};
