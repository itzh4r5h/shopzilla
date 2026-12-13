import { Bar } from "react-chartjs-2";
import { BarElement, CategoryScale, Chart, LinearScale, Tooltip } from "chart.js";
import { cssVar, formatINR, MONTHS } from "../lib/format";

Chart.register(BarElement, CategoryScale, LinearScale, Tooltip);

const label = (row, by) => (by === "year" ? String(row.year) : by === "day" ? String(row.day) : MONTHS[row.month - 1]);

/**
 * Bars of one earnings field per period (api-guide §9 earnings shape).
 * Colours are read from the tokens at draw time.
 */
export const EarningsChart = ({ earnings, field = "sales", height = 260 }) => {
  const { by, periods } = earnings;
  const data = {
    labels: periods.map((r) => label(r, by)),
    datasets: [
      {
        data: periods.map((r) => r[field]),
        backgroundColor: cssVar("--sz-color-primary"),
        hoverBackgroundColor: cssVar("--sz-color-primary-hover"),
        borderRadius: 8,
        borderSkipped: false,
        maxBarThickness: 36,
      },
    ],
  };
  const ink = cssVar("--sz-color-fg-muted");
  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: cssVar("--sz-color-inverse"),
        titleColor: cssVar("--sz-color-on-inverse"),
        bodyColor: cssVar("--sz-color-on-inverse"),
        callbacks: { label: (ctx) => formatINR(ctx.parsed.y) },
      },
    },
    scales: {
      x: { grid: { display: false }, ticks: { color: ink, font: { weight: 700 } } },
      y: { grid: { color: cssVar("--sz-color-rule") }, border: { display: false }, ticks: { color: ink, callback: (v) => formatINR(v) } },
    },
  };
  return (
    <div style={{ height }} role="img" aria-label={`${field} by ${by}: ${periods.map((r) => `${label(r, by)} ${formatINR(r[field])}`).join(", ")}`}>
      <Bar data={data} options={options} />
    </div>
  );
};
