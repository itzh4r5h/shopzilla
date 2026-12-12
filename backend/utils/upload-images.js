const path = require("path");
const ImageKit = require("imagekit");
const multer = require("multer");
const { CustomError } = require("../middlewares/error-middleware");
const { isProduction } = require("../config/env");
const { IMAGE_LIMITS } = require("./image-limits");

// initializing imagekit with credentials from env
const imagekit = new ImageKit({
  publicKey: process.env.IMAGE_KIT_PUBLIC_KEY,
  privateKey: process.env.IMAGE_KIT_PRIVATE_KEY,
  urlEndpoint: process.env.IMAGE_KIT_URL_ENDPOINT,
});

// where images go in imagekit. production and development get separate folders,
// so test uploads never mix with live images:
//   /shopzilla/<prod|dev>/users/<userId>_xxxx.png
//   /shopzilla/<prod|dev>/products/<productId>/<file>_xxxx.png   (deleting a product deletes its folder)
const IMAGE_ROOT = `/shopzilla/${isProduction ? "prod" : "dev"}`;
const imageFolders = {
  users: `${IMAGE_ROOT}/users`,
  product: (productId) => `${IMAGE_ROOT}/products/${productId}`,
};

// files are kept in memory until they're sent to imagekit, so multer stops a request
// as soon as one file is too big or there are too many files or fields
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: {
    fileSize: IMAGE_LIMITS.MAX_SIZE_MB * 1024 * 1024,
    files: IMAGE_LIMITS.MAX_PER_PRODUCT,
    fields: 5, // only optionValue is sent along with product images
    fieldSize: 1024, // bytes per text field
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ["image/png", "image/jpeg","image/webp"];

    if (!allowedTypes.includes(file.mimetype)) {
      return cb(new CustomError("only png, jpeg and webp images are allowed",400), false);
    }
    cb(null, true);
  },
});

// function to upload image in imagekit
const uploadToImageKit = async (fileBuffer, fileName, folder) => {
  try {
    const result = await imagekit.upload({
      file: fileBuffer.toString("base64"), // convert buffer to base64
      fileName,
      folder,
      useUniqueFileName: true, // imagekit adds a random suffix, so a new upload never overwrites an old file
    });

    return {
      url: result.url,
      fileId: result.fileId,
    };
  } catch (error) {
    throw new CustomError("Error while uploading...", 500);
  }
};

// deletes files from imagekit; failures are only logged (a leftover file is harmless)
const deleteImages = async (fileIds) => {
  const results = await Promise.allSettled(fileIds.map((fileId) => imagekit.deleteFile(fileId)));
  results
    .filter((result) => result.status === "rejected")
    .forEach((result) => console.error("[imagekit] delete failed:", result.reason?.message));
};

// deletes a whole folder (e.g. all images of a deleted product); failures are only logged
const deleteImageFolder = async (folder) => {
  try {
    await imagekit.deleteFolder(folder);
  } catch (error) {
    console.error("[imagekit] folder delete failed:", error?.message);
  }
};

// uploads multer files in parallel, returns [{ url, fileId }] in the same order.
// fileName replaces the original name (keeping its extension), e.g. the user id for profile pictures.
// if any upload fails, the ones that succeeded are deleted again, so nothing is left half done
const uploadImages = async (files, folder, { fileName } = {}) => {
  const nameOf = (file) => (fileName ? `${fileName}${path.extname(file.originalname)}` : file.originalname);
  const results = await Promise.allSettled(
    files.map((file) => uploadToImageKit(file.buffer, nameOf(file), folder))
  );

  const uploaded = results.filter((result) => result.status === "fulfilled").map((result) => result.value);
  if (uploaded.length !== files.length) {
    await deleteImages(uploaded.map((image) => image.fileId));
    throw new CustomError("image upload failed, please try again", 502);
  }
  return uploaded;
};

module.exports = { upload, uploadToImageKit, uploadImages, deleteImages, deleteImageFolder, imagekit, imageFolders };
