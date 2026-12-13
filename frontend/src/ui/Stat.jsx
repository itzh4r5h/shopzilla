/** One dashboard figure on a coloured card (DESIGN.md, Stat). */
const FILLS = ["card--primary", "card--highlight", "card--inverse", ""];

export const Stat = ({ label, value, index = 0, hint }) => (
  <div className={`card stat ${FILLS[index % FILLS.length]}`}>
    <span className="stat__label">{label}</span>
    <span className="stat__value">{value}</span>
    {hint && <span className="text-label font-semibold">{hint}</span>}
  </div>
);
