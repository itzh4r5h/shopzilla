import { Package } from "lucide-react";
import { Icon } from "./Icon";

const TINTS = ["bg-slot text-ink", "bg-primary-soft text-ink", "bg-info-soft text-accent", "bg-band text-ink"];

/**
 * A product picture, or, when the seller hasn't uploaded one, a tinted tile
 * with an icon so the grid never shows an empty box.
 */
export const PictureSlot = ({ src, alt = "", icon = Package, tint = 0, className = "", iconSize = 48 }) =>
  src ? (
    <img src={src} alt={alt} loading="lazy" className={`w-full h-full object-cover ${className}`} />
  ) : (
    <div className={`w-full h-full grid place-items-center ${TINTS[tint % TINTS.length]} ${className}`}>
      <Icon as={icon} size={iconSize} />
    </div>
  );
