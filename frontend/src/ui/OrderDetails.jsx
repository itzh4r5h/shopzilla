import { Link } from "react-router";
import { MapPin, ShoppingBag } from "lucide-react";
import { formatDate, formatINR, optionText } from "../lib/format";
import { Icon } from "./Icon";
import { PictureSlot } from "./PictureSlot";
import { OrderTimeline } from "./OrderTimeline";

/**
 * One order in full, as the buyer and the seller see it: the tracker across the top,
 * the items beside the money and the delivery address.
 *
 * - `action`: shown beside the tracker, e.g. the seller's "Mark as shipped" button.
 * - `itemNote(item)`: an extra line under an item (the buyer's review link, the seller's SKU).
 * - `itemLink(item)`: where an item's name links to, if anywhere.
 * - `rows`: the money lines, `[label, value]`; `total`: `[label, value]`, set large.
 * - `addressNote`: a line under the address (the seller sees who the buyer is).
 */
export const OrderDetails = ({ order, action, itemNote, itemLink, rows, total, addressNote }) => {
  const a = order.shippingAddress;
  const count = order.items.reduce((n, it) => n + it.quantity, 0);
  return (
    <>
      <section className="card p-6 md:p-8 flex flex-col gap-5 mb-8" aria-labelledby="status-title">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <div>
            <h2 id="status-title" className="h-heading">Order status.</h2>
            <p className="text-label text-muted">Placed {formatDate(order.createdAt, true)}</p>
          </div>
          {action}
        </div>
        <OrderTimeline order={order} across />
        {order.cancelReason && <p className="tag tag--danger whitespace-normal w-fit">{order.cancelReason}</p>}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,26rem)] gap-8 items-start lg:items-stretch">
        {/* From lg the card takes the height of the two cards beside it (it adds none of its own), and the list scrolls. */}
        <section className="card p-0 lg:relative lg:min-h-80" aria-labelledby="items-title">
          <div className="flex flex-col gap-2 p-6 md:p-8 lg:absolute lg:inset-0">
            <div className="flex items-baseline justify-between gap-4 shrink-0">
              <h2 id="items-title" className="h-heading flex items-center gap-3">
                <Icon as={ShoppingBag} size={24} />
                Items.
              </h2>
              <span className="text-label font-bold text-muted">{count} in this order</span>
            </div>
            <ul className="filter-rail flex flex-col lg:flex-1 lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain lg:pr-4" tabIndex={0} aria-label="Items in this order">
              {order.items.map((it, i) => {
                const to = itemLink?.(it);
                return (
                  <li key={it.variant} className="flex items-center gap-4 py-4 border-t-2 border-dashed border-line first:border-t-0 last:pb-0">
                    <span className="card__photo size-16 shrink-0"><PictureSlot src={it.image} tint={i} iconSize={24} /></span>
                    <span className="flex-1 min-w-0 flex flex-col gap-0.5">
                      {to ? (
                        <Link to={to} className="font-bold text-ink no-underline hover:underline line-clamp-2 first-letter:uppercase">{it.name}</Link>
                      ) : (
                        <span className="font-bold line-clamp-2 first-letter:uppercase">{it.name}</span>
                      )}
                      <span className="text-label text-muted">{[optionText(it.optionValues), `qty ${it.quantity}`].filter(Boolean).join(", ")}</span>
                      {itemNote?.(it)}
                    </span>
                    <span className="figure font-bold">{formatINR(it.price * it.quantity)}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        <aside className="flex flex-col gap-8">
          <section className="card card--highlight p-6 md:p-8 flex flex-col gap-5" aria-labelledby="money-title">
            <h2 id="money-title" className="h-heading">Summary.</h2>
            <dl className="flex flex-col gap-2 font-semibold">
              {rows.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4"><dt>{label}</dt><dd className="text-right">{value}</dd></div>
              ))}
            </dl>
            <hr className="border-0 border-t-2 border-dashed border-ink/30" />
            <p className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
              <span className="font-bold whitespace-nowrap">{total[0]}</span>
              <span className="font-display text-heading sm:text-display leading-none">{total[1]}</span>
            </p>
          </section>
          <section className="card p-6 md:p-8 flex flex-col gap-2" aria-labelledby="address-title">
            <h2 id="address-title" className="h-heading flex items-center gap-3 pb-1">
              <Icon as={MapPin} size={24} />
              Delivery address.
            </h2>
            <p className="font-bold text-ink">{a.name}</p>
            <p>{a.address}, {a.city}, {a.state} {a.pinCode}</p>
            <p className="text-label">Phone {a.mobileNumber}</p>
            {addressNote && <p className="text-label text-muted pt-2">{addressNote}</p>}
          </section>
        </aside>
      </div>
    </>
  );
};
