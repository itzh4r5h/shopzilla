import { Link } from "react-router";
import { Star } from "lucide-react";
import { Icon } from "./Icon";
import { PictureSlot } from "./PictureSlot";
import { formatINR } from "../lib/format";

/** Storefront product card (api-guide §6 card shape). Tilts alternate on the grid. */
export const ProductCard = ({ product, index = 0, tilt = true }) => {
  const { name, slug, brand, priceRange, inStock, rating, image } = product;
  const tiltClass = tilt ? (index % 2 ? "tilt-r lift" : "tilt-l lift") : "";
  return (
    <Link
      to={`/products/${slug}`}
      className={`card flex flex-col gap-3 min-w-0 no-underline text-ink ${tiltClass}`}
      aria-label={`${name}, from ${formatINR(priceRange?.min)}${inStock ? "" : ", out of stock"}`}
    >
      <div className="card__photo aspect-square">
        <PictureSlot src={image} tint={index} />
      </div>
      <div className="flex flex-col gap-1 px-1 pb-1 min-w-0">
        {brand && <span className="text-label font-bold text-muted">{brand}</span>}
        <h3 className="font-body text-lead font-bold leading-snug line-clamp-2 first-letter:uppercase">{name}</h3>
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          {inStock ? (
            <span className="price-tag text-lead">
              {priceRange?.min !== priceRange?.max && <span className="font-body text-label font-bold pr-1">from</span>}
              {formatINR(priceRange?.min)}
            </span>
          ) : (
            <span className="tag">Out of stock</span>
          )}
          {rating?.count > 0 && (
            <span className="inline-flex items-center gap-1 text-label font-bold">
              <Icon as={Star} size={16} className="text-primary" fill="currentColor" />
              {rating.average.toFixed(1)}
              <span className="text-muted font-semibold">({rating.count})</span>
            </span>
          )}
        </div>
      </div>
    </Link>
  );
};
