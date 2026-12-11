const { User } = require("../../models/user");
const { CustomError } = require("../../middlewares/error");
const catchAsyncErrors = require("../../middlewares/catchAsyncErrors");
const { joiAddressValidator } = require("../../validators/userValidator");
const { isOnlyDigits } = require("../../utils/helpers");
const { sendResponse } = require("../../utils/response");

// ============================ CREATE SHIPPING ADDRESS =======================
exports.addNewShippingAddress = catchAsyncErrors(async (req, res, next) => {
  const user = await User.findById(req.user._id);

  if (user.shippingAddress.length === 5) {
    return next(new CustomError("only 5 address are allowed"));
  }

  const { address, city, state, country, pinCode, mobileNumber } = req.body;

  const error = joiAddressValidator({
    address,
    city,
    state,
    country,
    pinCode,
    mobileNumber,
  });

  if (error) {
    const msg = error.message.replaceAll('"', "");
    return next(new CustomError(msg, 400));
  }

  user.shippingAddress.push({
    address,
    city,
    state,
    country,
    pinCode: Number(pinCode),
    mobileNumber: Number(mobileNumber),
  });
  await user.save({ validateBeforeSave: true });

  sendResponse(res, 201, { message: "address added" });
});

// ============================ GET SHIPPING ADDRESS =======================
exports.getShippingAddress = catchAsyncErrors(async (req, res, next) => {
  const user = await User.findById(req.user._id);

  const shippingAddress = user.shippingAddress.find(
    (address) => address._id.toString() === req.params.id.toString()
  );

  if (!shippingAddress) {
    return next(new CustomError("address not exists", 404));
  }

  sendResponse(res, 200, {
    data: {
      shippingAddress,
    },
  });
});

// ============================ GET ALL SHIPPING ADDRESS =======================
exports.getAllShippingAddress = catchAsyncErrors(async (req, res, next) => {
  const user = await User.findById(req.user._id);

  if (!user) {
    return next(new CustomError("user not exists", 404));
  }

  sendResponse(res, 200, {
    data: {
      allShippingAddress: user.shippingAddress,
      shippingAddressIndex: user.shippingAddressIndex,
    },
  });
});

// ============================ UPDATE SHIPPING ADDRESS =======================
exports.updateShippingAddress = catchAsyncErrors(async (req, res, next) => {
  const user = await User.findById(req.user._id);

  const isShippingAddressExists = user.shippingAddress.find(
    (address) => address._id.toString() === req.params.id.toString()
  );

  if (!isShippingAddressExists) {
    return next(new CustomError("address not exists", 404));
  }

  const { address, city, state, country, pinCode, mobileNumber } = req.body;

  const error = joiAddressValidator({
    address,
    city,
    state,
    country,
    pinCode,
    mobileNumber,
  });

  if (error) {
    const msg = error.message.replaceAll('"', "");
    return next(new CustomError(msg, 400));
  }

  user.shippingAddress.forEach((oldAddress) => {
    if (oldAddress._id.toString() === req.params.id.toString()) {
      oldAddress.address = address;
      oldAddress.city = city;
      oldAddress.state = state;
      oldAddress.pinCode = pinCode;
      oldAddress.mobileNumber = mobileNumber;
    }
  });

  await user.save({ validateBeforeSave: true });

  sendResponse(res, 200, { message: "address updated" });
});

// ============================ UPDATE SHIPPING ADDRESS INDEX =======================
exports.updateShippingAddressIndex = catchAsyncErrors(
  async (req, res, next) => {
    const user = await User.findById(req.user._id);

    const { shippingAddressIndex } = req.body;

    if (
      !shippingAddressIndex ||
      shippingAddressIndex.toString().trim() === ""
    ) {
      return next(new CustomError("address is required", 400));
    }

    if (
      !isOnlyDigits(shippingAddressIndex) ||
      Number(shippingAddressIndex) > user.shippingAddress.length
    ) {
      return next(new CustomError("invalid address", 400));
    }

    user.shippingAddressIndex = shippingAddressIndex;
    await user.save({ validateBeforeSave: true });

    sendResponse(res, 200, {
      data: {
        user,
      },
    });
  }
);

// ============================ DELETE SHIPPING ADDRESS =======================
exports.deleteShippingAddress = catchAsyncErrors(async (req, res, next) => {
  const user = await User.findById(req.user._id);

  const isShippingAddressExists = user.shippingAddress.find(
    (address) => address._id.toString() === req.params.id.toString()
  );

  if (!isShippingAddressExists) {
    return next(new CustomError("address not exists", 404));
  }

  let shippingAddressIndex = user.shippingAddressIndex
  const currentShippingAddressId = user.shippingAddress.find((address,index)=>index+1===shippingAddressIndex)._id

  const shippingAddress = user.shippingAddress.filter(
    (address,index) => {
      if(address._id.toString() === req.params.id.toString()){
        if(index+1 === user.shippingAddressIndex){
          shippingAddressIndex = 1
        }
        return false
      }
      return true
    }
  );

  // it is mandatory to update shippingAddessIndex as shippingAddress array length has been changed
  for (let index = 0; index < shippingAddress.length; index++) {
    if(shippingAddress[index]._id.toString() === currentShippingAddressId.toString()){
      shippingAddressIndex = index+1
      break
    }
  }


  await User.findByIdAndUpdate(
    req.user._id,
    { shippingAddress,shippingAddressIndex },
    { new: true, runValidators: true }
  );

  sendResponse(res, 200, { message: "address deleted" });
});
