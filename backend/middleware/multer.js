import multer from "multer";
import { httpError } from "../utils/httpError.js";
import { MAX_IMAGE_BYTES, MAX_PDF_BYTES } from "../utils/constants.js";

const storage = multer.memoryStorage();

const imageOnly = (req, file, cb) =>
  file.mimetype.startsWith("image/") ? cb(null, true) : cb(httpError(400, "Only image files are allowed"));

const pdfOnly = (req, file, cb) =>
  file.mimetype === "application/pdf" ? cb(null, true) : cb(httpError(400, "Only PDF files are allowed"));

// Single image in the form field "file" (signup photo, company logo)
export const singleUpload = multer({ storage, limits: { fileSize: MAX_IMAGE_BYTES }, fileFilter: imageOnly }).single("file");

// Single PDF in the form field "file" (study material, selection resume)
export const pdfUpload = multer({ storage, limits: { fileSize: MAX_PDF_BYTES }, fileFilter: pdfOnly }).single("file");

// Profile edit: an optional photo and an optional resume PDF
export const profileUpload = multer({
  storage,
  limits: { fileSize: MAX_PDF_BYTES },
  fileFilter: (req, file, cb) => {
    if (file.fieldname === "photo") return imageOnly(req, file, cb);
    if (file.fieldname === "resumeFile") return pdfOnly(req, file, cb);
    return cb(httpError(400, "Unexpected file field"));
  },
}).fields([
  { name: "photo", maxCount: 1 },
  { name: "resumeFile", maxCount: 1 },
]);
