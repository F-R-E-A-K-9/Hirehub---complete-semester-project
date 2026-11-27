import { SelectionPost } from "../models/selectionPost.model.js";
import { Experience } from "../models/experience.model.js";
import { saveDocument, removeDocument, sendDocument } from "../utils/storage.js";
import { isPdfBuffer } from "../utils/pdfText.js";
import {
  clean,
  escapeRegex,
  getPaging,
  isValidId,
  normalizeCompany,
  PUBLIC_USER_FIELDS,
  tokenize,
  toInt,
} from "../utils/helpers.js";
import { DIFFICULTIES, OFFER_TYPES, RESULTS, ROLES } from "../utils/constants.js";

const fail = (res, status, message) => res.status(status).json({ message, success: false });
const uploader = { path: "postedBy", select: PUBLIC_USER_FIELDS };
const isOwnerOrAdmin = (doc, user) => String(doc.postedBy?._id || doc.postedBy) === String(user._id) || user.role === ROLES.ADMIN;

const validBatch = (batch) => batch && batch >= 2010 && batch <= new Date().getFullYear() + 2;

// ================= selections (with optional resume) =================

const selectionItem = (p, user) => ({
  _id: p._id,
  company: p.company,
  companyKey: p.companyKey,
  role: p.role,
  offerType: p.offerType,
  package: p.package,
  batch: p.batch,
  note: p.note,
  hasResume: Boolean(p.resumeKey),
  postedBy: p.postedBy,
  createdAt: p.createdAt,
  canDelete: isOwnerOrAdmin(p, user),
});

export const createSelection = async (req, res) => {
  let resumeKey;
  try {
    const body = req.body || {};
    const company = clean(body.company, 80);
    const role = clean(body.role, 80);
    const offerType = clean(body.offerType, 20) || "Full-time";
    const batch = toInt(body.batch);
    const pkg = body.package === undefined || body.package === "" ? undefined : Number(body.package);
    const consent = String(body.consent) === "true";

    if (company.length < 2 || role.length < 2) return fail(res, 400, "Company and role are required");
    if (!OFFER_TYPES.includes(offerType)) return fail(res, 400, "Invalid offer type");
    if (!validBatch(batch)) return fail(res, 400, "Please enter a valid batch (passing-out year)");
    if (pkg !== undefined && !(pkg >= 0 && pkg <= 1000)) return fail(res, 400, "Package must be a number (LPA)");

    if (req.file) {
      if (!isPdfBuffer(req.file.buffer)) return fail(res, 400, "The resume must be a valid PDF");
      if (!consent) return fail(res, 400, "Please confirm that you agree to share your resume");
      resumeKey = await saveDocument(req.file, "resumes");
    }

    const post = await SelectionPost.create({
      company,
      companyKey: normalizeCompany(company),
      role,
      offerType,
      package: pkg,
      batch,
      note: clean(body.note, 1000),
      resumeKey,
      resumeName: req.file?.originalname,
      consent: Boolean(req.file) && consent,
      postedBy: req.user._id,
    });

    return res.status(201).json({ message: "Selection shared", selection: selectionItem(post, req.user), success: true });
  } catch (error) {
    if (resumeKey) await removeDocument(resumeKey);
    console.error(error);
    return fail(res, 500, "Server error while saving");
  }
};

export const listSelections = async (req, res) => {
  try {
    const { page, limit, skip } = getPaging(req.query);
    const filter = {};
    if (clean(req.query.company)) filter.companyKey = normalizeCompany(req.query.company);
    const terms = tokenize(req.query.q, 4);
    if (terms.length) {
      filter.$and = terms.map((t) => {
        const rx = new RegExp(escapeRegex(t), "i");
        return { $or: [{ company: rx }, { role: rx }, { note: rx }] };
      });
    }

    const [total, docs] = await Promise.all([
      SelectionPost.countDocuments(filter),
      SelectionPost.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate(uploader).lean(),
    ]);
    return res.status(200).json({
      selections: docs.map((p) => selectionItem(p, req.user)),
      total,
      page,
      pages: Math.ceil(total / limit) || 1,
      success: true,
    });
  } catch (error) {
    console.error(error);
    return fail(res, 500, "Server error");
  }
};

export const getSelectionResume = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) return fail(res, 400, "Invalid id");
    const post = await SelectionPost.findById(req.params.id).select("resumeKey resumeName");
    if (!post?.resumeKey) return fail(res, 404, "No resume shared for this post");
    return sendDocument(res, post.resumeKey, post.resumeName || "resume.pdf", { download: req.query.download === "1" });
  } catch (error) {
    next(error);
  }
};

export const deleteSelection = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return fail(res, 400, "Invalid id");
    const post = await SelectionPost.findById(req.params.id);
    if (!post) return fail(res, 404, "Post not found");
    if (!isOwnerOrAdmin(post, req.user)) return fail(res, 403, "Only the author or an admin can remove this");

    await SelectionPost.deleteOne({ _id: post._id });
    await removeDocument(post.resumeKey);
    return res.status(200).json({ message: "Post removed", success: true });
  } catch (error) {
    console.error(error);
    return fail(res, 500, "Server error");
  }
};

// ================= interview experiences =================

const experienceItem = (e, user, full = false) => ({
  _id: e._id,
  company: e.company,
  companyKey: e.companyKey,
  role: e.role,
  offerType: e.offerType,
  batch: e.batch,
  difficulty: e.difficulty,
  result: e.result,
  roundCount: e.rounds?.length || 0,
  ...(full ? { rounds: e.rounds, tips: e.tips } : { preview: e.tips ? e.tips.slice(0, 160) : "" }),
  postedBy: e.postedBy,
  createdAt: e.createdAt,
  canDelete: isOwnerOrAdmin(e, user),
});

export const createExperience = async (req, res) => {
  try {
    const body = req.body || {};
    const company = clean(body.company, 80);
    const role = clean(body.role, 80);
    const offerType = clean(body.offerType, 20) || "Full-time";
    const difficulty = clean(body.difficulty, 10);
    const result = clean(body.result, 10);
    const batch = toInt(body.batch);

    if (company.length < 2 || role.length < 2) return fail(res, 400, "Company and role are required");
    if (!OFFER_TYPES.includes(offerType)) return fail(res, 400, "Invalid offer type");
    if (!DIFFICULTIES.includes(difficulty)) return fail(res, 400, "Please choose the difficulty");
    if (!RESULTS.includes(result)) return fail(res, 400, "Please choose the result");
    if (batch !== undefined && !validBatch(batch)) return fail(res, 400, "Please enter a valid batch year");

    const rawRounds = Array.isArray(body.rounds) ? body.rounds : [];
    const rounds = rawRounds
      .slice(0, 8)
      .map((r) => ({ name: clean(r?.name, 80), questions: clean(r?.questions, 4000), notes: clean(r?.notes, 2000) }))
      .filter((r) => r.name);
    if (rounds.length === 0) return fail(res, 400, "Add at least one round with a name");
    if (!rounds.some((r) => r.questions)) return fail(res, 400, "Please describe what was asked in at least one round");

    const experience = await Experience.create({
      company,
      companyKey: normalizeCompany(company),
      role,
      offerType,
      batch,
      difficulty,
      result,
      rounds,
      tips: clean(body.tips, 3000),
      postedBy: req.user._id,
    });

    return res.status(201).json({ message: "Experience shared", experience: experienceItem(experience, req.user, true), success: true });
  } catch (error) {
    console.error(error);
    return fail(res, 500, "Server error while saving");
  }
};

export const listExperiences = async (req, res) => {
  try {
    const { page, limit, skip } = getPaging(req.query);
    const filter = {};
    if (clean(req.query.company)) filter.companyKey = normalizeCompany(req.query.company);
    if (DIFFICULTIES.includes(req.query.difficulty)) filter.difficulty = req.query.difficulty;
    if (RESULTS.includes(req.query.result)) filter.result = req.query.result;

    const terms = tokenize(req.query.q, 4);
    if (terms.length) {
      filter.$and = terms.map((t) => {
        const rx = new RegExp(escapeRegex(t), "i");
        return {
          $or: [{ company: rx }, { role: rx }, { tips: rx }, { "rounds.name": rx }, { "rounds.questions": rx }, { "rounds.notes": rx }],
        };
      });
    }

    const [total, docs] = await Promise.all([
      Experience.countDocuments(filter),
      Experience.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate(uploader).lean(),
    ]);
    return res.status(200).json({
      experiences: docs.map((e) => experienceItem(e, req.user)),
      total,
      page,
      pages: Math.ceil(total / limit) || 1,
      success: true,
    });
  } catch (error) {
    console.error(error);
    return fail(res, 500, "Server error");
  }
};

export const getExperience = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return fail(res, 400, "Invalid id");
    const doc = await Experience.findById(req.params.id).populate(uploader).lean();
    if (!doc) return fail(res, 404, "Experience not found");
    const reportedByMe = (doc.reports || []).some((r) => String(r.user) === String(req.user._id));
    return res.status(200).json({ experience: { ...experienceItem(doc, req.user, true), reportedByMe }, success: true });
  } catch (error) {
    console.error(error);
    return fail(res, 500, "Server error");
  }
};

export const deleteExperience = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return fail(res, 400, "Invalid id");
    const doc = await Experience.findById(req.params.id);
    if (!doc) return fail(res, 404, "Experience not found");
    if (!isOwnerOrAdmin(doc, req.user)) return fail(res, 403, "Only the author or an admin can remove this");
    await Experience.deleteOne({ _id: doc._id });
    return res.status(200).json({ message: "Experience removed", success: true });
  } catch (error) {
    console.error(error);
    return fail(res, 500, "Server error");
  }
};

// ================= company directory =================

export const listCompanies = async (req, res) => {
  try {
    const [selections, experiences] = await Promise.all([
      SelectionPost.find({}).select("company companyKey package").lean(),
      Experience.find({}).select("company companyKey").lean(),
    ]);

    const map = new Map();
    const touch = (row) => {
      if (!map.has(row.companyKey)) map.set(row.companyKey, { key: row.companyKey, name: row.company, selections: 0, experiences: 0, maxPackage: null });
      return map.get(row.companyKey);
    };
    selections.forEach((row) => {
      const c = touch(row);
      c.selections += 1;
      if (typeof row.package === "number") c.maxPackage = Math.max(c.maxPackage ?? 0, row.package);
    });
    experiences.forEach((row) => {
      touch(row).experiences += 1;
    });

    let companies = [...map.values()];
    const q = clean(req.query.q, 60).toLowerCase();
    if (q) companies = companies.filter((c) => c.name.toLowerCase().includes(q));
    companies.sort((a, b) => b.selections + b.experiences - (a.selections + a.experiences) || a.name.localeCompare(b.name));

    return res.status(200).json({ companies, success: true });
  } catch (error) {
    console.error(error);
    return fail(res, 500, "Server error");
  }
};
