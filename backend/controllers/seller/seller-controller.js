const { Seller, SELLER_STATUSES } = require("../../models/seller-model");
const { User } = require("../../models/user-model");
const { CustomError } = require("../../middlewares/error-middleware");
const asyncHandler = require("../../utils/async-handler");
const { sendResponse } = require("../../utils/response");
const { sendEmail } = require("../../utils/send-email");
const { slugify } = require("../../utils/helpers");
const { getPagination, pageInfo } = require("../../utils/pagination");
const { validate } = require("../../validators/seller-validator");
const {
  sellerApplicationReceived,
  sellerApplicationDecision,
} = require("../../email-templates/seller-application");

// =========================== HELPERS ====================================

// emails here are notifications: a failed one is logged, it never fails the request
const notify = (emails) =>
  Promise.allSettled(emails.map((email) => sendEmail(email))).then((results) =>
    results
      .filter((result) => result.status === "rejected")
      .forEach((result) => console.error("[seller] notification email failed:", result.reason?.message))
  );

const notifyAdmins = async (seller, user) => {
  const admins = await User.find({ role: "admin" }).select("email").lean();
  const html = sellerApplicationReceived({
    shopName: seller.shopName,
    applicantName: user.name,
    applicantEmail: user.email,
    city: seller.address.city,
    state: seller.address.state,
  });
  await notify(admins.map((admin) => ({ to: admin.email, subject: `New seller application: ${seller.shopName}`, html })));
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

// ========================= ADMIN -- LIST APPLICATIONS =========================
// ?status=pending|approved|rejected (default pending), oldest first so nobody waits forever
exports.getSellerApplications = asyncHandler(async (req, res) => {
  const status = req.query.status ?? "pending";
  if (!SELLER_STATUSES.includes(status)) {
    throw new CustomError(`status must be one of ${SELLER_STATUSES.join(", ")}`, 400);
  }

  const paging = getPagination(req.query);
  const [sellers, total] = await Promise.all([
    Seller.find({ status })
      .sort({ createdAt: 1 })
      .skip(paging.skip)
      .limit(paging.limit)
      .populate("user", "name email")
      .lean(),
    Seller.countDocuments({ status }),
  ]);

  sendResponse(res, 200, { data: { sellers, pagination: pageInfo(paging, total) } });
});

// ========================= ADMIN -- ONE APPLICATION =========================
exports.getSellerApplication = asyncHandler(async (req, res) => {
  const seller = await Seller.findById(req.params.id)
    .populate("user", "name email createdAt")
    .populate("reviewedBy", "name")
    .lean();

  if (!seller) {
    throw new CustomError("application not found", 404);
  }

  sendResponse(res, 200, { data: { seller } });
});

// ========================= ADMIN -- APPROVE OR REJECT =========================
exports.reviewSellerApplication = asyncHandler(async (req, res) => {
  const { status, reason } = validate("decision", req.body);

  const applicant = await Seller.findById(req.params.id).populate("user", "name email role");
  if (!applicant || !applicant.user) {
    throw new CustomError("application not found", 404);
  }

  // only a pending application can be decided, and only once (two admins at the same time)
  const seller = await Seller.findOneAndUpdate(
    { _id: applicant._id, status: "pending" },
    { $set: { status, rejectionReason: reason, reviewedBy: req.user._id, reviewedAt: new Date() } },
    { new: true }
  );
  if (!seller) {
    throw new CustomError(`this application is already ${applicant.status}`, 409);
  }

  const { user } = applicant;
  if (status === "approved") {
    await User.updateOne({ _id: user._id, role: "user" }, { $set: { role: "seller" } });
  }

  await notify([
    {
      to: user.email,
      subject: status === "approved" ? "Your ShopZilla shop is approved" : "Your ShopZilla seller application",
      html: sellerApplicationDecision({
        name: user.name,
        shopName: seller.shopName,
        approved: status === "approved",
        reason,
      }),
    },
  ]);

  sendResponse(res, 200, {
    message: status === "approved" ? "seller approved" : "application rejected",
    data: { seller },
  });
});
