const { User } = require("../../models/user");
const { CustomError } = require("../../middlewares/error");
const catchAsyncErrors = require("../../middlewares/catchAsyncErrors");
const { uploadToImageKit, imagekit } = require("../../utils/uploadImages");
const { validate } = require("../../validators/auth-validator");
const { sendResponse } = require("../../utils/response");
const { userPayload } = require("../../utils/sendToken");

// ====================== ADMIN --- GET ALL USERS =============================
exports.getAllUsers = catchAsyncErrors(async (req, res, next) => {
  const page = parseInt(req.query.page) || 1;
  const limit = 10;
  const search = req.query.search || "";

  const pipeline = [
    {
      $match: {
        $or: [
          { name: { $regex: search, $options: "i" } },
          { email: { $regex: search, $options: "i" } },
        ],
      },
    },
    {
    // Include only desired fields before pagination
    $project: {
      profilePic: 1,
      name: 1,
      email: 1,
      role: 1,
      createdAt: 1,
    },
  },
    {
      $facet: {
        metadata: [{ $count: "total" }],
        data: [{ $skip: (page - 1) * limit }, { $limit: limit }],
      },
    },
    {
      $project: {
        total: { $arrayElemAt: ["$metadata.total", 0] },
        totalPages: {
          $ceil: {
            $divide: [
              { $ifNull: [{ $arrayElemAt: ["$metadata.total", 0] }, 0] },
              limit,
            ],
          },
        },
        users: "$data",
      },
    },
  ];

  const result = await User.aggregate(pipeline);

  sendResponse(res, 200, {
    data: {
      total: result[0]?.total || 0,
      totalPages: result[0]?.totalPages || 0,
      users: result[0]?.users || [],
    },
  });
});

// ====================== ADMIN --- GET TOTAL NUMBER USERS =============================
exports.getTotalNumberOfUsers = catchAsyncErrors(async (req, res, next) => {
  const totalUsers = await User.countDocuments();

  sendResponse(res, 200, { data: { totalUsers } });
});

// ====================== ADMIN --- DELETE USER =============================
exports.deleteUser = catchAsyncErrors(async (req, res, next) => {
  const user = await User.findByIdAndDelete(req.params.id);

  if (!user) {
    return next(new CustomError("user not exists", 404));
  }

  // remove the uploaded profile picture, if any
  if (user.profilePic?.fileId) {
    await imagekit.deleteFile(user.profilePic.fileId);
  }

  sendResponse(res, 200, { message: "user deleted" });
});

// ====================== GET USER INFO =============================
exports.getUser = catchAsyncErrors(async (req, res, next) => {
  const user = await User.findById(req.user._id).select("+password");

  sendResponse(res, 200, { data: userPayload(user) });
});

// ====================== UPDATE USER NAME =============================
exports.updateUserName = catchAsyncErrors(async (req, res, next) => {
  const { name } = req.body;

  let user = await User.findById(req.user._id);

  if (!user.isVerified) {
    return next(new CustomError("not allowed, verify email first", 403));
  }

  if (!name || name.toString().trim() === "") {
    return next(new CustomError("name is required", 400));
  }

  user = await User.findByIdAndUpdate(
    req.user._id,
    { name },
    { runValidators: true, new: true }
  );

  sendResponse(res, 200, { message: "name updated", data: { user } });
});

// ====================== UPDATE USER EMAIL =============================
// TODO: not reworked yet, see isOtpValid in middlewares/auth.js
exports.updateUserEmail = catchAsyncErrors(async (req, res, next) => {
  // get email for request body
  const { email } = req.body;

  const user = await User.findByIdAndUpdate(
    req.user._id,
    { email },
    { runValidators: true, new: true }
  );

  sendResponse(res, 200, { message: "email updated", data: { user } });
});

// ====================== CANCEL UPDATE USER EMAIL =============================
exports.cancelUpdateUserEmail = catchAsyncErrors(async (req, res, next) => {
  const user = await User.findById(req.user._id);

  user.clearOtp("emailChange");
  await user.save({ validateBeforeSave: false });

  sendResponse(res, 200, { message: "email updation cancelled", data: { user } });
});

// ====================== UPDATE PROFILE PICTURE =============================
exports.updateUserProfilePic = catchAsyncErrors(async (req, res, next) => {
  const { buffer, originalname } = req.file;

  let user = await User.findById(req.user._id);

  // remove the old picture, if any
  if (user.profilePic?.fileId) {
    await imagekit.deleteFile(user.profilePic.fileId);
  }

  const { url, fileId } = await uploadToImageKit(
    buffer,
    originalname,
    `${process.env.USER_PICS_FOLDER}/${req.user._id}`
  );

  // then saves the url and fileId in db
  user = await User.findByIdAndUpdate(
    req.user._id,
    { profilePic: { url, fileId } },
    { runValidators: true, new: true }
  );

  sendResponse(res, 200, { message: "picture updated", data: { user } });
});

// ====================== CREATE PASSWORD (google users without one) =============================
exports.createPassword = catchAsyncErrors(async (req, res, next) => {
  const { password } = validate("password", { password: req.body.newPassword });

  const user = await User.findById(req.user._id).select("+password");

  if (user.password) {
    return next(new CustomError("password already exists, update it instead", 403));
  }

  user.password = password;
  await user.save({ validateBeforeSave: true });

  sendResponse(res, 200, { message: "password created", data: { isPasswordExists: true } });
});

// ====================== UPDATE PASSWORD =============================
exports.updateUserPassword = catchAsyncErrors(async (req, res, next) => {
  const { oldPassword, newPassword } = req.body;

  if (
    !oldPassword ||
    !newPassword ||
    oldPassword.toString().trim() === "" ||
    newPassword.toString().trim() === ""
  ) {
    return next(new CustomError("enter old password & new password", 400));
  }

  const user = await User.findById(req.user._id).select("+password");

  const isPasswordMatched = await user.comparePassword(oldPassword);

  if (!isPasswordMatched) {
    return next(new CustomError("old password is invalid", 400));
  }

  if (oldPassword === newPassword) {
    return next(
      new CustomError("new password cann't be same as old one", 400)
    );
  }

  const { password } = validate("password", { password: newPassword });

  user.password = password;
  await user.save({ validateBeforeSave: true });

  sendResponse(res, 200, { message: "password updated", data: { user } });
});
