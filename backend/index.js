import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import dotenv from "dotenv";
import connectDB from "./utils/db.js";
import { PUBLIC_DIR } from "./utils/storage.js";
import userRoute from "./routes/user.route.js";
import companyRoute from "./routes/company.route.js";
import jobRoute from "./routes/job.route.js";
import applicationRoute from "./routes/application.route.js";
import materialRoute from "./routes/material.route.js";
import placementRoute from "./routes/placement.route.js";
import mentorshipRoute from "./routes/mentorship.route.js";
import reportRoute from "./routes/report.route.js";
import adminRoute from "./routes/admin.route.js";

dotenv.config({});
const app = express();

// 1) Middleware FIRST. Routes registered before these would have no CORS headers, no parsed
//    cookies and no parsed JSON body (this ordering was the cause of the old "CORS error").
const allowedOrigins = (process.env.CORS_ORIGIN || "http://localhost:5173")
  .split(",")
  .map((o) => o.trim().replace(/\/$/, ""))
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // no Origin header = curl / server-to-server, allow it
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
      const err = new Error(`Origin ${origin} is not allowed by CORS`);
      err.status = 403;
      return callback(err);
    },
    credentials: true,
  }),
);
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// 2) Public images (profile photos, company logos). Documents are NOT served from here.
app.use("/uploads", express.static(PUBLIC_DIR, { maxAge: "7d" }));

// 3) Routes
app.get("/", (req, res) => res.send("API is running..."));
app.get("/api/health", (req, res) => res.json({ status: "ok", success: true }));

app.use("/api/user", userRoute);
app.use("/api/company", companyRoute);
app.use("/api/job", jobRoute);
app.use("/api/application", applicationRoute);
app.use("/api/material", materialRoute);
app.use("/api/placement", placementRoute);
app.use("/api/mentorship", mentorshipRoute);
app.use("/api/report", reportRoute);
app.use("/api/admin", adminRoute);

// 4) Unknown routes and errors always answer with JSON
app.use((req, res) => res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}`, success: false }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  let status = err.status || 500;
  let message = err.message || "Server error";

  if (err.name === "MulterError") {
    status = 400;
    message = err.code === "LIMIT_FILE_SIZE" ? "The file is too large" : `Upload error: ${err.message}`;
  } else if (status >= 500) {
    console.error(err);
    message = "Server error";
  }
  res.status(status).json({ message, success: false });
});

const PORT = process.env.PORT || 5011;

await connectDB();
app.listen(PORT, () => console.log(`Server is running on port ${PORT}`));
