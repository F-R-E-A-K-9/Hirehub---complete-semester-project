import mongoose from "mongoose";
import { DIFFICULTIES, OFFER_TYPES, RESULTS } from "../utils/constants.js";
import { reportSchema } from "./material.model.js";

const roundSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 }, // e.g. "Online assessment", "Technical 1"
    questions: { type: String, trim: true, maxlength: 4000, default: "" },
    notes: { type: String, trim: true, maxlength: 2000, default: "" },
  },
  { _id: false },
);

const experienceSchema = new mongoose.Schema(
  {
    company: { type: String, required: true, trim: true, maxlength: 80 },
    companyKey: { type: String, required: true, index: true },
    role: { type: String, required: true, trim: true, maxlength: 80 },
    offerType: { type: String, enum: OFFER_TYPES, default: "Full-time" },
    batch: { type: Number },
    difficulty: { type: String, enum: DIFFICULTIES, required: true },
    result: { type: String, enum: RESULTS, required: true },
    rounds: { type: [roundSchema], validate: (v) => v.length >= 1 && v.length <= 8 },
    tips: { type: String, trim: true, maxlength: 3000, default: "" },

    postedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    reports: [reportSchema],
    reportCount: { type: Number, default: 0, index: true },
  },
  { timestamps: true },
);

experienceSchema.index({ createdAt: -1 });

export const Experience = mongoose.model("Experience", experienceSchema);
