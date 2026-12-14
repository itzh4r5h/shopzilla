import { ArrowRight } from "lucide-react";
import { Icon } from "./Icon";

/**
 * The seller's next-step button: "Mark as {status}" with an arrow. A long status ("out for delivery")
 * never runs out of the pill: the label breaks between "Mark as" and the status first, then inside the
 * status if it still does not fit, and the button grows taller instead.
 */
export const MarkAsButton = ({ status, block = false, className = "", ...rest }) => (
  <button className={`btn btn--primary btn--wrap ${block ? "btn--block" : ""} ${className}`} aria-label={`Mark as ${status}`} {...rest}>
    <span className="btn__label">
      <span>Mark as</span>
      <span>{status}</span>
    </span>
    <Icon as={ArrowRight} size={18} />
  </button>
);
