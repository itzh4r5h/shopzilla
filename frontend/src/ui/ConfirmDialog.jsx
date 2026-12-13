import MuiDialog from "@mui/material/Dialog";
import { Trash2 } from "lucide-react";
import { useCallback, useId, useMemo, useRef, useState } from "react";
import { ConfirmContext } from "../hooks/useConfirm";
import { Icon } from "./Icon";

/**
 * The app's own confirm step for deletes (DESIGN.md, Confirm dialog), in place
 * of the browser's `confirm()`. Mount once, near the root.
 */
export const ConfirmProvider = ({ children }) => {
  const [ask, setAsk] = useState(null); // { title, body, action } while open
  const settle = useRef(null);
  const titleId = useId();
  const bodyId = useId();

  const confirm = useCallback(
    (opts) =>
      new Promise((resolve) => {
        settle.current?.(false); // a second ask cancels the first
        settle.current = resolve;
        setAsk({ action: "Delete", ...opts });
      }),
    []
  );

  const close = (answer) => {
    settle.current?.(answer);
    settle.current = null;
    setAsk(null);
  };

  const value = useMemo(() => {
    /** onClick for a submit button in a form: ask first, then submit with the same button (its name and value). */
    const guard = (opts) => async (e) => {
      const button = e.currentTarget;
      e.preventDefault();
      if (await confirm(opts)) button.form?.requestSubmit(button);
    };
    return { confirm, guard };
  }, [confirm]);

  return (
    <ConfirmContext.Provider value={value}>
      {children}
      <MuiDialog
        open={Boolean(ask)}
        onClose={() => close(false)}
        fullWidth
        maxWidth="xs"
        aria-labelledby={titleId}
        aria-describedby={ask?.body ? bodyId : undefined}
        slotProps={{ paper: { role: "alertdialog", sx: { m: 1.5 } } }}
      >
        {ask && (
          <div className="p-6 flex flex-col gap-5">
            <span className="confirm__mark" aria-hidden="true">
              <Icon as={Trash2} size={24} />
            </span>
            <div className="flex flex-col gap-2">
              <h2 id={titleId} className="h-heading">{ask.title}</h2>
              {ask.body && <p id={bodyId} className="text-body">{ask.body}</p>}
            </div>
            <div className="flex flex-wrap-reverse justify-end gap-3">
              <button type="button" className="btn btn--ghost" autoFocus onClick={() => close(false)}>Cancel</button>
              <button type="button" className="btn btn--danger" onClick={() => close(true)}>
                <Icon as={Trash2} size={18} />
                {ask.action}
              </button>
            </div>
          </div>
        )}
      </MuiDialog>
    </ConfirmContext.Provider>
  );
};
