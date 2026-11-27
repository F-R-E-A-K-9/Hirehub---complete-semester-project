import { Application } from "../models/application.model.js";
import { Job } from "../models/job.model.js";
import { isValidId } from "../utils/helpers.js";
import { notify } from "../utils/mailer.js";

const fail = (res, status, message) => res.status(status).json({ message, success: false });

// Only these fields of an applicant are ever sent to a recruiter.
const APPLICANT_FIELDS = "fullname email phoneNumber branch currentYear profile.bio profile.skills profile.resume profile.profilePhoto";

// Student applies to a job
export const applyJob = async (req, res) => {
  try {
    const jobId = req.params.id;
    if (!isValidId(jobId)) return fail(res, 400, "Invalid job id");

    const job = await Job.findById(jobId);
    if (!job) return fail(res, 404, "Job not found");

    if (await Application.exists({ job: jobId, applicant: req.user._id })) {
      return fail(res, 400, "You have already applied for this job");
    }

    let application;
    try {
      application = await Application.create({ job: jobId, applicant: req.user._id });
    } catch (error) {
      if (error.code === 11000) return fail(res, 400, "You have already applied for this job");
      throw error;
    }

    job.applications.push(application._id);
    await job.save();

    return res.status(201).json({ message: "Application submitted", success: true });
  } catch (error) {
    console.error(error);
    return fail(res, 500, "Server error");
  }
};

// Student: my applications
export const getAppliedJobs = async (req, res) => {
  try {
    const applications = await Application.find({ applicant: req.user._id })
      .sort({ createdAt: -1 })
      .populate({ path: "job", populate: { path: "company" } });

    return res.status(200).json({ application: applications, success: true });
  } catch (error) {
    console.error(error);
    return fail(res, 500, "Server error");
  }
};

// Recruiter: applicants of one of my jobs
export const getApplicants = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return fail(res, 400, "Invalid job id");

    const job = await Job.findById(req.params.id).populate({
      path: "applications",
      populate: { path: "applicant", select: APPLICANT_FIELDS },
    });
    if (!job) return fail(res, 404, "Job not found");
    if (String(job.created_by) !== String(req.user._id)) return fail(res, 403, "This is not your job posting");

    return res.status(200).json({ job, success: true });
  } catch (error) {
    console.error(error);
    return fail(res, 500, "Server error");
  }
};

// Recruiter: accept or reject an applicant
export const updateStatus = async (req, res) => {
  try {
    const status = String(req.body?.status || "").toLowerCase();
    if (!status) return fail(res, 400, "status is required");
    if (!["pending", "accepted", "rejected"].includes(status)) return fail(res, 400, "Invalid status");
    if (!isValidId(req.params.id)) return fail(res, 400, "Invalid application id");

    const application = await Application.findById(req.params.id).populate("job").populate("applicant", "email fullname");
    if (!application) return fail(res, 404, "Application not found.");
    if (String(application.job?.created_by) !== String(req.user._id)) {
      return fail(res, 403, "You can only update applications for your own jobs");
    }

    application.status = status;
    await application.save();

    if (status !== "pending" && application.applicant?.email) {
      notify(
        application.applicant.email,
        `Your application was ${status}`,
        "Application update",
        `Your application for <b>${application.job.title}</b> has been <b>${status}</b>.`,
      );
    }

    return res.status(200).json({ message: "Application status updated", success: true });
  } catch (error) {
    console.error(error);
    return fail(res, 500, "Server error");
  }
};
