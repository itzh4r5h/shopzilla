import MuiDialog from "@mui/material/Dialog";
import { X } from "lucide-react";
import { useId } from "react";
import { Icon } from "./Icon";

/** Die-cut dialog (DESIGN.md, Dialog). Title is an h2 in the display face. */
export const Dialog = ({ open, onClose, title, children, wide = false }) => {
  const id = useId();
  return (
    <MuiDialog
      open={open}
      onClose={onClose}
      aria-labelledby={id}
      scroll="paper"
      fullWidth
      maxWidth={wide ? "md" : "sm"}
      // 12px from the screen edges on phones. fullWidth alone keeps 32px a side, which leaves a
      // 360px phone a 296px dialog; maxWidth still caps it on larger screens.
      slotProps={{ paper: { sx: { m: 1.5, width: "calc(100% - 24px)", maxHeight: "calc(100% - 24px)" } } }}
    >
      <div className="flex items-start justify-between gap-4 p-5 pb-2">
        <h2 id={id} className="h-heading">{title}</h2>
        <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>
          <Icon as={X} />
        </button>
      </div>
      <div className="px-5 pb-5 overflow-y-auto flex flex-col min-h-0">{children}</div>
    </MuiDialog>
  );
};
