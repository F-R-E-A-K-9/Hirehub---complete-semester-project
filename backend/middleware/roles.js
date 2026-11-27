import authenticateToken from "./isAuthenticated.js";
import { User } from "../models/user.model.js";
import { ROLES } from "../utils/constants.js";

// Loads the logged-in user from the database and attaches it as req.user.
// Doing this on every request means a role change or a removed account takes effect immediately.
const loadUser = async (req, res, next) => {
  try {
    const user = await User.findById(req.id).select("-password -otp -otpExpiry -otpAttempts");
    if (!user) return res.status(401).json({ message: "Account not found, please log in again", success: false });
    if (!user.isVerified) return res.status(403).json({ message: "Please verify your email first", success: false });
    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
};

// Any logged-in, email-verified user (pending teachers/alumni included).
export const loggedIn = [authenticateToken, loadUser];

// Only the listed roles, and only once approved (Teacher/Alumni wait for the admin).
export const requireRole = (...roles) => [
  authenticateToken,
  loadUser,
  (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: "You do not have permission to do this", success: false });
    }
    if (!req.user.isApproved && req.user.role !== ROLES.ADMIN) {
      return res.status(403).json({ message: "Your account is awaiting admin approval", success: false });
    }
    next();
  },
];
