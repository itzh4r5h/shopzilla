// sales, the platform's commission and what sellers earn, from paid orders
const { Order } = require("../models/order-model");
const { roundMoney } = require("./availability");
const asyncHandler = require("./async-handler");
const { sendResponse } = require("./response");
const { validate } = require("../validators/order-validator");

const COMMISSION_PERCENT = 10; // of every product sold (price * quantity), taken from the seller's earnings
const TIMEZONE = process.env.REPORT_TIMEZONE || "Asia/Kolkata"; // what "a day" means in the reports

// the platform's cut of one product line
const commissionOf = (amount) => roundMoney((amount * COMMISSION_PERCENT) / 100);

// paid orders count as sales (paid orders are never cancelled today, this keeps it true if they are)
const SOLD = { isPaid: true, status: { $ne: "cancelled" } };

// order field -> report field; amounts are fixed on the order at checkout
const SUMMED = { sales: "totalPrice", commission: "commission", sellerEarnings: "sellerEarnings" };
const TOTALS = {
  orders: { $sum: 1 },
  ...Object.fromEntries(Object.entries(SUMMED).map(([key, field]) => [key, { $sum: `$${field}` }])),
};

const datePart = (operator) => ({ [operator]: { date: "$createdAt", timezone: TIMEZONE } });

const daysIn = (year, month) => new Date(Date.UTC(year, month, 0)).getUTCDate();

// the periods of a report: every year that has sales, the 12 months of a year, or the days of a month
const PERIODS = {
  year: { field: "year", match: () => ({}), buckets: (rows) => rows.map((row) => row._id) },
  month: { field: "month", match: ({ year }) => ({ year }), buckets: () => Array.from({ length: 12 }, (_, i) => i + 1) },
  day: {
    field: "day",
    match: ({ year, month }) => ({ year, month }),
    buckets: (rows, { year, month }) => Array.from({ length: daysIn(year, month) }, (_, i) => i + 1),
  },
};

// a report row from a group result (zeros when there is none)
const money = (row = {}) => ({
  orders: row.orders ?? 0,
  ...Object.fromEntries(Object.keys(SUMMED).map((key) => [key, roundMoney(row[key] ?? 0)])),
});

// adds report rows up
const addUp = (rows) =>
  money(rows.reduce((sum, row) => Object.fromEntries(Object.keys(TOTALS).map((key) => [key, (sum[key] ?? 0) + row[key]])), {}));

/**
 * earnings of the paid orders matching `match` (e.g. { seller: id }, {} for the whole platform)
 *   by: "year"  -> one row per year with sales
 *       "month" -> the 12 months of `year`
 *       "day"   -> the days of `month` in `year`
 * every row and the total: orders, sales (what buyers paid), commission (the platform's income, 10% of
 * every product sold), sellerEarnings (sales - commission, the sellers' income)
 */
const earningsReport = async (match, { by, year, month }) => {
  const period = PERIODS[by];

  const rows = await Order.aggregate([
    { $match: { ...match, ...SOLD } },
    { $addFields: { year: datePart("$year"), month: datePart("$month"), day: datePart("$dayOfMonth") } },
    { $match: period.match({ year, month }) },
    { $group: { _id: `$${period.field}`, ...TOTALS } },
    { $sort: { _id: 1 } },
  ]);

  const byPeriod = new Map(rows.map((row) => [row._id, row]));
  const periods = period.buckets(rows, { year, month }).map((value) => ({ [by]: value, ...money(byPeriod.get(value)) }));

  return { by, year: by === "year" ? undefined : year, month: by === "day" ? month : undefined, total: addUp(rows), periods };
};

// all time totals of these sellers, as a Map of seller id -> totals (zeros for sellers without sales)
const earningsBySeller = async (sellerIds) => {
  const rows = await Order.aggregate([
    { $match: { seller: { $in: sellerIds }, ...SOLD } },
    { $group: { _id: "$seller", ...TOTALS } },
  ]);
  const bySeller = new Map(rows.map((row) => [String(row._id), row]));
  return new Map(sellerIds.map((id) => [String(id), money(bySeller.get(String(id)))]));
};

// a controller sending the report for the orders matchFor(req) returns (query: ?by, ?year, ?month)
const earningsHandler = (matchFor) =>
  asyncHandler(async (req, res) => {
    const query = validate("earnings", req.query);
    const report = await earningsReport(await matchFor(req), query);
    sendResponse(res, 200, { data: { commissionPercent: COMMISSION_PERCENT, ...report } });
  });

module.exports = { commissionOf, earningsBySeller, earningsHandler };
