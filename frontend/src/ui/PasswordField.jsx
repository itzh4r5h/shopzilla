import { useId, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Icon } from "./Icon";
import { FieldNote } from "./FieldNote";
import { PASSWORD_RULE } from "../lib/validate";

/** Password input with a show/hide toggle and, for new passwords, the rule (an error takes its place). */
export const PasswordField = ({ label = "Password", name = "password", isNew = false, error, reserve, ...props }) => {
  const id = useId();
  const [shown, setShown] = useState(false);
  return (
    <div className="field">
      <label htmlFor={id} className="field__label">{label}</label>
      <div className="relative">
        <input
          id={id}
          name={name}
          type={shown ? "text" : "password"}
          className="input pr-14"
          autoComplete={isNew ? "new-password" : "current-password"}
          required
          maxLength={20}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={isNew || error ? `${id}-note` : undefined}
          {...props}
        />
        <button
          type="button"
          className="icon-btn icon-btn--plain absolute right-1 top-1/2 -translate-y-1/2"
          aria-label={shown ? "Hide password" : "Show password"}
          aria-pressed={shown}
          onClick={() => setShown((s) => !s)}
        >
          <Icon as={shown ? EyeOff : Eye} size={18} />
        </button>
      </div>
      <FieldNote id={`${id}-note`} hint={isNew ? PASSWORD_RULE : undefined} error={error} reserve={reserve} />
    </div>
  );
};
