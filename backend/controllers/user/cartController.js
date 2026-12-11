const { User } = require("../../models/user");
const { Variant } = require("../../models/product/Variant");
const { CustomError } = require("../../middlewares/error");
const catchAsyncErrors = require("../../middlewares/catchAsyncErrors");
const { validateQuantityAndStock } = require("../../utils/commonValidations");
const { sendResponse } = require("../../utils/response");


// ========================= ADD PRODUCT TO CART OR UPDATE PRODUCT QUANTITY =========================
exports.addProductToCartOrUpdateQuantity = catchAsyncErrors(
  async (req, res, next) => {
    const user = await User.findById(req.user._id);

    if (user.shippingAddress.length === 0) {
      return next(new CustomError("add address first", 400));
    }

    const variant = await Variant.findById(req.params.id);

    if (!variant) {
      return next(new CustomError("product not exists", 404));
    }

    const error =  validateQuantityAndStock(req,variant)
    if(error){
      return next(new CustomError(error,400))
    }

    const { quantity, colorIndex, sizeIndex } = req.body

    const isAdded = user.cartProducts.find(
      (cartProduct) =>
        cartProduct.variant.toString() === variant._id.toString() &&
        cartProduct.colorIndex === colorIndex
    );

    if (isAdded) {
      user.cartProducts.forEach((cartProduct) => {
        if (cartProduct.variant.toString() === variant._id.toString() &&
        cartProduct.colorIndex === colorIndex) {
          cartProduct.quantity = quantity;
          cartProduct.colorIndex = colorIndex;
          if (variant.needSize) {
            cartProduct.sizeIndex = sizeIndex;
          }
        }
      });
      await user.save({ validateBeforeSave: true });

      sendResponse(res, 200, {
        message: "cart updated",
        data: {
          updated: true,
        },
      });
    } else {
      if (variant.needSize) {
        user.cartProducts.push({
          variant: variant._id,
          needSize: variant.needSize,
          quantity,
          colorIndex,
          sizeIndex,
        });
      } else {
        user.cartProducts.push({
          variant: variant._id,
          needSize: variant.needSize,
          quantity,
          colorIndex,
        });
      }
      await user.save({ validateBeforeSave: true });

      sendResponse(res, 200, { message: "added to cart" });
    }
  }
);

// ========================= GET ALL PRODUCTS WHICH ARE ADDED IN CART =========================
exports.getAllProductsOfCart = catchAsyncErrors(async (req, res, next) => {
  const user = await User.findById(req.user._id).populate({
    path: "cartProducts.variant",
    populate: {
      path: "product",
    },
  });

  let cartProductsQuantity = 0;
  let totalPrice = 0;

  if (user.cartProducts.length > 0) {
    user.cartProducts.forEach((cartProduct) => {
      if (cartProduct.variant.needSize) {
        // checking if stock is greater or equal to selected product quantity
        // so that out of stock products will not count
        if (
          cartProduct.variant.images[cartProduct.colorIndex].sizes[
            cartProduct.sizeIndex
          ].stock >= cartProduct.quantity
        ) {
          cartProductsQuantity += cartProduct.quantity;
          totalPrice +=
            cartProduct.variant.images[cartProduct.colorIndex].price *
            cartProduct.quantity;
        }
      } else {
        // checking if stock is greater or equal to selected product quantity
        // so that out of stock products will not count
        if (
          cartProduct.variant.images[cartProduct.colorIndex].stock >=
          cartProduct.quantity
        ) {
          cartProductsQuantity += cartProduct.quantity;
          totalPrice +=
            cartProduct.variant.images[cartProduct.colorIndex].price *
            cartProduct.quantity;
        }
      }
    });
  }

  sendResponse(res, 200, {
    data: {
      cartProducts: user.cartProducts,
      cartProductsQuantity,
      totalPrice,
    },
  });
});

// ========================= REMOVE PRODUCT FROM CART =========================
exports.removeProductFromCart = catchAsyncErrors(async (req, res, next) => {
  const user = await User.findById(req.user._id);

  const variant = await Variant.findById(req.params.id);

  if (!variant) {
    return next(new CustomError("product not exists", 404));
  }

  const cartProducts = user.cartProducts.filter(
    (cartProduct) =>
      !(
        cartProduct.variant.toString() === variant._id.toString() &&
        cartProduct.colorIndex === Number(req.params.colorIndex)
      )
  );

  await User.findByIdAndUpdate(
    req.user._id,
    { cartProducts },
    { new: true, runValidators: true }
  );

  sendResponse(res, 200, { message: "removed from cart" });
});
