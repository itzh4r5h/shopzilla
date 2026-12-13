import { Package } from "lucide-react";
import { Icon } from "./Icon";

const TINTS = ["bg-slot text-primary", "bg-highlight-soft text-ink", "bg-band text-primary-hover"];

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
