// a single image is at most 1 MB and a product has at most 10 images (all option groups together),
// so one upload request never holds more than 10 MB in memory
const IMAGE_LIMITS = {
  MAX_SIZE_MB: 1,
  MAX_PER_PRODUCT: 10,
};

module.exports = { IMAGE_LIMITS };
