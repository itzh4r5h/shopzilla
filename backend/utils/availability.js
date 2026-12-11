// why a variant can't be bought in this quantity right now, or null when it can.
// expects the variant with its product (status) populated
const unavailableReason = (variant, quantity) => {
  if (!variant.isActive || variant.product.status !== "active") return "this product is no longer available";
  if (variant.stock === 0) return "out of stock";
  if (quantity > variant.stock) return `only ${variant.stock} left in stock`;
  return null;
};

const roundMoney = (value) => Math.round(value * 100) / 100;

module.exports = { unavailableReason, roundMoney };
