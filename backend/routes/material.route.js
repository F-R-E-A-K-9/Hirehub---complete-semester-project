import express from "express";
import { loggedIn, requireRole } from "../middleware/roles.js";
import { pdfUpload } from "../middleware/multer.js";
import { ROLES } from "../utils/constants.js";
import {
  uploadMaterial,
  listMaterials,
  listSubjects,
  summary,
  myMaterials,
  getMaterial,
  getMaterialFile,
  deleteMaterial,
} from "../controllers/material.controller.js";

const router = express.Router();
const uploaders = requireRole(ROLES.STUDENT, ROLES.TEACHER, ROLES.ADMIN);

router.route("/upload").post(uploaders, pdfUpload, uploadMaterial);
router.route("/").get(loggedIn, listMaterials);
router.route("/subjects").get(loggedIn, listSubjects);
router.route("/summary").get(loggedIn, summary);
router.route("/mine").get(loggedIn, myMaterials);
router.route("/:id").get(loggedIn, getMaterial).delete(loggedIn, deleteMaterial);
router.route("/:id/file").get(loggedIn, getMaterialFile);

export default router;
