import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { User } from "../models/user.model.js";
import { Job } from "../models/job.model.js";
import { Application } from "../models/application.model.js";
import { sendOtpEmail } from "../utils/mailer.js";
import { saveDocument, removeDocument, sendDocument, trySaveImage, publicBase } from "../utils/storage.js";
import { isPdfBuffer } from "../utils/pdfText.js";
import { clean, cookieOptions, generateOtp, isValidId, parseList, toInt, toSafeUser } from "../utils/helpers.js";
import {
  APPROVAL_ROLES,
  BRANCHES,
  INSTITUTE_DOMAIN,
  INSTITUTE_EMAIL_ROLES,
  ROLES,
  SIGNUP_ROLES,
  YEARS,
} from "../utils/constants.js";

const OTP_MINUTES = 10;
const MAX_OTP_ATTEMPTS = 5;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?\d{10,15}$/;

const fail = (res, status, message, extra = {}) => res.status(status).json({ message, success: false, ...extra });

const setOtp = (user) => {
  const otp = generateOtp();
  user.otp = otp;
  user.otpExpiry = new Date(Date.now() + OTP_MINUTES * 60 * 1000);
  user.otpAttempts = 0;
  return otp;
};

// Returns an error message, or null when the OTP is correct. Wrong guesses are counted;
// after MAX_OTP_ATTEMPTS the code is thrown away and the user must ask for a new one.
const checkOtp = async (user, otp) => {
  if (!user.otp) return "No OTP requested. Please request a new one.";
  if (!user.otpExpiry || user.otpExpiry < new Date()) return "OTP has expired. Please request a new one.";
  if (user.otp !== String(otp).trim()) {
    user.otpAttempts = (user.otpAttempts || 0) + 1;
    if (user.otpAttempts >= MAX_OTP_ATTEMPTS) {
      user.otp = undefined;
      user.otpExpiry = undefined;
      user.otpAttempts = 0;
      await user.save();
      return "Too many wrong attempts. Please request a new OTP.";
    }
    await user.save();
    return "Invalid OTP";
  }
  return null;
};

const issueToken = (res, user) => {
  const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, { expiresIn: "1d" });
  return res.status(200).cookie("token", token, cookieOptions());
};

// Validates the role-specific fields and returns { error } or { data }.
const validateCampusFields = (role, body) => {
  const branch = clean(body.branch, 20) || undefined;
  const currentYear = toInt(body.currentYear);
  const batchYear = toInt(body.batchYear);
  const currentCompany = clean(body.currentCompany, 80);
  const currentRole = clean(body.currentRole, 80);
  const thisYear = new Date().getFullYear();

  if (branch && !BRANCHES.includes(branch)) return { error: "Please choose a valid branch" };

  if (role === ROLES.STUDENT) {
    if (!branch) return { error: "Please choose your branch" };
    if (!YEARS.includes(currentYear)) return { error: "Please choose your current year (1 to 4)" };
  }
  if (role === ROLES.TEACHER && !branch) return { error: "Please choose your department" };
  if (role === ROLES.ALUMNI) {
    if (!branch) return { error: "Please choose your branch" };
    if (!batchYear || batchYear < 2010 || batchYear > thisYear + 1) return { error: "Please enter a valid passing-out year" };
    if (!currentCompany || !currentRole) return { error: "Current company and role are required for alumni" };
  }

  const data = { branch };
  if (role === ROLES.STUDENT) data.currentYear = currentYear;
  if (role === ROLES.ALUMNI) Object.assign(data, { batchYear, currentCompany, currentRole });
  return { data };
};

export const register = async (req, res) => {
  try {
    const body = req.body || {};
    const fullname = clean(body.fullname, 80);
    const email = clean(body.email, 120).toLowerCase();
    const phoneNumber = clean(body.phoneNumber, 20).replace(/[\s-]/g, "");
    const password = String(body.password || "");
    const role = clean(body.role, 20);

    if (!fullname || !email || !phoneNumber || !password || !role) return fail(res, 400, "Missing required fields");
    if (!SIGNUP_ROLES.includes(role)) return fail(res, 400, "Please choose a valid role");
    if (!EMAIL_RE.test(email)) return fail(res, 400, "Please enter a valid email address");
    if (!PHONE_RE.test(phoneNumber)) return fail(res, 400, "Please enter a valid phone number");
    if (password.length < 6) return fail(res, 400, "Password must be at least 6 characters");

    const enforceDomain = (process.env.ENFORCE_INSTITUTE_EMAIL || "true").toLowerCase() !== "false";
    if (enforceDomain && INSTITUTE_EMAIL_ROLES.includes(role) && !email.endsWith(`@${INSTITUTE_DOMAIN}`)) {
      return fail(res, 400, `${role}s must sign up with their @${INSTITUTE_DOMAIN} email address`);
    }

    const campus = validateCampusFields(role, body);
    if (campus.error) return fail(res, 400, campus.error);

    // Duplicate check on email AND phone number.
    const existing = await User.findOne({ $or: [{ email }, { phoneNumber }] });
    if (existing) {
      if (existing.isVerified) {
        return fail(res, 400, existing.email === email ? "Email already exists" : "Phone number already in use");
      }
      // An earlier signup was never verified: replace it so the person can start again.
      await User.deleteOne({ _id: existing._id });
    }

    // Profile photo is optional and must never block signup.
    const photoUrl = await trySaveImage(req.file, "avatars");

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = new User({
      fullname,
      email,
      phoneNumber,
      password: hashedPassword,
      role,
      isVerified: false,
      isApproved: !APPROVAL_ROLES.includes(role),
      ...campus.data,
      profile: { profilePhoto: photoUrl || "" },
    });
    const otp = setOtp(user);
    await user.save();

    try {
      await sendOtpEmail(email, otp);
    } catch (mailError) {
      console.error("Failed to send OTP email:", mailError.message);
      await User.deleteOne({ _id: user._id });
      return fail(res, 500, "Could not send the verification email. Please try again.");
    }

    return res.status(200).json({
      message: "OTP sent to your email. Please verify to continue.",
      email,
      success: true,
    });
  } catch (error) {
    console.error(error);
    return fail(res, 500, "Server error while registering");
  }
};

export const verifyOtp = async (req, res) => {
  try {
    const email = clean(req.body?.email, 120).toLowerCase();
    const otp = clean(req.body?.otp, 10);
    if (!email || !otp) return fail(res, 400, "Email and OTP are required");

    const user = await User.findOne({ email });
    if (!user) return fail(res, 404, "User not found");
    if (user.isVerified) return fail(res, 400, "Email is already verified. Please log in.");

    const problem = await checkOtp(user, otp);
    if (problem) return fail(res, 400, problem);

    user.isVerified = true;
    user.otp = undefined;
    user.otpExpiry = undefined;
    user.otpAttempts = 0;
    await user.save();

    const needsApproval = !user.isApproved;
    return issueToken(res, user).json({
      message: needsApproval
        ? "Email verified. An admin will approve your account shortly."
        : "Email verified successfully.",
      user: toSafeUser(user),
      success: true,
    });
  } catch (error) {
    console.error(error);
    return fail(res, 500, "Server error while verifying OTP");
  }
};

export const login = async (req, res) => {
  try {
    const email = clean(req.body?.email, 120).toLowerCase();
    const password = String(req.body?.password || "");
    const role = req.body?.role; // optional: if the client sends it, it must match the account
    if (!email || !password) return fail(res, 400, "Email and password are required");

    const user = await User.findOne({ email });
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return fail(res, 401, "Incorrect email or password");
    }

    if (!user.isVerified) {
      return fail(res, 403, "Please verify your email before logging in.", { needVerification: true });
    }
    if (role && user.role !== role) {
      return fail(res, 403, "You don't have the necessary role to access this resource");
    }

    return issueToken(res, user).json({
      message: `Welcome back ${user.fullname}`,
      user: toSafeUser(user),
      success: true,
    });
  } catch (error) {
    console.error(error);
    return fail(res, 500, "Server error while logging in");
  }
};

export const logout = async (req, res) => {
  const { maxAge, ...options } = cookieOptions();
  res.clearCookie("token", options);
  return res.status(200).json({ message: "Logged out successfully.", success: true });
};

// Fresh copy of the logged-in user (the browser calls this on load so role/approval changes show up).
export const me = async (req, res) => res.status(200).json({ user: toSafeUser(req.user), success: true });

export const updateProfile = async (req, res) => {
  try {
    const body = req.body || {};
    const user = await User.findById(req.id);
    if (!user) return fail(res, 404, "User not found");

    const photoFile = req.files?.photo?.[0];
    const resumeFile = req.files?.resumeFile?.[0];

    if (body.fullname !== undefined) {
      const fullname = clean(body.fullname, 80);
      if (!fullname) return fail(res, 400, "Name cannot be empty");
      user.fullname = fullname;
    }

    if (body.phoneNumber !== undefined && clean(body.phoneNumber) !== user.phoneNumber) {
      const phoneNumber = clean(body.phoneNumber, 20).replace(/[\s-]/g, "");
      if (!PHONE_RE.test(phoneNumber)) return fail(res, 400, "Please enter a valid phone number");
      if (await User.exists({ phoneNumber, _id: { $ne: user._id } })) return fail(res, 400, "Phone number already in use");
      user.phoneNumber = phoneNumber;
    }

    if (body.bio !== undefined) user.profile.bio = clean(body.bio, 500);
    if (body.skills !== undefined) user.profile.skills = parseList(body.skills, 20);

    // Campus fields: validated for the user's own role
    if (body.branch !== undefined && clean(body.branch)) {
      if (!BRANCHES.includes(clean(body.branch))) return fail(res, 400, "Please choose a valid branch");
      user.branch = clean(body.branch);
    }
    if (user.role === ROLES.STUDENT && body.currentYear !== undefined && body.currentYear !== "") {
      const year = toInt(body.currentYear);
      if (!YEARS.includes(year)) return fail(res, 400, "Year must be between 1 and 4");
      user.currentYear = year;
    }
    if (user.role === ROLES.ALUMNI) {
      if (body.batchYear !== undefined && body.batchYear !== "") user.batchYear = toInt(body.batchYear, user.batchYear);
      if (body.currentCompany !== undefined && clean(body.currentCompany)) user.currentCompany = clean(body.currentCompany, 80);
      if (body.currentRole !== undefined && clean(body.currentRole)) user.currentRole = clean(body.currentRole, 80);
    }

    // Photo
    const photoUrl = await trySaveImage(photoFile, "avatars");
    if (photoUrl) user.profile.profilePhoto = photoUrl;

    // Resume: an uploaded PDF wins over a pasted link.
    if (resumeFile) {
      if (!isPdfBuffer(resumeFile.buffer)) return fail(res, 400, "The resume must be a valid PDF file");
      const oldKey = user.profile.resumeKey;
      user.profile.resumeKey = await saveDocument(resumeFile, "resumes");
      user.profile.resume = `${publicBase()}/api/user/${user._id}/resume`;
      await removeDocument(oldKey);
    } else if (body.resume !== undefined && clean(body.resume, 300) !== (user.profile.resume || "")) {
      await removeDocument(user.profile.resumeKey);
      user.profile.resumeKey = undefined;
      user.profile.resume = clean(body.resume, 300);
    }

    await user.save();
    return res.status(200).json({ message: "Profile updated successfully", user: toSafeUser(user), success: true });
  } catch (error) {
    console.error(error);
    return fail(res, 500, "Server error while updating profile");
  }
};

// Opens an uploaded resume. Allowed for: the owner, an admin, or a recruiter whose job this person applied to.
export const getResume = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) return fail(res, 400, "Invalid user id");

    const owner = await User.findById(id).select("profile.resumeKey fullname");
    if (!owner?.profile?.resumeKey) return fail(res, 404, "No resume uploaded");

    let allowed = String(req.user._id) === id || req.user.role === ROLES.ADMIN;
    if (!allowed && req.user.role === ROLES.RECRUITER) {
      const jobs = await Job.find({ created_by: req.user._id }).select("_id");
      allowed = Boolean(await Application.exists({ applicant: id, job: { $in: jobs.map((j) => j._id) } }));
    }
    if (!allowed) return fail(res, 403, "You are not allowed to view this resume");

    return sendDocument(res, owner.profile.resumeKey, `${owner.fullname}-resume.pdf`, {
      download: req.query.download === "1",
    });
  } catch (error) {
    next(error);
  }
};

export const forgotPassword = async (req, res) => {
  try {
    const email = clean(req.body?.email, 120).toLowerCase();
    if (!email) return fail(res, 400, "Email is required");

    const user = await User.findOne({ email });
    if (!user) return fail(res, 404, "No account found with this email");
    if (!user.isVerified) return fail(res, 400, "This email is not verified yet. Please complete signup verification.");

    const otp = setOtp(user);
    await user.save();
    await sendOtpEmail(email, otp);

    return res.status(200).json({ message: "OTP sent to your email.", success: true });
  } catch (error) {
    console.error(error);
    return fail(res, 500, "Server error while sending OTP");
  }
};

export const resetPassword = async (req, res) => {
  try {
    const email = clean(req.body?.email, 120).toLowerCase();
    const otp = clean(req.body?.otp, 10);
    const newPassword = String(req.body?.newPassword || "");

    if (!email || !otp || !newPassword) return fail(res, 400, "All fields are required");
    if (newPassword.length < 6) return fail(res, 400, "Password must be at least 6 characters");

    const user = await User.findOne({ email });
    if (!user) return fail(res, 404, "User not found");

    const problem = await checkOtp(user, otp);
    if (problem) return fail(res, 400, problem);

    user.password = await bcrypt.hash(newPassword, 10);
    user.otp = undefined;
    user.otpExpiry = undefined;
    user.otpAttempts = 0;
    await user.save();

    return res.status(200).json({ message: "Password changed successfully. Please log in.", success: true });
  } catch (error) {
    console.error(error);
    return fail(res, 500, "Server error while resetting password");
  }
};

export const resendOtp = async (req, res) => {
  try {
    const email = clean(req.body?.email, 120).toLowerCase();
    if (!email) return fail(res, 400, "Email is required");

    const user = await User.findOne({ email });
    if (!user) return fail(res, 404, "User not found");
    if (user.isVerified) return fail(res, 400, "Email is already verified. Please log in.");

    const otp = setOtp(user);
    await user.save();
    await sendOtpEmail(email, otp);

    return res.status(200).json({ message: "A new OTP has been sent to your email.", success: true });
  } catch (error) {
    console.error(error);
    return fail(res, 500, "Server error while resending OTP");
  }
};
