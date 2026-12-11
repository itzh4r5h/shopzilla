const { User } = require("../../models/user");
const { Variant } = require("../../models/product/Variant");
const { Order } = require("../../models/Order");
const { CustomError } = require("../../middlewares/error");
const catchAsyncErrors = require("../../middlewares/catchAsyncErrors");
const { Payment } = require("../../models/Payment");
const { validateQuantityAndStock } = require("../../utils/commonValidations");
const { sendResponse } = require("../../utils/response");

// ========================== CREATE NEW ORDER FROM CART PRODUCTS ================================
exports.createNewOrder = catchAsyncErrors(async (req, res, next) => {
  const user = await User.findById(req.user._id).populate({
    path: "cartProducts.variant",
    populate: {
      path: "product",
    },
  });

  if (user.shippingAddress.length === 0) {
    return next(new CustomError("add address first", 400));
  }

  const { buyNow } = req.body;

  const shippingAddressIndex = user.shippingAddressIndex;

  const shippingAddress =
    user.shippingAddress[Number(shippingAddressIndex) - 1];

  const orderItems = [];
  let itemsPrice = 0;

  // if user directly buy product without adding into cart
  if (buyNow) {
    const variant = await Variant.findById(req.params.id).populate("product");

    if (!variant) {
      return next(new CustomError("product not exists", 404));
    }

    const error = validateQuantityAndStock(req, variant);
    if (error) {
      return next(new CustomError(error, 400));
    }

    const { quantity, colorIndex, sizeIndex } = req.body;
    const item = {
      needSize: variant.needSize,
      colorIndex,
      name: variant.product.name,
      quantity: Number(quantity),
      price: variant.images[colorIndex].price,
      image: variant.images[colorIndex].files[0].url,
      variantId: variant._id,
      productId: variant.product._id,
    };

    if (variant.needSize) {
      item.size = variant.images[colorIndex].sizes[sizeIndex].size;
      item.sizeIndex = sizeIndex;
    }

    orderItems.push(item);
    itemsPrice = item.price * item.quantity;
    // condition ends here
  } else {
    // else if checkout from cart
    user.cartProducts.forEach((cartProduct) => {
      const { variant, colorIndex, sizeIndex, quantity } = cartProduct;

      const item = {
        needSize: variant.needSize,
        colorIndex,
        name: variant.product.name,
        quantity,
        price: variant.images[colorIndex].price,
        image: variant.images[colorIndex].files[0].url,
        variantId: variant._id,
        productId: variant.product._id,
      };

      // if need size is true
      if (variant.needSize) {
        // checking if stock is available as per selected quantity
        if (variant.images[colorIndex].sizes[sizeIndex].stock >= quantity) {
          item.size = variant.images[colorIndex].sizes[sizeIndex].size;
          item.sizeIndex = sizeIndex;
          orderItems.push(item);
        }
      } else {
        // if need size is not true
        // checking if stock is available as per selected quantity
        if (variant.images[colorIndex].stock >= quantity) {
          orderItems.push(item);
        }
      }
      itemsPrice += item.price * item.quantity;
    });
  }

  const shippingPrice = itemsPrice > 500 ? 0 : 79;
  const totalPrice = itemsPrice + shippingPrice;

  if (orderItems.length < 1) {
    return next(new CustomError("not enough stock"));
  }

  const order = await Order.create({
    shippingAddress,
    orderItems,
    itemsPrice,
    shippingPrice,
    totalPrice,
    user: req.user._id,
  });

  sendResponse(res, 201, {
    data: {
      orderId: order._id,
    },
  });
});

// ========================== GET MY ORDER ================================
exports.getMyOrder = catchAsyncErrors(async (req, res, next) => {
  const order = await Order.findOne({
    user: req.user._id,
    _id: req.params.id,
    orderStatus: { $ne: "pending" },
  });

  if (!order) {
    return next(new CustomError("order not exists", 404));
  }

  let orderQuantity = 0;

  order.orderItems.forEach((item) => {
    orderQuantity += item.quantity;
  });

  sendResponse(res, 200, {
    data: {
      order,
      orderQuantity,
    },
  });
});

// ========================== GET MY ALL ORDERS ================================
exports.getMyAllOrders = catchAsyncErrors(async (req, res, next) => {
  const orders = await Order.find({
    user: req.user._id,
    orderStatus: {
      $in: [
        "confirmed",
        "processing",
        "shipped",
        "dispatched",
        "out for delivery",
        "delivered",
      ],
    },
  });

  if (!orders) {
    return next(new CustomError("orders not exists", 404));
  }

  sendResponse(res, 200, {
    data: {
      orders,
    },
  });
});

// ========================== ADMIN -- GET TOTAL NUBMER OF ORDERS ================================
exports.getTotalNumberOfOrders = catchAsyncErrors(async (req, res, next) => {
  const totalOrders = await Order.countDocuments({
    orderStatus: { $ne: "pending" },
  });

  sendResponse(res, 200, {
    data: {
      totalOrders,
    },
  });
});

// ========================== ADMIN -- GET ALL ORDERS ================================
exports.getAllOrders = catchAsyncErrors(async (req, res, next) => {
  const orders = await Order.find({
    orderStatus: req.params.status.toLowerCase(),
  });

  if (!orders) {
    return next(new CustomError("orders not exists", 404));
  }

  sendResponse(res, 200, {
    data: {
      orders,
    },
  });
});

// ========================== ADMIN -- UPDATE ORDER STATUS ================================
exports.updateOrderStatus = catchAsyncErrors(async (req, res, next) => {
  const order = await Order.findById(req.params.id);

  const orderStatusCodes = [
    "processing",
    "shipped",
    "dispatched",
    "out for delivery",
    "delivered",
  ];

  const { orderStatus } = req.body;

  if (!order) {
    return next(new CustomError("order not exists", 404));
  }

  if (!orderStatus || orderStatus.toString().trim() === "") {
    return next(new CustomError("order status is required", 400));
  }

  if (!orderStatusCodes.includes(orderStatus)) {
    return next(new CustomError("invalid order status", 400));
  }

  if (orderStatus.toString().toLowerCase() === order.orderStatus) {
    return next(
      new CustomError(
        `order status is already set to '${order.orderStatus.toLowerCase()}'`,
        400
      )
    );
  }

  const orderStatusIndex = orderStatusCodes.indexOf(
    orderStatus.toString().toLowerCase()
  );
  const currentOrderStatusIndex = orderStatusCodes.indexOf(order.orderStatus);

  if (orderStatusIndex < currentOrderStatusIndex) {
    return next(new CustomError("order status cann't be reverted", 400));
  }

  if (orderStatusIndex > currentOrderStatusIndex + 1) {
    return next(
      new CustomError(
        `order status cann't directly set to '${orderStatus
          .toString()
          .toLowerCase()}'`,
        400
      )
    );
  }

  order[orderStatus.toString().toLowerCase()] = Date.now();

  order.orderStatus = orderStatus;
  await order.save({ validateBeforeSave: true });

  if (order.orderStatus === "delivered") {
    const user = await User.findById(order.user);
    const productIds = order.orderItems.map((item) =>
      item.productId.toString()
    );
    const mergeIds = [
      ...user.orderedProducts.map((id) => id.toString()),
      ...productIds,
    ];
    user.orderedProducts = [...new Set(mergeIds)];
    await user.save({ validateBeforeSave: true });
  }

  sendResponse(res, 200, { message: "order status updated" });
});

// ========================== DELETE ORDER ================================
exports.deleteOrderAndPaymentOrder = catchAsyncErrors(
  async (req, res, next) => {
    const paymentOrder = await Payment.findOne({
      razorpayOrderId: req.params.id,
    });

    if (!paymentOrder) {
      return next(new CustomError("payment order not exists", 404));
    }

    const order = await Order.findById(paymentOrder.order);

    if (paymentOrder.status === "pending" && order.orderStatus === "pending") {
      await paymentOrder.deleteOne();
      await order.deleteOne();
      sendResponse(res, 200);
    } else {
      return next(
        new CustomError("cann't delete as payment is completed", 400)
      );
    }
  }
);
