import crypto from "crypto";
import mongoose from "mongoose";

export const isValidId = (id) => mongoose.isValidObjectId(id) && String(id).length === 24;

// Escape user input before it is placed inside a RegExp (prevents regex injection / crashes).
export const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// "a, b ,c" -> ["a","b","c"]
export const parseList = (value, max = 20) => {
  if (Array.isArray(value)) value = value.join(",");
  return String(value || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, max);
};

// Split a search string into up to `max` lower-cased words (min 2 chars each).
export const tokenize = (q, max = 6) =>
  String(q || "")
    .toLowerCase()
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2)
    .slice(0, max);

export const toInt = (value, fallback = undefined) => {
  if (value === undefined || value === null || value === "") return fallback;
  const n = Number(value);
  return Number.isInteger(n) ? n : fallback;
};

export const clean = (value, max = 500) => String(value ?? "").trim().slice(0, max);

export const normalizeCompany = (name) =>
  String(name || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

export const getPaging = (query, defaultLimit = 12, maxLimit = 50) => {
  const page = Math.max(1, toInt(query.page, 1));
  const limit = Math.min(maxLimit, Math.max(1, toInt(query.limit, defaultLimit)));
  return { page, limit, skip: (page - 1) * limit };
};

export const generateOtp = () => crypto.randomInt(100000, 1000000).toString();

export const cookieOptions = () => ({
  maxAge: 24 * 60 * 60 * 1000,
  httpOnly: true,
  sameSite: "strict",
  secure: process.env.NODE_ENV === "production",
});

// Never send password / otp fields to the browser.
export const toSafeUser = (user) => ({
  _id: user._id,
  fullname: user.fullname,
  email: user.email,
  phoneNumber: user.phoneNumber,
  role: user.role,
  isApproved: user.isApproved,
  branch: user.branch,
  currentYear: user.currentYear,
  batchYear: user.batchYear,
  currentCompany: user.currentCompany,
  currentRole: user.currentRole,
  profile: user.profile,
});

// Fields that are safe to show about another person (names on posts, alumni list...).
export const PUBLIC_USER_FIELDS = "fullname role branch currentYear batchYear currentCompany currentRole profile.profilePhoto profile.bio profile.skills";
