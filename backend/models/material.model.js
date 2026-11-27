import mongoose from "mongoose";
import { BRANCHES, UPLOADER_ROLES } from "../utils/constants.js";

export const reportSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    reason: { type: String, trim: true, maxlength: 300 },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const materialSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 1000, default: "" },
    year: { type: Number, required: true, min: 1, max: 4 },
    branch: { type: String, required: true, enum: BRANCHES },
    subject: { type: String, required: true, trim: true, maxlength: 80 },
    subjectKey: { type: String, required: true, index: true }, // lower-cased subject for grouping
    tags: [{ type: String, trim: true }],

    fileKey: { type: String, required: true }, // private storage key, never sent to the browser
    fileName: { type: String, required: true },
    fileSize: { type: Number, required: true },
    extractedText: { type: String, select: false }, // used only for searching inside PDFs

    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    uploaderRole: { type: String, enum: UPLOADER_ROLES, required: true },
    views: { type: Number, default: 0 },
    reports: [reportSchema],
    reportCount: { type: Number, default: 0, index: true },
  },
  { timestamps: true },
);

materialSchema.index({ year: 1, branch: 1, subjectKey: 1 });
materialSchema.index({ createdAt: -1 });

export const Material = mongoose.model("Material", materialSchema);
