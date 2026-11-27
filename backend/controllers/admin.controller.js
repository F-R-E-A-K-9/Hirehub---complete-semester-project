import { User } from "../models/user.model.js";
import { Job } from "../models/job.model.js";
import { Application } from "../models/application.model.js";
import { Material } from "../models/material.model.js";
import { Experience } from "../models/experience.model.js";
import { SelectionPost } from "../models/selectionPost.model.js";
import { MentorshipRequest } from "../models/mentorshipRequest.model.js";
import { CONTENT_MODELS } from "./report.controller.js";
import { removeDocument } from "../utils/storage.js";
import { notify } from "../utils/mailer.js";
import { isValidId, PUBLIC_USER_FIELDS } from "../utils/helpers.js";
import { APPROVAL_ROLES, ROLE_LIST } from "../utils/constants.js";

const fail = (res, status, message) => res.status(status).json({ message, success: false });

export const stats = async (req, res) => {
  try {
    const [roleCounts, materials, experiences, selections, jobs, applications, requests, pending, flagged] = await Promise.all([
      Promise.all(ROLE_LIST.map((role) => User.countDocuments({ role, isVerified: true }))),
      Material.countDocuments({}),
      Experience.countDocuments({}),
      SelectionPost.countDocuments({}),
      Job.countDocuments({}),
      Application.countDocuments({}),
      MentorshipRequest.countDocuments({}),
      User.countDocuments({ role: { $in: APPROVAL_ROLES }, isApproved: false, isVerified: true }),
      Promise.all(Object.values(CONTENT_MODELS).map((M) => M.countDocuments({ reportCount: { $gt: 0 } }))),
    ]);

    const users = Object.fromEntries(ROLE_LIST.map((role, i) => [role, roleCounts[i]]));
    return res.status(200).json({
      stats: {
        users,
        totalUsers: roleCounts.reduce((a, b) => a + b, 0),
        materials,
        experiences,
        selections,
        jobs,
        applications,
        mentorshipRequests: requests,
        pendingApprovals: pending,
        flaggedContent: flagged.reduce((a, b) => a + b, 0),
      },
      success: true,
    });
  } catch (error) {
    console.error(error);
    return fail(res, 500, "Server error");
  }
};

export const pendingApprovals = async (req, res) => {
  try {
    const users = await User.find({ role: { $in: APPROVAL_ROLES }, isApproved: false, isVerified: true })
      .select("fullname email role branch batchYear currentCompany currentRole createdAt")
      .sort({ createdAt: 1 })
      .lean();
    return res.status(200).json({ users, success: true });
  } catch (error) {
    console.error(error);
    return fail(res, 500, "Server error");
  }
};

const findPendingUser = async (id) => {
  if (!isValidId(id)) return null;
  return User.findOne({ _id: id, role: { $in: APPROVAL_ROLES }, isApproved: false });
};

export const approveUser = async (req, res) => {
  try {
    const user = await findPendingUser(req.params.userId);
    if (!user) return fail(res, 404, "No pending account found");

    user.isApproved = true;
    await user.save();
    notify(user.email, "Your Job Hunt account was approved", "Account approved", `Welcome aboard, ${user.fullname}. You can now use everything available to ${user.role.toLowerCase()}s.`);
    return res.status(200).json({ message: `${user.fullname} approved`, success: true });
  } catch (error) {
    console.error(error);
    return fail(res, 500, "Server error");
  }
};

// Rejecting removes the pending account so the person can sign up again with correct details.
export const rejectUser = async (req, res) => {
  try {
    const user = await findPendingUser(req.params.userId);
    if (!user) return fail(res, 404, "No pending account found");

    await User.deleteOne({ _id: user._id });
    notify(user.email, "Your Job Hunt account request", "Account not approved", "We could not approve your account request. You are welcome to sign up again with correct details.");
    return res.status(200).json({ message: `${user.fullname} rejected`, success: true });
  } catch (error) {
    console.error(error);
    return fail(res, 500, "Server error");
  }
};

// Everything that users have reported, newest reports first.
export const reportedContent = async (req, res) => {
  try {
    const items = [];
    for (const [type, Model] of Object.entries(CONTENT_MODELS)) {
      const docs = await Model.find({ reportCount: { $gt: 0 } })
        .populate({ path: type === "material" ? "uploadedBy" : "postedBy", select: PUBLIC_USER_FIELDS })
        .lean();
      docs.forEach((d) =>
        items.push({
          type,
          _id: d._id,
          title: d.title || `${d.company}: ${d.role}`,
          author: d.uploadedBy || d.postedBy,
          reportCount: d.reportCount,
          reasons: (d.reports || []).map((r) => r.reason).filter(Boolean),
          createdAt: d.createdAt,
        }),
      );
    }
    items.sort((a, b) => b.reportCount - a.reportCount);
    return res.status(200).json({ items, success: true });
  } catch (error) {
    console.error(error);
    return fail(res, 500, "Server error");
  }
};

export const removeContent = async (req, res) => {
  try {
    const Model = CONTENT_MODELS[req.params.type];
    if (!Model || !isValidId(req.params.id)) return fail(res, 400, "Invalid content");

    const doc = await Model.findById(req.params.id);
    if (!doc) return fail(res, 404, "Content not found");

    await Model.deleteOne({ _id: doc._id });
    await removeDocument(doc.fileKey || doc.resumeKey);
    return res.status(200).json({ message: "Content removed", success: true });
  } catch (error) {
    console.error(error);
    return fail(res, 500, "Server error");
  }
};

// The reports were wrong: keep the content, clear the flags.
export const dismissReports = async (req, res) => {
  try {
    const Model = CONTENT_MODELS[req.params.type];
    if (!Model || !isValidId(req.params.id)) return fail(res, 400, "Invalid content");

    const doc = await Model.findById(req.params.id);
    if (!doc) return fail(res, 404, "Content not found");

    doc.reports = [];
    doc.reportCount = 0;
    await doc.save();
    return res.status(200).json({ message: "Reports dismissed", success: true });
  } catch (error) {
    console.error(error);
    return fail(res, 500, "Server error");
  }
};

