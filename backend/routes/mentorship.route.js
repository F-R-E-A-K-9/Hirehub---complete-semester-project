import express from "express";
import { loggedIn, requireRole } from "../middleware/roles.js";
import { ROLES } from "../utils/constants.js";
import {
  listAlumni,
  sendRequest,
  myRequests,
  incomingRequests,
  respond,
  cancelRequest,
} from "../controllers/mentorship.controller.js";

const router = express.Router();

router.route("/alumni").get(loggedIn, listAlumni);
router.route("/request").post(requireRole(ROLES.STUDENT), sendRequest);
router.route("/mine").get(requireRole(ROLES.STUDENT), myRequests);
router.route("/incoming").get(requireRole(ROLES.ALUMNI), incomingRequests);
router.route("/:id/respond").post(requireRole(ROLES.ALUMNI), respond);
router.route("/:id").delete(requireRole(ROLES.STUDENT), cancelRequest);

export default router;
