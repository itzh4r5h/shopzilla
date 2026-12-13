import { Bar } from "react-chartjs-2";
import { BarElement, CategoryScale, Chart, LinearScale, Tooltip } from "chart.js";
import { cssVar, formatINR, formatINRShort, MONTHS } from "../lib/format";
import { SPLIT } from "../lib/charts";

Chart.register(BarElement, CategoryScale, LinearScale, Tooltip);

const label = (row, by) => (by === "year" ? String(row.year) : by === "day" ? String(row.day) : MONTHS[row.month - 1]);

/**
 * Bars of one earnings field per period (api-guide §9 earnings shape), or with `split`
 * each sale as the seller's part with the commission stacked on top (`labels` names the parts).
 * Colours are read from the tokens at draw time.
 */
export const EarningsChart = ({ earnings, field = "sales", height = 260, split = false, labels = {} }) => {
  const { by, periods } = earnings;
  const surface = cssVar("--sz-color-surface");
  const series = split
    ? SPLIT.map((s, i) => ({
        label: labels[s.field] ?? s.field,
        data: periods.map((r) => r[s.field]),
        backgroundColor: cssVar(s.color),
        // A 2px surface gap between the parts; only the top of the bar is rounded.
        borderColor: surface,
        borderWidth: i === 0 ? 0 : { bottom: 2 },
        borderRadius: i === SPLIT.length - 1 ? { topLeft: 4, topRight: 4 } : 0,
        borderSkipped: false,
        maxBarThickness: 36,
      }))
    : [
        {
          data: periods.map((r) => r[field]),
          backgroundColor: cssVar("--sz-color-primary"),
          hoverBackgroundColor: cssVar("--sz-color-primary-hover"),
          borderRadius: 8,
          borderSkipped: false,
          maxBarThickness: 36,
        },
      ];
  // Axis numbers in the body ink, bold and a step larger, so the scale reads at a glance.
  const ink = cssVar("--sz-color-fg");
  const tick = { family: cssVar("--sz-font-body"), size: 13, weight: 700 };
  const options = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: split ? { mode: "index", intersect: false } : undefined,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: cssVar("--sz-color-inverse"),
        titleColor: cssVar("--sz-color-on-inverse"),
        bodyColor: cssVar("--sz-color-on-inverse"),
        footerColor: cssVar("--sz-color-on-inverse"),
        padding: 10,
        boxPadding: 4,
        callbacks: {
          label: (ctx) => (split ? `${ctx.dataset.label}: ${formatINR(ctx.parsed.y)}` : formatINR(ctx.parsed.y)),
          footer: split ? (items) => `Sales: ${formatINR(periods[items[0].dataIndex].sales)}` : undefined,
        },
      },
    },
    scales: {
      x: { stacked: split, grid: { display: false }, border: { color: cssVar("--sz-color-line") }, ticks: { color: ink, font: tick } },
      y: {
        stacked: split,
        beginAtZero: true,
        grid: { color: cssVar("--sz-color-rule") },
        border: { display: false },
        ticks: { color: ink, font: tick, padding: 8, maxTicksLimit: 6, callback: (v) => formatINRShort(v) },
      },
    },
  };
  const said = split ? "sales split into " + SPLIT.map((s) => labels[s.field] ?? s.field).join(" and ") : field;
  return (
    <div style={{ height }} role="img" aria-label={`${said}, by ${by}: ${periods.filter((r) => r.sales).map((r) => `${label(r, by)} ${formatINR(r.sales)}`).join(", ") || "no sales"}.`}>
      <Bar data={{ labels: periods.map((r) => label(r, by)), datasets: series }} options={options} />
    </div>
  );
};
