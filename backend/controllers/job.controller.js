import { Job } from "../models/job.model.js";
import { Company } from "../models/company.model.js";
import { clean, escapeRegex, isValidId, parseList, toInt } from "../utils/helpers.js";

const fail = (res, status, message) => res.status(status).json({ message, success: false });

// Recruiter posts a job under one of their own companies
export const postJob = async (req, res) => {
  try {
    const { title, description, requirements, salary, location, jobType, experience, position, companyId } = req.body || {};

    if (!title || !description || !requirements || !salary || !location || !jobType || experience === undefined || experience === "" || !position || !companyId) {
      return fail(res, 400, "All fields are required");
    }
    if (!isValidId(companyId)) return fail(res, 400, "Invalid company");

    const salaryNum = Number(salary);
    const experienceNum = toInt(experience);
    const positionNum = toInt(position);
    if (!(salaryNum >= 0) || experienceNum === undefined || experienceNum < 0 || !positionNum || positionNum < 1) {
      return fail(res, 400, "Salary, experience and positions must be valid numbers");
    }

    const company = await Company.findById(companyId);
    if (!company || String(company.userId) !== String(req.user._id)) {
      return fail(res, 403, "You can only post jobs for your own companies");
    }

    const job = await Job.create({
      title: clean(title, 120),
      description: clean(description, 4000),
      requirements: parseList(requirements, 30),
      salary: salaryNum,
      location: clean(location, 80),
      jobType: clean(jobType, 40),
      experienceLevel: experienceNum,
      position: positionNum,
      company: companyId,
      created_by: req.user._id,
    });

    return res.status(201).json({ message: "Job posted successfully.", job, success: true });
  } catch (error) {
    console.error(error);
    return fail(res, 500, "Server Error");
  }
};

// Public: all jobs with optional keyword search
export const getAllJobs = async (req, res) => {
  try {
    const keyword = clean(req.query.keyword, 80);
    const filter = {};
    if (keyword) {
      const rx = new RegExp(escapeRegex(keyword), "i");
      filter.$or = [{ title: rx }, { description: rx }, { location: rx }];
    }

    const jobs = await Job.find(filter).populate({ path: "company" }).sort({ createdAt: -1 });
    return res.status(200).json({ jobs, success: true });
  } catch (error) {
    console.error(error);
    return fail(res, 500, "Server Error");
  }
};

// Public: one job
export const getJobById = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return fail(res, 400, "Invalid job id");

    const job = await Job.findById(req.params.id)
      .populate({ path: "applications" })
      .populate({ path: "company" });
    if (!job) return fail(res, 404, "Job not found");

    return res.status(200).json({ job, success: true });
  } catch (error) {
    console.error(error);
    return fail(res, 500, "Server Error");
  }
};

// Recruiter: only my own jobs
export const getAdminJobs = async (req, res) => {
  try {
    const jobs = await Job.find({ created_by: req.user._id }).populate({ path: "company" }).sort({ createdAt: -1 });
    return res.status(200).json({ jobs, success: true });
  } catch (error) {
    console.error(error);
    return fail(res, 500, "Server Error");
  }
};
