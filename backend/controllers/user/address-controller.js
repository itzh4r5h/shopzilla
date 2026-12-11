const { User } = require("../../models/user-model");
const { CustomError } = require("../../middlewares/error-middleware");
const asyncHandler = require("../../utils/async-handler");
const { validateAddress } = require("../../validators/user-validator");
const { sendResponse } = require("../../utils/response");

const MAX_ADDRESSES = 5;

// =========================== HELPERS ====================================

// the address with this id from the user's list, 404 if it isn't there
const findAddress = (user, id) => {
  const address = user.shippingAddress.id(id);
  if (!address) {
    throw new CustomError("address not found", 404);
  }
  return address;
};

// makes this address the only default one
const makeDefault = (user, address) => {
  user.shippingAddress.forEach((item) => {
    item.isDefault = item._id.equals(address._id);
  });
};

// ============================ ADD ADDRESS =======================
exports.addNewShippingAddress = asyncHandler(async (req, res) => {
  const values = validateAddress(req.body);
  const user = await User.findById(req.user._id);

  if (user.shippingAddress.length >= MAX_ADDRESSES) {
    throw new CustomError(`you can save up to ${MAX_ADDRESSES} addresses`, 400);
  }

  // the first address becomes the default
  user.shippingAddress.push({ ...values, isDefault: user.shippingAddress.length === 0 });
  await user.save();

  const address = user.shippingAddress[user.shippingAddress.length - 1];
  sendResponse(res, 201, { message: "address added", data: { address } });
});

// ============================ GET ALL ADDRESSES =======================
exports.getAllShippingAddress = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);

  sendResponse(res, 200, { data: { addresses: user.shippingAddress } });
});

// ============================ GET ONE ADDRESS =======================
exports.getShippingAddress = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  const address = findAddress(user, req.params.id);

  sendResponse(res, 200, { data: { address } });
});

// ============================ UPDATE ADDRESS =======================
exports.updateShippingAddress = asyncHandler(async (req, res) => {
  const values = validateAddress(req.body);
  const user = await User.findById(req.user._id);
  const address = findAddress(user, req.params.id);

  address.set(values); // all fields, isDefault is not touched here
  await user.save();

  sendResponse(res, 200, { message: "address updated", data: { address } });
});

// ============================ SET DEFAULT ADDRESS =======================
exports.setDefaultShippingAddress = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  const address = findAddress(user, req.params.id);

  makeDefault(user, address);
  await user.save();

  sendResponse(res, 200, { message: "default address updated", data: { addresses: user.shippingAddress } });
});

// ============================ DELETE ADDRESS =======================
exports.deleteShippingAddress = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  const address = findAddress(user, req.params.id);

  const wasDefault = address.isDefault;
  address.deleteOne();

  // the default was deleted: the first remaining address takes over
  if (wasDefault && user.shippingAddress.length > 0) {
    makeDefault(user, user.shippingAddress[0]);
  }
  await user.save();

  sendResponse(res, 200, { message: "address deleted", data: { addresses: user.shippingAddress } });
});
