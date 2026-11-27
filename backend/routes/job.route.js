import express from "express";
import { requireRole } from "../middleware/roles.js";
import { ROLES } from "../utils/constants.js";
import { postJob, getAllJobs, getJobById, getAdminJobs } from "../controllers/job.controller.js";

const router = express.Router();

router.route("/post").post(requireRole(ROLES.RECRUITER), postJob);
router.route("/get").get(getAllJobs); // public
router.route("/getadminjobs").get(requireRole(ROLES.RECRUITER), getAdminJobs);
router.route("/get/:id").get(getJobById); // public

export default router;
