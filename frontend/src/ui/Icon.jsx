/**
 * The one way to draw an icon (DESIGN.md, Icons): Lucide only, sizes
 * 16/20/24/32, currentColor. The stroke comes from the --icon-stroke token
 * (components.css). Decorative unless given a label.
 *
 *   <Icon as={ShoppingCart} />            decorative, 20px
 *   <Icon as={Star} size={16} label="4 stars" />
 */
export const Icon = ({ as: Glyph, size = 20, label, className = "", ...rest }) => (
  <Glyph
    size={size}
    className={`shrink-0 ${className}`}
    {...(label ? { "aria-label": label, role: "img" } : { "aria-hidden": true, focusable: false })}
    {...rest}
  />
);
