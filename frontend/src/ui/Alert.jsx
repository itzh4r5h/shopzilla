import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";
import { Icon } from "./Icon";

const ICONS = { danger: CircleAlert, warning: TriangleAlert, info: Info, success: CircleCheck };

/**
 * What happened on a form or a page, and what to do next (DESIGN.md, Alert): an icon, a title,
 * a line of detail and an optional next step. Problems are announced at once (role="alert");
 * good news waits its turn (role="status"). Pass `ref` to move focus here after a failed submit,
 * so the keyboard and the screen reader land on the message, and Tab reaches its next step.
 * `panel` sets it as a sticker card, for the status slot beside a form (AuthLayout).
 */
export const Alert = ({ tone = "danger", title, children, action, panel = false, ref }) => (
  <div ref={ref} tabIndex={-1} role={tone === "success" ? "status" : "alert"} className={`alert alert--${tone}${panel ? " alert--panel" : ""}`}>
    <Icon as={ICONS[tone]} size={panel ? 24 : 20} className="alert__icon" />
    <p className="alert__title">{title}</p>
    {children && <p className="col-start-2">{children}</p>}
    {action && <p className="col-start-2 flex flex-wrap gap-x-4 gap-y-1 pt-1">{action}</p>}
  </div>
);
