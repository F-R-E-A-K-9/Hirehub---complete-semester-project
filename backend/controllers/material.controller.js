import { Material } from "../models/material.model.js";
import { saveDocument, removeDocument, sendDocument } from "../utils/storage.js";
import { extractPdfText, isPdfBuffer } from "../utils/pdfText.js";
import { clean, escapeRegex, getPaging, isValidId, parseList, PUBLIC_USER_FIELDS, toInt, tokenize } from "../utils/helpers.js";
import { BRANCHES, ROLES, UPLOADER_ROLES, YEARS } from "../utils/constants.js";

const fail = (res, status, message) => res.status(status).json({ message, success: false });

const SEARCH_CANDIDATES = 300; // how many matches we score in memory before paginating

// What the browser is allowed to see about a material (never fileKey or the extracted text).
const toItem = (m, user, extra = {}) => ({
  _id: m._id,
  title: m.title,
  description: m.description,
  year: m.year,
  branch: m.branch,
  subject: m.subject,
  tags: m.tags,
  fileName: m.fileName,
  fileSize: m.fileSize,
  uploaderRole: m.uploaderRole,
  uploadedBy: m.uploadedBy,
  views: m.views,
  reportCount: m.reports?.length || 0,
  createdAt: m.createdAt,
  canDelete:
    Boolean(user) &&
    (String(m.uploadedBy?._id || m.uploadedBy) === String(user._id) ||
      user.role === ROLES.TEACHER ||
      user.role === ROLES.ADMIN),
  ...extra,
});

// ---------- upload ----------
export const uploadMaterial = async (req, res) => {
  let fileKey;
  try {
    const body = req.body || {};
    const title = clean(body.title, 120);
    const subject = clean(body.subject, 80);
    const description = clean(body.description, 1000);
    const year = toInt(body.year);
    const branch = clean(body.branch, 20);

    if (!req.file) return fail(res, 400, "Please attach a PDF file");
    if (!isPdfBuffer(req.file.buffer)) return fail(res, 400, "The file is not a valid PDF");
    if (title.length < 3) return fail(res, 400, "Title must be at least 3 characters");
    if (subject.length < 2) return fail(res, 400, "Please enter the subject name");
    if (!YEARS.includes(year)) return fail(res, 400, "Please choose a year between 1 and 4");
    if (!BRANCHES.includes(branch)) return fail(res, 400, "Please choose a valid branch");

    fileKey = await saveDocument(req.file, "materials");
    const extractedText = await extractPdfText(req.file.buffer);

    const material = await Material.create({
      title,
      description,
      year,
      branch,
      subject,
      subjectKey: subject.toLowerCase(),
      tags: parseList(body.tags, 10),
      fileKey,
      fileName: req.file.originalname,
      fileSize: req.file.size,
      extractedText,
      uploadedBy: req.user._id,
      uploaderRole: UPLOADER_ROLES.includes(req.user.role) ? req.user.role : ROLES.STUDENT,
    });

    return res.status(201).json({
      message: "Material uploaded",
      material: toItem(material, req.user),
      searchable: extractedText.length > 0,
      success: true,
    });
  } catch (error) {
    if (fileKey) await removeDocument(fileKey);
    console.error(error);
    return fail(res, 500, "Server error while uploading");
  }
};

// ---------- browse + search ----------
const countOccurrences = (text, term, cap = 5) => {
  let count = 0;
  let from = 0;
  while (count < cap) {
    const idx = text.indexOf(term, from);
    if (idx === -1) break;
    count += 1;
    from = idx + term.length;
  }
  return count;
};

// Score one candidate for the search words and say where they matched.
const scoreMaterial = (m, terms) => {
  const title = m.title.toLowerCase();
  const subject = m.subject.toLowerCase();
  const description = (m.description || "").toLowerCase();
  const tags = (m.tags || []).map((t) => t.toLowerCase());
  const body = (m.extractedText || "").toLowerCase();

  let score = m.uploaderRole === ROLES.TEACHER ? 2 : 0; // official notes get a small boost
  const matched = new Set();
  let snippetAt = -1;

  for (const term of terms) {
    if (title.includes(term)) {
      score += 10 + (title.startsWith(term) || title.includes(` ${term}`) ? 3 : 0);
      matched.add("title");
    }
    if (subject.includes(term)) { score += 6; matched.add("subject"); }
    if (tags.some((t) => t.includes(term))) { score += 4; matched.add("tags"); }
    if (description.includes(term)) { score += 2; matched.add("description"); }
    const hits = countOccurrences(body, term);
    if (hits) {
      score += hits;
      matched.add("pdf");
      // Every PDF starts with its own title line, so prefer a match further into the text for the snippet.
      if (snippetAt === -1) {
        const later = body.indexOf(term, 160);
        snippetAt = later !== -1 ? later : body.indexOf(term);
      }
    }
  }

  let snippet;
  if (snippetAt !== -1) {
    const start = Math.max(0, snippetAt - 70);
    const end = Math.min(m.extractedText.length, snippetAt + 110);
    snippet = `${start > 0 ? "..." : ""}${m.extractedText.slice(start, end).trim()}${end < m.extractedText.length ? "..." : ""}`;
  }
  return { score, matchedIn: [...matched], snippet };
};

export const listMaterials = async (req, res) => {
  try {
    const q = clean(req.query.q, 100);
    const year = toInt(req.query.year);
    const branch = clean(req.query.branch, 20);
    const subject = clean(req.query.subject, 80).toLowerCase();
    const uploaderRole = clean(req.query.uploaderRole, 20);
    const sort = clean(req.query.sort, 20) || "latest";
    const { page, limit, skip } = getPaging(req.query);

    const filter = {};
    if (YEARS.includes(year)) filter.year = year;
    if (BRANCHES.includes(branch)) {
      // "Common" material (first-year subjects) is useful for every branch, so it is always included.
      filter.branch = branch === "Common" ? "Common" : { $in: [branch, "Common"] };
    }
    if (subject) filter.subjectKey = subject;
    if ([ROLES.STUDENT, ROLES.TEACHER].includes(uploaderRole)) filter.uploaderRole = uploaderRole;

    const terms = tokenize(q);
    const populateUploader = { path: "uploadedBy", select: PUBLIC_USER_FIELDS };

    // ----- search: every word must appear somewhere (title, subject, tags, description or inside the PDF)
    if (terms.length) {
      filter.$and = terms.map((t) => {
        const rx = new RegExp(escapeRegex(t), "i");
        return { $or: [{ title: rx }, { subject: rx }, { tags: rx }, { description: rx }, { extractedText: rx }] };
      });

      const candidates = await Material.find(filter)
        .select("+extractedText")
        .sort({ createdAt: -1 })
        .limit(SEARCH_CANDIDATES)
        .populate(populateUploader)
        .lean();

      const scored = candidates
        .map((m) => ({ m, ...scoreMaterial(m, terms) }))
        .sort((a, b) => b.score - a.score || new Date(b.m.createdAt) - new Date(a.m.createdAt));

      const total = scored.length;
      const items = scored
        .slice(skip, skip + limit)
        .map(({ m, matchedIn, snippet }) => toItem(m, req.user, { matchedIn, snippet }));

      return res.status(200).json({ materials: items, total, page, pages: Math.ceil(total / limit) || 1, success: true });
    }

    // ----- plain browsing
    const sortBy = sort === "popular" ? { views: -1, createdAt: -1 } : sort === "title" ? { title: 1 } : { createdAt: -1 };
    const [total, docs] = await Promise.all([
      Material.countDocuments(filter),
      Material.find(filter).sort(sortBy).skip(skip).limit(limit).populate(populateUploader).lean(),
    ]);

    return res.status(200).json({
      materials: docs.map((m) => toItem(m, req.user)),
      total,
      page,
      pages: Math.ceil(total / limit) || 1,
      success: true,
    });
  } catch (error) {
    console.error(error);
    return fail(res, 500, "Server error while loading materials");
  }
};

// Subjects (with counts) for a year/branch, used for the subject chips.
export const listSubjects = async (req, res) => {
  try {
    const year = toInt(req.query.year);
    const branch = clean(req.query.branch, 20);
    const match = {};
    if (YEARS.includes(year)) match.year = year;
    if (BRANCHES.includes(branch)) match.branch = branch === "Common" ? "Common" : { $in: [branch, "Common"] };

    // Group in JavaScript: only two tiny fields per document are loaded, and it keeps the query simple.
    const rows = await Material.find(match).select("subject subjectKey").lean();
    const grouped = new Map();
    for (const r of rows) {
      const entry = grouped.get(r.subjectKey) || { key: r.subjectKey, subject: r.subject, count: 0 };
      entry.count += 1;
      grouped.set(r.subjectKey, entry);
    }
    const subjects = [...grouped.values()].sort((a, b) => a.subject.localeCompare(b.subject));

    return res.status(200).json({ subjects, success: true });
  } catch (error) {
    console.error(error);
    return fail(res, 500, "Server error");
  }
};

// How many materials exist per year and branch (for the counts next to the filter buttons).
export const summary = async (req, res) => {
  try {
    const rows = await Material.aggregate([{ $group: { _id: { year: "$year", branch: "$branch" }, count: { $sum: 1 } } }]);
    const counts = rows.map((r) => ({ year: r._id.year, branch: r._id.branch, count: r.count }));
    return res.status(200).json({ counts, success: true });
  } catch (error) {
    console.error(error);
    return fail(res, 500, "Server error");
  }
};

export const myMaterials = async (req, res) => {
  try {
    const docs = await Material.find({ uploadedBy: req.user._id }).sort({ createdAt: -1 }).lean();
    return res.status(200).json({ materials: docs.map((m) => toItem(m, req.user)), success: true });
  } catch (error) {
    console.error(error);
    return fail(res, 500, "Server error");
  }
};

// ---------- one material ----------
export const getMaterial = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return fail(res, 400, "Invalid material id");

    // Count the view first, then load the material (two simple queries work on every MongoDB-compatible server).
    await Material.updateOne({ _id: req.params.id }, { $inc: { views: 1 } });
    const material = await Material.findById(req.params.id)
      .populate({ path: "uploadedBy", select: PUBLIC_USER_FIELDS })
      .lean();
    if (!material) return fail(res, 404, "Material not found");

    const reportedByMe = (material.reports || []).some((r) => String(r.user) === String(req.user._id));
    return res.status(200).json({ material: toItem(material, req.user, { reportedByMe }), success: true });
  } catch (error) {
    console.error(error);
    return fail(res, 500, "Server error");
  }
};

// Streams the PDF (inline for the viewer, or as a download with ?download=1)
export const getMaterialFile = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) return fail(res, 400, "Invalid material id");
    const material = await Material.findById(req.params.id).select("fileKey fileName");
    if (!material) return fail(res, 404, "Material not found");
    return sendDocument(res, material.fileKey, material.fileName, { download: req.query.download === "1" });
  } catch (error) {
    next(error);
  }
};

export const deleteMaterial = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return fail(res, 400, "Invalid material id");
    const material = await Material.findById(req.params.id).select("uploadedBy fileKey");
    if (!material) return fail(res, 404, "Material not found");

    const isOwner = String(material.uploadedBy) === String(req.user._id);
    if (!isOwner && ![ROLES.TEACHER, ROLES.ADMIN].includes(req.user.role)) {
      return fail(res, 403, "Only the uploader, a teacher or an admin can remove this");
    }

    await Material.deleteOne({ _id: material._id });
    await removeDocument(material.fileKey);
    return res.status(200).json({ message: "Material removed", success: true });
  } catch (error) {
    console.error(error);
    return fail(res, 500, "Server error");
  }
};
