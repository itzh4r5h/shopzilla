const { Seller } = require("../../models/seller-model");
const { User } = require("../../models/user-model");
const { CustomError } = require("../../middlewares/error-middleware");
const asyncHandler = require("../../utils/async-handler");
const { sendResponse } = require("../../utils/response");
const { sendNotifications } = require("../../utils/send-email");
const { slugify } = require("../../utils/helpers");
const { validate } = require("../../validators/seller-validator");
const { sellerApplicationReceived } = require("../../email-templates/seller-application");
const { earningsHandler } = require("../../utils/earnings");

// =========================== HELPERS ====================================

const notifyAdmins = async (seller, user) => {
  const admins = await User.find({ role: "admin" }).select("email").lean();
  const html = sellerApplicationReceived({
    shopName: seller.shopName,
    applicantName: user.name,
    applicantEmail: user.email,
    city: seller.address.city,
    state: seller.address.state,
  });
  await sendNotifications(admins.map((admin) => ({ to: admin.email, subject: `New seller application: ${seller.shopName}`, html })));
};

const ensureShopNameFree = async (shopName, userId) => {
  const taken = await Seller.exists({ shopSlug: slugify(shopName), user: { $ne: userId } });
  if (taken) {
    throw new CustomError("this shop name is already taken", 409);
  }
};

// ========================= APPLY TO BECOME A SELLER =========================
// a rejected application can be fixed and sent again
exports.applyForSeller = asyncHandler(async (req, res) => {
  const values = validate("application", req.body);
  const { user } = req;

  if (user.role !== "user") {
    throw new CustomError(user.role === "seller" ? "you are already a seller" : "admins can't apply to sell", 400);
  }

  const existing = await Seller.findOne({ user: user._id });
  if (existing?.status === "pending") {
    throw new CustomError("your application is already under review", 409);
  }
  if (existing?.status === "approved") {
    throw new CustomError("you are already a seller", 400);
  }

  await ensureShopNameFree(values.shopName, user._id);

  const seller = existing ?? new Seller({ user: user._id });
  seller.set({ ...values, status: "pending", rejectionReason: undefined, reviewedBy: undefined, reviewedAt: undefined });
  await seller.save();

  await notifyAdmins(seller, user);

  sendResponse(res, 201, {
    message: "application sent, we'll email you once an admin reviews it",
    data: { seller },
  });
});

// ========================= MY SHOP / APPLICATION STATUS =========================
exports.getMySellerProfile = asyncHandler(async (req, res) => {
  const seller = await Seller.findOne({ user: req.user._id }).select("-reviewedBy -__v").lean();
  sendResponse(res, 200, { data: { seller } });
});

// ========================= MY EARNINGS =========================
// ?by=year|month|day, ?year, ?month: sales, the platform's commission and what the seller earned
exports.getMyEarnings = earningsHandler((req) => ({ seller: req.user._id }));
