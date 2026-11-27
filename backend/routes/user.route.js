import express from "express";
import {
  register,
  verifyOtp,
  login,
  logout,
  me,
  updateProfile,
  getResume,
  forgotPassword,
  resetPassword,
  resendOtp,
} from "../controllers/user.controller.js";
import { singleUpload, profileUpload } from "../middleware/multer.js";
import { loggedIn } from "../middleware/roles.js";

const router = express.Router();

router.route("/register").post(singleUpload, register);
router.route("/verify-otp").post(verifyOtp);
router.route("/resend-otp").post(resendOtp);
router.route("/forgot-password").post(forgotPassword);
router.route("/reset-password").post(resetPassword);
router.route("/login").post(login);
router.route("/logout").post(logout);
router.route("/me").get(loggedIn, me);
router.route("/profile/update").post(loggedIn, profileUpload, updateProfile);
router.route("/:id/resume").get(loggedIn, getResume);

export default router;
