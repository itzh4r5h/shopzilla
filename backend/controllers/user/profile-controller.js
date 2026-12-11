const { User, AUTH_LIMITS } = require("../../models/user-model");
const { CustomError } = require("../../middlewares/error-middleware");
const asyncHandler = require("../../utils/async-handler");
const { uploadImages, deleteImages, imageFolders } = require("../../utils/upload-images");
const { ensureUserCanBeDeleted, removeUserData } = require("../../utils/user-removal");
const { validate } = require("../../validators/auth-validator");
const { sendResponse } = require("../../utils/response");
const { userPayload, sendToken } = require("../../utils/send-token");
const {
  claimResendOrThrow,
  saveAndSendEmail,
  verifyOtpOrThrow,
  emailSentResponse,
} = require("../../utils/auth-helpers");
const { emailChangeOtp } = require("../../email-templates/email-change-otp");

// 409 if another account already uses this email
const ensureEmailFree = async (email, userId) => {
  if (await User.exists({ email, _id: { $ne: userId } })) {
    throw new CustomError("this email is already used by another account", 409);
  }
};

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
// removes the user's cart, shop, products and reviews; past orders and payments are kept
exports.deleteUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);

  if (!user) {
    throw new CustomError("user not exists", 404);
  }

  await ensureUserCanBeDeleted(user._id);
  await removeUserData(user._id);
  await user.deleteOne();

  // remove the uploaded profile picture, if any (best effort, the user is already deleted)
  if (user.profilePic?.fileId) {
    await deleteImages([user.profilePic.fileId]);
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

// ====================== CHANGE EMAIL: SEND OTP TO THE NEW EMAIL =============================
exports.requestEmailChange = asyncHandler(async (req, res, next) => {
  const { newEmail } = validate("changeEmail", req.body);

  if (newEmail === req.user.email) {
    throw new CustomError("this is already your email", 400);
  }

  await ensureEmailFree(newEmail, req.user._id);

  // starts the cooldown (429 while it runs), then emails the otp to the new address
  const user = await claimResendOrThrow(res, { _id: req.user._id }, "emailChange");
  const otp = user.createOtp("emailChange", newEmail);

  await saveAndSendEmail(user, "emailChange", {
    to: newEmail,
    subject: "Confirm your new ShopZilla email",
    html: emailChangeOtp({ name: user.name, otp, expiresInMins: AUTH_LIMITS.OTP_EXPIRY_MINS }),
  });

  emailSentResponse(res, 200, "otp sent to your new email", newEmail);
});

// ====================== CHANGE EMAIL: CONFIRM WITH OTP =============================
exports.confirmEmailChange = asyncHandler(async (req, res, next) => {
  const { otp } = validate("otp", req.body);

  const { user, result } = await verifyOtpOrThrow({ _id: req.user._id }, "emailChange", otp);

  // someone may have signed up with it since the otp was sent (the unique index is the final guard)
  try {
    await ensureEmailFree(result.newEmail, user._id);
  } catch (err) {
    await user.save({ validateBeforeSave: false }); // the otp is used up either way
    throw err;
  }

  user.email = result.newEmail;
  await user.save();

  sendResponse(res, 200, { message: "email updated", data: { user } });
});

// ====================== CHANGE EMAIL: CANCEL =============================
exports.cancelEmailChange = asyncHandler(async (req, res, next) => {
  const user = await User.findById(req.user._id);

  user.clearOtp("emailChange"); // keeps the cooldown, so cancelling can't be used to skip it
  await user.save({ validateBeforeSave: false });

  sendResponse(res, 200, { message: "email change cancelled" });
});

// ====================== UPDATE PROFILE PICTURE =============================
exports.updateUserProfilePic = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new CustomError('send the picture in the "image" field', 400);
  }

  // upload first: if it fails, the current picture is kept
  const [image] = await uploadImages([req.file], imageFolders.users, { fileName: String(req.user._id) });

  const oldFileId = req.user.profilePic?.fileId;
  const user = await User.findByIdAndUpdate(req.user._id, { $set: { profilePic: image } }, { new: true }).select(
    "+password"
  );

  // then remove the old one; a leftover file is harmless, so this never fails the request
  if (oldFileId) {
    await deleteImages([oldFileId]);
  }

  sendResponse(res, 200, { message: "picture updated", data: userPayload(user) });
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
