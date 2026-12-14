import Rating from "@mui/material/Rating";
import { Star } from "lucide-react";
import { Icon } from "./Icon";

/**
 * Star rating on Lucide stars. Read-only unless `name` and `onChange` are given.
 * `onHover(value)` reports the star under the pointer or keyboard focus (-1 when none).
 */
export const Stars = ({ value = 0, size = 16, name, onChange, onHover, readOnly = !onChange, precision = 0.5, label }) => (
  <Rating
    name={name}
    value={Number(value) || 0}
    precision={readOnly ? precision : 1}
    readOnly={readOnly}
    onChange={(_, v) => onChange?.(v)}
    onChangeActive={onHover ? (_, v) => onHover(v) : undefined}
    {...(label ? { "aria-label": label } : {})}
    icon={<Icon as={Star} size={size} fill="currentColor" />}
    emptyIcon={<Icon as={Star} size={size} className="text-rule" />}
    sx={{ gap: "2px", color: "var(--sz-color-primary)", "& .lucide": { stroke: "var(--sz-color-line)", strokeWidth: 1.75 } }}
  />
);
