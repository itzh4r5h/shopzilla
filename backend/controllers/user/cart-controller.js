const { Cart, CART_LIMITS } = require("../../models/cart-model");
const { Variant } = require("../../models/product/variant-model");
const { CustomError } = require("../../middlewares/error-middleware");
const asyncHandler = require("../../utils/async-handler");
const { sendResponse } = require("../../utils/response");
const { variantImage } = require("../../utils/product-media");
const { validate } = require("../../validators/cart-validator");

// =========================== HELPERS ====================================

const roundMoney = (value) => Math.round(value * 100) / 100;

// why a cart item can't be bought right now, or null when it can
const unavailableReason = (variant, quantity) => {
  if (!variant.isActive || variant.product.status !== "active") return "this product is no longer available";
  if (variant.stock === 0) return "out of stock";
  if (quantity > variant.stock) return `only ${variant.stock} left in stock`;
  return null;
};

// a variant that can be added to a cart: active, of an active product, not the buyer's own
const findBuyableVariant = async (variantId, user) => {
  const variant = await Variant.findById(variantId).populate("product", "status");

  if (!variant || !variant.product) {
    throw new CustomError("product not found", 404);
  }
  if (String(variant.seller) === String(user._id)) {
    throw new CustomError("you can't buy your own product", 400);
  }

  return variant;
};

// throws when the quantity can't be put in the cart
const ensureCanHold = (variant, quantity) => {
  const reason = unavailableReason(variant, quantity);
  if (reason) {
    throw new CustomError(reason, 400);
  }
  if (quantity > CART_LIMITS.MAX_QUANTITY) {
    throw new CustomError(`you can buy at most ${CART_LIMITS.MAX_QUANTITY} of one item`, 400);
  }
};

const findCartItem = (cart, variantId) => {
  const item = cart.items.find((cartItem) => String(cartItem.variant) === String(variantId));
  if (!item) {
    throw new CustomError("this item is not in your cart", 404);
  }
  return item;
};

// the cart as the buyer sees it: live price and stock, and totals of what can be bought now.
// items whose variant or product was deleted are dropped from the cart
const cartView = async (cart) => {
  const variantIds = cart.items.map((item) => item.variant);
  const variants = await Variant.find({ _id: { $in: variantIds } })
    .select("product optionValues sku price mrp stock isActive")
    .populate("product", "name slug brand status options media")
    .lean();
  const byId = new Map(variants.map((variant) => [String(variant._id), variant]));

  const items = [];
  const gone = [];
  const summary = { itemsCount: 0, totalQuantity: 0, subtotal: 0, mrpTotal: 0, savings: 0 };

  for (const { variant: variantId, quantity, addedAt } of cart.items) {
    const variant = byId.get(String(variantId));
    if (!variant || !variant.product) {
      gone.push(variantId);
      continue;
    }

    const { product } = variant;
    const reason = unavailableReason(variant, quantity);
    const lineTotal = roundMoney(variant.price * quantity);

    items.push({
      variant: variant._id,
      product: { _id: product._id, name: product.name, slug: product.slug, brand: product.brand },
      optionValues: variant.optionValues,
      sku: variant.sku,
      image: variantImage(product, variant.optionValues),
      price: variant.price,
      mrp: variant.mrp ?? null,
      stock: variant.stock,
      quantity,
      lineTotal,
      available: !reason,
      message: reason,
      addedAt,
    });

    if (!reason) {
      summary.itemsCount += 1;
      summary.totalQuantity += quantity;
      summary.subtotal += lineTotal;
      summary.mrpTotal += (variant.mrp ?? variant.price) * quantity;
    }
  }

  if (gone.length) {
    await Cart.updateOne({ _id: cart._id }, { $pull: { items: { variant: { $in: gone } } } });
  }

  summary.subtotal = roundMoney(summary.subtotal);
  summary.mrpTotal = roundMoney(summary.mrpTotal);
  summary.savings = roundMoney(summary.mrpTotal - summary.subtotal);

  return { items, summary };
};

const sendCart = async (res, cart, message) =>
  sendResponse(res, 200, { message, data: { cart: await cartView(cart) } });

// ========================= GET CART =========================
exports.getCart = asyncHandler(async (req, res) => {
  const cart = await Cart.forUser(req.user._id);
  await sendCart(res, cart);
});

// ========================= ADD TO CART (adds to the quantity if already there) =========================
exports.addToCart = asyncHandler(async (req, res) => {
  const { variantId, quantity } = validate("addItem", req.body);

  const variant = await findBuyableVariant(variantId, req.user);
  const cart = await Cart.forUser(req.user._id);
  const existing = cart.items.find((item) => String(item.variant) === String(variant._id));

  if (!existing && cart.items.length >= CART_LIMITS.MAX_ITEMS) {
    throw new CustomError(`your cart can hold at most ${CART_LIMITS.MAX_ITEMS} items`, 400);
  }

  const nextQuantity = (existing?.quantity ?? 0) + quantity;
  ensureCanHold(variant, nextQuantity);

  if (existing) {
    existing.quantity = nextQuantity;
  } else {
    cart.items.push({ variant: variant._id, quantity });
  }
  await cart.save();

  await sendCart(res, cart, "added to cart");
});

// ========================= CHANGE QUANTITY =========================
exports.updateCartItem = asyncHandler(async (req, res) => {
  const { quantity } = validate("updateItem", req.body);

  const cart = await Cart.forUser(req.user._id);
  const item = findCartItem(cart, req.params.variantId);
  const variant = await findBuyableVariant(item.variant, req.user);

  ensureCanHold(variant, quantity);
  item.quantity = quantity;
  await cart.save();

  await sendCart(res, cart, "cart updated");
});

// ========================= REMOVE FROM CART =========================
exports.removeCartItem = asyncHandler(async (req, res) => {
  const cart = await Cart.forUser(req.user._id);
  const item = findCartItem(cart, req.params.variantId);

  cart.items.splice(cart.items.indexOf(item), 1);
  await cart.save();

  await sendCart(res, cart, "removed from cart");
});

// ========================= EMPTY CART =========================
exports.clearCart = asyncHandler(async (req, res) => {
  const cart = await Cart.findOneAndUpdate(
    { user: req.user._id },
    { $set: { items: [] } },
    { upsert: true, new: true }
  );

  await sendCart(res, cart, "cart cleared");
});
