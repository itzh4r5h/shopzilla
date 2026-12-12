const mongoose = require("mongoose");

// platform wide settings that admins can change, kept in one document

const PLATFORM = "platform";

const settingSchema = new mongoose.Schema(
  {
    key: { type: String, default: PLATFORM, unique: true },

    // how many products a seller may have; a seller's own maxProducts overrides it
    maxProductsPerSeller: {
      type: Number,
      default: 10,
      min: [0, "product limit can't be negative"],
      validate: { validator: Number.isInteger, message: "product limit must be a whole number" },
    },
  },
  { timestamps: true }
);

// the settings, created with the defaults the first time they are read
settingSchema.statics.current = function () {
  return this.findOneAndUpdate(
    { key: PLATFORM },
    { $setOnInsert: { key: PLATFORM } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  ).lean();
};

settingSchema.statics.change = function (values) {
  return this.findOneAndUpdate({ key: PLATFORM }, { $set: values }, { upsert: true, new: true, runValidators: true }).lean();
};

const Setting = mongoose.model("Setting", settingSchema);

// a seller's product limit: their own if an admin set one, else the platform's
const productLimitOf = (shop, settings) => shop?.maxProducts ?? settings.maxProductsPerSeller;

module.exports = { Setting, productLimitOf };
