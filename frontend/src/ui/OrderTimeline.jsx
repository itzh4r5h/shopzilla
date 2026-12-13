import { Check, X } from "lucide-react";
import { Icon } from "./Icon";
import { ORDER_STATUSES, formatDate } from "../lib/format";

/** The tracking line from `statusHistory`: done steps on lime, the rest waiting. */
export const OrderTimeline = ({ order }) => {
  const reached = Object.fromEntries(order.statusHistory.map((h) => [h.status, h.at]));
  const steps = order.status === "cancelled" ? [...ORDER_STATUSES.filter((s) => reached[s]), "cancelled"] : ORDER_STATUSES;
  return (
    <ol className="flex flex-col gap-0">
      {steps.map((s, i) => {
        const at = reached[s];
        const done = Boolean(at);
        const cancelled = s === "cancelled";
        return (
          <li key={s} className="grid grid-cols-[2.25rem_minmax(0,1fr)] gap-3">
            <span className="flex flex-col items-center">
              <span
                className={`grid place-items-center size-9 rounded-pill ${cancelled ? "bg-danger text-on-primary" : done ? "bg-highlight text-on-highlight shadow-selected" : "bg-surface text-muted border-2 border-dashed border-rule"}`}
              >
                {cancelled ? <Icon as={X} size={16} /> : done ? <Icon as={Check} size={16} /> : <span className="text-label font-bold">{i + 1}</span>}
              </span>
              {i < steps.length - 1 && <span className={`w-0.5 flex-1 min-h-6 ${done && reached[steps[i + 1]] ? "bg-ink" : "bg-rule"}`} />}
            </span>
            <span className="pb-5 pt-1.5">
              <span className={`block font-bold first-letter:uppercase ${done ? "text-ink" : "text-muted"}`}>{s}</span>
              {at && <span className="block text-label text-muted">{formatDate(at, true)}</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
};
