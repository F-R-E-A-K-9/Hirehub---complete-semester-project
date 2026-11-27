import express from "express";
import { requireRole } from "../middleware/roles.js";
import { ROLES } from "../utils/constants.js";
import {
  stats,
  pendingApprovals,
  approveUser,
  rejectUser,
  reportedContent,
  removeContent,
  dismissReports,
} from "../controllers/admin.controller.js";

const router = express.Router();
const admin = requireRole(ROLES.ADMIN);

router.route("/stats").get(admin, stats);
router.route("/pending").get(admin, pendingApprovals);
router.route("/approve/:userId").post(admin, approveUser);
router.route("/reject/:userId").post(admin, rejectUser);
router.route("/reports").get(admin, reportedContent);
router.route("/content/:type/:id").delete(admin, removeContent);
router.route("/content/:type/:id/dismiss").post(admin, dismissReports);

export default router;
