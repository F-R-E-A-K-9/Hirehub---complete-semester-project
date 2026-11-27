import express from "express";
import { loggedIn } from "../middleware/roles.js";
import { reportContent } from "../controllers/report.controller.js";

const router = express.Router();
router.route("/:type/:id").post(loggedIn, reportContent);
export default router;
