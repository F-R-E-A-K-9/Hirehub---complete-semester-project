import mongoose from "mongoose";
import { BRANCHES, ROLE_LIST, ROLES } from "../utils/constants.js";

const userSchema = new mongoose.Schema(
  {
    fullname: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phoneNumber: { type: String, required: true, unique: true, trim: true },
    password: { type: String, required: true },
    role: { type: String, enum: ROLE_LIST, default: ROLES.STUDENT, required: true },

    // Email verification (OTP)
    isVerified: { type: Boolean, default: false },
    otp: { type: String },
    otpExpiry: { type: Date },
    otpAttempts: { type: Number, default: 0 },

    // Teachers and alumni must be approved by an admin before they can contribute.
    isApproved: { type: Boolean, default: true },

    // Campus details
    branch: { type: String, enum: BRANCHES },
    currentYear: { type: Number, min: 1, max: 4 }, // students: year of study
    batchYear: { type: Number }, // alumni: year of passing out
    currentCompany: { type: String, trim: true }, // alumni
    currentRole: { type: String, trim: true }, // alumni

    profile: {
      bio: { type: String },
      skills: [{ type: String }],
      resume: { type: String }, // external link OR link to our private resume endpoint
      resumeKey: { type: String }, // key of the uploaded resume PDF (private storage)
      profilePhoto: { type: String, default: "" },
      company: { type: mongoose.Schema.Types.ObjectId, ref: "Company" },
    },
  },
  { timestamps: true },
);

export const User = mongoose.model("User", userSchema);
