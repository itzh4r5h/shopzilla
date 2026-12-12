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

// =========================== FILE TYPE ====================================

// the image types we accept, recognised by the first bytes of the file (its signature)
const IMAGE_TYPES = [
  { mime: "image/png", ext: "png", matches: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { mime: "image/jpeg", ext: "jpg", matches: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { mime: "image/webp", ext: "webp", matches: (b) => b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP" },
];
const WRONG_TYPE = "only png, jpeg and webp images are allowed";

// what the file really is: the type the browser reports (and the file name) can be faked
const imageTypeOf = (buffer) => (buffer.length >= 12 ? IMAGE_TYPES.find((type) => type.matches(buffer)) : undefined);

// "../My Photo!!.php.png" -> "My-Photo-php": letters, digits, - and _ only
const safeBaseName = (name) =>
  path.parse(name).name.replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50) || "image";

// =========================== MULTER ====================================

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
  // a quick first check on the reported type; uploadImages checks the real content
  fileFilter: (req, file, cb) => {
    if (!IMAGE_TYPES.some((type) => type.mime === file.mimetype)) {
      return cb(new CustomError(WRONG_TYPE, 400), false);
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
// every file must really be a png, jpeg or webp (checked from its content), and is saved with
// that type's extension. fileName replaces the original name, e.g. the user id for profile pictures.
// if any upload fails, the ones that succeeded are deleted again, so nothing is left half done
const uploadImages = async (files, folder, { fileName } = {}) => {
  const named = files.map((file) => {
    const type = imageTypeOf(file.buffer);
    if (!type) {
      throw new CustomError(WRONG_TYPE, 400);
    }
    return { buffer: file.buffer, name: `${fileName ?? safeBaseName(file.originalname)}.${type.ext}` };
  });

  const results = await Promise.allSettled(named.map((file) => uploadToImageKit(file.buffer, file.name, folder)));

  const uploaded = results.filter((result) => result.status === "fulfilled").map((result) => result.value);
  if (uploaded.length !== files.length) {
    await deleteImages(uploaded.map((image) => image.fileId));
    throw new CustomError("image upload failed, please try again", 502);
  }
  return uploaded;
};

module.exports = { upload, uploadToImageKit, uploadImages, deleteImages, deleteImageFolder, imagekit, imageFolders };
