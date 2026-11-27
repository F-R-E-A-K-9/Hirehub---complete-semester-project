import express from "express";
import { loggedIn, requireRole } from "../middleware/roles.js";
import { pdfUpload } from "../middleware/multer.js";
import { ROLES } from "../utils/constants.js";
import {
  createSelection,
  listSelections,
  getSelectionResume,
  deleteSelection,
  createExperience,
  listExperiences,
  getExperience,
  deleteExperience,
  listCompanies,
} from "../controllers/placement.controller.js";

const router = express.Router();
const sharers = requireRole(ROLES.STUDENT, ROLES.ALUMNI);

router.route("/companies").get(loggedIn, listCompanies);

router.route("/selections").get(loggedIn, listSelections).post(sharers, pdfUpload, createSelection);
router.route("/selections/:id").delete(loggedIn, deleteSelection);
router.route("/selections/:id/resume").get(loggedIn, getSelectionResume);

router.route("/experiences").get(loggedIn, listExperiences).post(sharers, createExperience);
router.route("/experiences/:id").get(loggedIn, getExperience).delete(loggedIn, deleteExperience);

export default router;
