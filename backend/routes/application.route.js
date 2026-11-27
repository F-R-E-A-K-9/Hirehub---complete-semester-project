import express from "express";
import { requireRole } from "../middleware/roles.js";
import { ROLES } from "../utils/constants.js";
import { applyJob, getAppliedJobs, getApplicants, updateStatus } from "../controllers/application.controller.js";

const router = express.Router();

// Applying changes data, so it is a POST (it used to be a GET).
router.route("/apply/:id").post(requireRole(ROLES.STUDENT), applyJob);
router.route("/get").get(requireRole(ROLES.STUDENT), getAppliedJobs);
router.route("/:id/applicants").get(requireRole(ROLES.RECRUITER), getApplicants);
router.route("/status/:id/update").post(requireRole(ROLES.RECRUITER), updateStatus);

export default router;
