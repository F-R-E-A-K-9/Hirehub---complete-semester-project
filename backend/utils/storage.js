import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";
import cloudinary from "./cloud.js";
import getDataUri from "./datauri.js";
import { httpError } from "./httpError.js";

/*
 * File storage.
 *
 *  - Images (profile photos, company logos) are public. They are saved either in Cloudinary
 *    (FILE_STORAGE=cloudinary) or on local disk under uploads/public (default) and served at /uploads/...
 *
 *  - Documents (study-material PDFs, resumes) are private. They are ALWAYS saved on local disk under
 *    uploads/private and are streamed only by authenticated API routes, so a logged-out visitor can
 *    never open them by guessing a URL.
 */

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const UPLOAD_ROOT = path.join(__dirname, "..", "uploads");
export const PUBLIC_DIR = path.join(UPLOAD_ROOT, "public");
export const PRIVATE_DIR = path.join(UPLOAD_ROOT, "private");

export const publicBase = () =>
  (process.env.PUBLIC_URL || `http://localhost:${process.env.PORT || 5011}`).replace(/\/$/, "");

const useCloudinary = () => (process.env.FILE_STORAGE || "local").toLowerCase() === "cloudinary";

const safeExt = (name, fallback) => {
  const ext = path.extname(name || "").toLowerCase();
  return /^\.[a-z0-9]{1,5}$/.test(ext) ? ext : fallback;
};

const uniqueName = (ext) => `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${ext}`;

// ---------- public images ----------

export async function saveImage(file, folder) {
  if (useCloudinary()) {
    const fileUri = getDataUri(file);
    const result = await cloudinary.uploader.upload(fileUri.content, { folder: `jobhunt/${folder}` });
    return result.secure_url;
  }
  const dir = path.join(PUBLIC_DIR, folder);
  await fs.promises.mkdir(dir, { recursive: true });
  const name = uniqueName(safeExt(file.originalname, ".png"));
  await fs.promises.writeFile(path.join(dir, name), file.buffer);
  return `${publicBase()}/uploads/${folder}/${name}`;
}

// A failed image upload should never block signup or a profile edit.
export async function trySaveImage(file, folder) {
  if (!file) return undefined;
  try {
    return await saveImage(file, folder);
  } catch (error) {
    console.warn(`Image upload failed (${folder}):`, error.message);
    return undefined;
  }
}

// ---------- private documents (PDF) ----------

export async function saveDocument(file, folder) {
  const dir = path.join(PRIVATE_DIR, folder);
  await fs.promises.mkdir(dir, { recursive: true });
  const name = uniqueName(".pdf");
  await fs.promises.writeFile(path.join(dir, name), file.buffer);
  return `${folder}/${name}`; // this "key" is what we store in MongoDB
}

const resolveKey = (key) => {
  const full = path.resolve(PRIVATE_DIR, key);
  if (!full.startsWith(PRIVATE_DIR + path.sep)) throw httpError(400, "Invalid file key");
  return full;
}

export async function removeDocument(key) {
  if (!key) return;
  try {
    await fs.promises.unlink(resolveKey(key));
  } catch {
    // already gone, nothing to do
  }
}

// Stream a private PDF to the browser. `download` forces "Save as", otherwise it opens inline.
export function sendDocument(res, key, filename = "document.pdf", { download = false } = {}) {
  const full = resolveKey(key);
  if (!fs.existsSync(full)) throw httpError(404, "File not found on the server");

  const safeName = String(filename).replace(/[^\w.\- ]+/g, "_") || "document.pdf";
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `${download ? "attachment" : "inline"}; filename="${safeName}"`);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "private, max-age=3600");
  res.sendFile(key, { root: PRIVATE_DIR, dotfiles: "deny" }, (err) => {
    if (err && !res.headersSent) res.status(err.status || 500).json({ message: "Could not send file", success: false });
  });
}
