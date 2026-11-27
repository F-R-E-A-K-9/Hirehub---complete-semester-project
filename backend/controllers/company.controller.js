import { Company } from "../models/company.model.js";
import { clean, isValidId } from "../utils/helpers.js";
import { trySaveImage } from "../utils/storage.js";

const fail = (res, status, message) => res.status(status).json({ message, success: false });
const isOwner = (company, req) => String(company.userId) === String(req.user._id);

export const registerCompany = async (req, res) => {
  try {
    const companyName = clean(req.body?.companyName, 80);
    if (!companyName) return fail(res, 400, "Company name is required");

    if (await Company.findOne({ name: companyName })) return fail(res, 400, "Company already exists");

    const company = await Company.create({ name: companyName, userId: req.user._id });
    return res.status(201).json({ message: "Company registered successfully.", company, success: true });
  } catch (error) {
    console.error(error);
    return fail(res, 500, "Server Error");
  }
};

export const getAllCompanies = async (req, res) => {
  try {
    const companies = await Company.find({ userId: req.user._id }).sort({ createdAt: -1 });
    return res.status(200).json({ companies, success: true });
  } catch (error) {
    console.error(error);
    return fail(res, 500, "Server Error");
  }
};

export const getCompanyById = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return fail(res, 400, "Invalid company id");

    const company = await Company.findById(req.params.id);
    if (!company) return fail(res, 404, "Company not found");
    if (!isOwner(company, req)) return fail(res, 403, "This is not your company");

    return res.status(200).json({ company, success: true });
  } catch (error) {
    console.error(error);
    return fail(res, 500, "Server Error");
  }
};

export const updateCompany = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return fail(res, 400, "Invalid company id");

    const company = await Company.findById(req.params.id);
    if (!company) return fail(res, 404, "Company not found");
    if (!isOwner(company, req)) return fail(res, 403, "This is not your company");

    const { name, description, website, location } = req.body || {};
    if (name !== undefined && clean(name)) {
      const newName = clean(name, 80);
      if (newName !== company.name && (await Company.findOne({ name: newName }))) {
        return fail(res, 400, "Another company already uses this name");
      }
      company.name = newName;
    }
    if (description !== undefined) company.description = clean(description, 1000);
    if (website !== undefined) company.website = clean(website, 200);
    if (location !== undefined) company.location = clean(location, 80);

    const logoUrl = await trySaveImage(req.file, "logos");
    if (logoUrl) company.logo = logoUrl;

    await company.save();
    return res.status(200).json({ message: "Company updated", company, success: true });
  } catch (error) {
    console.error(error);
    return fail(res, 500, "Server Error");
  }
};
