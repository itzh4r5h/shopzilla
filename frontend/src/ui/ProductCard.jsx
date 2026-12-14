import { Link } from "react-router";
import { ArrowRight, Star } from "lucide-react";
import { Icon } from "./Icon";
import { PictureSlot } from "./PictureSlot";
import { formatINR } from "../lib/format";

/**
 * Storefront product card (api-guide §6 card shape): the photo on a tinted
 * panel with the rating on it, then the name and the price. The whole card is
 * one link; the yellow button only shows where it goes.
 */
export const ProductCard = ({ product, index = 0 }) => {
  const { name, slug, brand, priceRange, inStock, rating, image } = product;
  const ranged = priceRange?.min !== priceRange?.max;
  return (
    <Link
      to={`/products/${slug}`}
      className="@container card lift group h-full flex flex-col gap-3 p-3 min-w-0 no-underline text-ink"
      aria-label={`${name}, from ${formatINR(priceRange?.min)}${inStock ? "" : ", out of stock"}`}
    >
      <div className="card__photo relative aspect-square">
        <PictureSlot src={image} tint={index} />
        {rating?.count > 0 && (
          <span className="absolute top-2 left-2 inline-flex items-center gap-1 h-7 px-2.5 rounded-pill bg-surface border-2 border-line text-label font-semibold">
            <Icon as={Star} size={14} className="text-primary stroke-ink" fill="currentColor" />
            {rating.average.toFixed(1)}
          </span>
        )}
      </div>
      <div className="flex flex-col gap-1 px-1 min-w-0 flex-1">
        {brand && <span className="text-label text-muted">{brand}</span>}
        <h3 className="font-body text-body md:text-lead font-semibold leading-snug line-clamp-2 first-letter:uppercase">{name}</h3>
      </div>
      <div className="flex items-end justify-between gap-2 px-1 pb-1">
        {inStock ? (
          <span className="flex flex-col">
            {ranged && <span className="text-caption text-muted">from</span>}
            <span className="price-tag text-lead @[8.5rem]:text-title">{formatINR(priceRange?.min)}</span>
          </span>
        ) : (
          <span className="tag tag--neutral">Out of stock</span>
        )}
        {/* Shown once the card has room for it beside a long price (phones get the price alone). */}
        <span aria-hidden="true" className="hidden @[11rem]:grid place-items-center size-10 shrink-0 rounded-pill bg-primary text-on-primary border-2 border-line transition-transform duration-150 group-hover:-translate-y-0.5">
          <Icon as={ArrowRight} size={18} />
        </span>
      </div>
    </Link>
  );
};
