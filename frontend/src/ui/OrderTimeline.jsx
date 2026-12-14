import { Check, X } from "lucide-react";
import { Icon } from "./Icon";
import { ORDER_STATUSES, formatDate } from "../lib/format";

/**
 * The tracking line from `statusHistory`: done steps marked, the rest waiting.
 * `across` lays the steps out in a row from lg up (a page-wide tracker); on a tablet six steps
 * in a row squeeze each date onto four lines, so it stays a column there.
 */
export const OrderTimeline = ({ order, across = false }) => {
  const lg = (cls) => (across ? cls : "");
  const reached = Object.fromEntries(order.statusHistory.map((h) => [h.status, h.at]));
  const steps = order.status === "cancelled" ? [...ORDER_STATUSES.filter((s) => reached[s]), "cancelled"] : ORDER_STATUSES;
  return (
    <ol className={`flex flex-col ${lg("lg:grid lg:grid-flow-col lg:auto-cols-fr")}`}>
      {steps.map((s, i) => {
        const at = reached[s];
        const done = Boolean(at);
        const cancelled = s === "cancelled";
        return (
          <li key={s} className={`grid grid-cols-[2.25rem_minmax(0,1fr)] gap-3 ${lg("lg:flex lg:flex-col lg:gap-2")}`}>
            <span className={`flex flex-col items-center ${lg("lg:flex-row")}`}>
              <span
                className={`grid place-items-center size-9 rounded-pill ${cancelled ? "bg-danger text-on-accent" : done ? "bg-highlight text-on-highlight shadow-selected" : "bg-surface text-muted border-2 border-dashed border-rule"}`}
              >
                {cancelled ? <Icon as={X} size={16} /> : done ? <Icon as={Check} size={16} /> : <span className="text-label font-bold">{i + 1}</span>}
              </span>
              {i < steps.length - 1 && <span className={`w-0.5 flex-1 min-h-6 ${lg("lg:w-auto lg:h-0.5 lg:min-h-0 lg:mx-2")} ${done && reached[steps[i + 1]] ? "bg-ink" : "bg-rule"}`} />}
            </span>
            <span className={`pb-5 pt-1.5 ${lg("lg:p-0 lg:pr-2")}`}>
              <span className={`block font-bold first-letter:uppercase ${done ? "text-ink" : "text-muted"}`}>{s}</span>
              {at && <span className="block text-label text-muted">{formatDate(at, true)}</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
};
