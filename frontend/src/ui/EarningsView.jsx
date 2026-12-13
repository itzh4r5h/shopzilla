import { useSearchParams } from "react-router";
import { formatINR, MONTHS } from "../lib/format";
import { EarningsChart } from "./EarningsChart";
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
      <section className="card card--flat">
        <EarningsChart earnings={earnings} height={300} />
      </section>
      <div className="card card--flat p-0 overflow-x-auto">
        <table className="table">
          <thead><tr><th>{key === "year" ? "Year" : key === "day" ? "Day" : "Month"}</th><th className="text-right">Orders</th><th className="text-right">Sales</th><th className="text-right">{commissionLabel}</th><th className="text-right">{earnedLabel}</th></tr></thead>
          <tbody>
            {earnings.periods.map((r) => (
              <tr key={r[key]}>
                <td className="font-bold">{key === "month" ? MONTHS[r.month - 1] : r[key]}</td>
                <td className="text-right">{r.orders}</td>
                <td className="text-right">{formatINR(r.sales)}</td>
                <td className="text-right">{formatINR(r.commission)}</td>
                <td className="text-right">{formatINR(r.sellerEarnings)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
