const { User } = require("../../models/user-model");
const { CustomError } = require("../../middlewares/error-middleware");
const asyncHandler = require("../../utils/async-handler");
const { uploadToImageKit, imagekit } = require("../../utils/upload-images");
const { validate } = require("../../validators/auth-validator");
const { sendResponse } = require("../../utils/response");
const { userPayload, sendToken } = require("../../utils/send-token");

// ====================== ADMIN --- GET ALL USERS =============================
exports.getAllUsers = asyncHandler(async (req, res, next) => {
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
exports.getTotalNumberOfUsers = asyncHandler(async (req, res, next) => {
  const totalUsers = await User.countDocuments();

  sendResponse(res, 200, { data: { totalUsers } });
});

// ====================== ADMIN --- DELETE USER =============================
exports.deleteUser = asyncHandler(async (req, res, next) => {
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
exports.getUser = asyncHandler(async (req, res, next) => {
  const user = await User.findById(req.user._id).select("+password");

  sendResponse(res, 200, { data: userPayload(user) });
});

// ====================== UPDATE USER NAME =============================
exports.updateUserName = asyncHandler(async (req, res, next) => {
  const { name } = validate("name", req.body);

  const user = await User.findByIdAndUpdate(
    req.user._id,
    { name },
    { runValidators: true, new: true }
  );

  sendResponse(res, 200, { message: "name updated", data: { user } });
});

// ====================== UPDATE USER EMAIL =============================
// TODO: not reworked yet, see isOtpValid in middlewares/auth-middleware.js
exports.updateUserEmail = asyncHandler(async (req, res, next) => {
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
exports.cancelUpdateUserEmail = asyncHandler(async (req, res, next) => {
  const user = await User.findById(req.user._id);

  user.clearOtp("emailChange");
  await user.save({ validateBeforeSave: false });

  sendResponse(res, 200, { message: "email updation cancelled", data: { user } });
});

// ====================== UPDATE PROFILE PICTURE =============================
exports.updateUserProfilePic = asyncHandler(async (req, res, next) => {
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
exports.createPassword = asyncHandler(async (req, res, next) => {
  const { newPassword } = validate("createPassword", req.body);

  const user = await User.findById(req.user._id).select("+password");

  if (user.password) {
    return next(new CustomError("password already exists, update it instead", 403));
  }

  user.password = newPassword;
  await user.save({ validateBeforeSave: true });

  // other sessions are signed out (passwordChangedAt), this one gets a fresh cookie
  sendToken(res, user, 200, "password created");
});

// ====================== UPDATE PASSWORD =============================
exports.updateUserPassword = asyncHandler(async (req, res, next) => {
  const { oldPassword, newPassword } = validate("updatePassword", req.body);

  if (oldPassword === newPassword) {
    return next(new CustomError("new password can't be same as old one", 400));
  }

  const user = await User.findById(req.user._id).select("+password");

  if (!(await user.comparePassword(oldPassword))) {
    return next(new CustomError("old password is invalid", 400));
  }

  user.password = newPassword;
  await user.save({ validateBeforeSave: true });

  // other sessions are signed out (passwordChangedAt), this one gets a fresh cookie
  sendToken(res, user, 200, "password updated");
});
