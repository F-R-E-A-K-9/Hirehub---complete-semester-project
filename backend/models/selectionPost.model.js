import mongoose from "mongoose";
import { OFFER_TYPES } from "../utils/constants.js";
import { reportSchema } from "./material.model.js";

const selectionPostSchema = new mongoose.Schema(
  {
    company: { type: String, required: true, trim: true, maxlength: 80 },
    companyKey: { type: String, required: true, index: true },
    role: { type: String, required: true, trim: true, maxlength: 80 },
    offerType: { type: String, enum: OFFER_TYPES, default: "Full-time" },
    package: { type: Number, min: 0, max: 1000 }, // LPA for full time, stipend/month (k) is not tracked
    batch: { type: Number, required: true },
    note: { type: String, trim: true, maxlength: 1000, default: "" },

    resumeKey: { type: String }, // private storage key of the shared resume (optional)
    resumeName: { type: String },
    consent: { type: Boolean, default: false }, // person agreed to share the resume

    postedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    reports: [reportSchema],
    reportCount: { type: Number, default: 0, index: true },
  },
  { timestamps: true },
);

selectionPostSchema.index({ createdAt: -1 });

export const SelectionPost = mongoose.model("SelectionPost", selectionPostSchema);
