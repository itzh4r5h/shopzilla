import { useSearchParams } from "react-router";
import { formatINR, MONTHS } from "../lib/format";
import { EarningsChart } from "./EarningsChart";
import { SPLIT } from "../lib/charts";
import { Stat } from "./Stat";
import { Select } from "./Select";

const BY = [
  { value: "year", label: "By year" },
  { value: "month", label: "By month" },
  { value: "day", label: "By day" },
];

/** Earnings by year, month or day (api-guide §9), with the period in the URL. */
export const EarningsView = ({ earnings, title, earnedLabel = "Seller earnings", commissionLabel = "Commission" }) => {
  const [params, setParams] = useSearchParams();
  const set = (k, v) => {
    const next = new URLSearchParams(params);
    next.set(k, v);
    setParams(next, { preventScrollReset: true });
  };
  const thisYear = new Date().getFullYear();
  const key = earnings.by;
  const { total } = earnings;
  const unit = key === "year" ? "year" : key === "day" ? "day" : "month";
  const names = { sellerEarnings: earnedLabel, commission: commissionLabel };

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="h-section">{title}</h1>
        <div className="flex flex-wrap items-center gap-2">
          {BY.map((b) => (
            <button key={b.value} type="button" className="chip" aria-pressed={key === b.value} onClick={() => set("by", b.value)}>{b.label}</button>
          ))}
          {key !== "year" && (
            <Select label="Year" size="sm" value={earnings.year ?? thisYear} options={[thisYear, thisYear - 1, thisYear - 2]} onChange={(y) => set("year", y)} />
          )}
          {key === "day" && (
            <Select label="Month" size="sm" value={earnings.month} options={MONTHS.map((m, i) => ({ value: i + 1, label: m }))} onChange={(m) => set("month", m)} />
          )}
        </div>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
        <Stat index={0} label="Sales" value={formatINR(total.sales)} />
        <Stat index={1} label={earnedLabel} value={formatINR(total.sellerEarnings)} />
        <Stat index={2} label={commissionLabel} value={formatINR(total.commission)} hint={`${earnings.commissionPercent}% of each sale`} />
        <Stat index={3} label="Orders" value={total.orders} />
      </div>
      <section className="card card--flat p-6 md:p-8 flex flex-col gap-6" aria-labelledby="chart-title">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-3">
          <h2 id="chart-title" className="h-heading">Sales by {unit}.</h2>
          <Key names={names} />
        </div>
        <EarningsChart earnings={earnings} height={320} split labels={names} />
      </section>

    </div>
  );
};

/** Names the two colours of a sale in the chart. */
const Key = ({ names }) => (
  <ul className="flex flex-wrap gap-x-5 gap-y-2 text-label font-semibold" aria-label="Key">
    {SPLIT.map((s) => (
      <li key={s.field} className="flex items-center gap-2">
        <span className="size-3 rounded-[3px]" style={{ backgroundColor: `var(${s.color})` }} aria-hidden="true" />
        {names[s.field]}
      </li>
    ))}
  </ul>
);
