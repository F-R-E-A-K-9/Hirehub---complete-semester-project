import express from "express";
import { requireRole } from "../middleware/roles.js";
import { singleUpload } from "../middleware/multer.js";
import { ROLES } from "../utils/constants.js";
import { registerCompany, getAllCompanies, getCompanyById, updateCompany } from "../controllers/company.controller.js";

const router = express.Router();
const recruiter = requireRole(ROLES.RECRUITER);

router.route("/register").post(recruiter, registerCompany);
router.route("/get").get(recruiter, getAllCompanies);
router.route("/get/:id").get(recruiter, getCompanyById);
router.route("/update/:id").put(recruiter, singleUpload, updateCompany);

export default router;
