import { Material } from "../models/material.model.js";
import { Experience } from "../models/experience.model.js";
import { SelectionPost } from "../models/selectionPost.model.js";
import { clean, isValidId } from "../utils/helpers.js";

// Content types that can be reported / moderated. Used by the admin controller too.
export const CONTENT_MODELS = {
  material: Material,
  experience: Experience,
  selection: SelectionPost,
};

const fail = (res, status, message) => res.status(status).json({ message, success: false });

export const reportContent = async (req, res) => {
  try {
    const Model = CONTENT_MODELS[req.params.type];
    if (!Model) return fail(res, 400, "Unknown content type");
    if (!isValidId(req.params.id)) return fail(res, 400, "Invalid id");

    const doc = await Model.findById(req.params.id);
    if (!doc) return fail(res, 404, "Content not found");

    const owner = doc.uploadedBy || doc.postedBy;
    if (String(owner) === String(req.user._id)) return fail(res, 400, "You cannot report your own post");
    if (doc.reports.some((r) => String(r.user) === String(req.user._id))) {
      return fail(res, 400, "You have already reported this");
    }

    doc.reports.push({ user: req.user._id, reason: clean(req.body?.reason, 300) });
    doc.reportCount = doc.reports.length;
    await doc.save();

    return res.status(200).json({ message: "Thanks, an admin will review this.", success: true });
  } catch (error) {
    console.error(error);
    return fail(res, 500, "Server error");
  }
};
