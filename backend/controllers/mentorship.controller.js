import { MentorshipRequest } from "../models/mentorshipRequest.model.js";
import { User } from "../models/user.model.js";
import { notify } from "../utils/mailer.js";
import { clean, escapeRegex, isValidId, PUBLIC_USER_FIELDS, tokenize } from "../utils/helpers.js";
import { BRANCHES, ROLES } from "../utils/constants.js";

const fail = (res, status, message) => res.status(status).json({ message, success: false });
const MAX_PENDING_PER_STUDENT = 5;

// List approved alumni. Each row also says whether the logged-in student already asked this person.
export const listAlumni = async (req, res) => {
  try {
    const filter = { role: ROLES.ALUMNI, isApproved: true, isVerified: true };
    const branch = clean(req.query.branch, 20);
    if (BRANCHES.includes(branch)) filter.branch = branch;

    const terms = tokenize(req.query.q, 4);
    if (terms.length) {
      filter.$and = terms.map((t) => {
        const rx = new RegExp(escapeRegex(t), "i");
        return { $or: [{ fullname: rx }, { currentCompany: rx }, { currentRole: rx }, { "profile.skills": rx }] };
      });
    }

    const alumni = await User.find(filter).select(PUBLIC_USER_FIELDS).sort({ fullname: 1 }).lean();

    const mine = await MentorshipRequest.find({ from: req.user._id, to: { $in: alumni.map((a) => a._id) } })
      .sort({ createdAt: -1 })
      .lean();
    const latest = new Map();
    mine.forEach((r) => {
      if (!latest.has(String(r.to))) latest.set(String(r.to), r.status); // newest first, so first one wins
    });

    return res.status(200).json({
      alumni: alumni.map((a) => ({ ...a, requestStatus: latest.get(String(a._id)) || null })),
      success: true,
    });
  } catch (error) {
    console.error(error);
    return fail(res, 500, "Server error");
  }
};

export const sendRequest = async (req, res) => {
  try {
    const { alumniId } = req.body || {};
    const message = clean(req.body?.message, 1000);

    if (!isValidId(alumniId)) return fail(res, 400, "Please choose an alumnus");
    if (message.length < 10) return fail(res, 400, "Please write a short message (at least 10 characters)");

    const alumnus = await User.findOne({ _id: alumniId, role: ROLES.ALUMNI, isApproved: true, isVerified: true });
    if (!alumnus) return fail(res, 404, "Alumnus not found");

    if (await MentorshipRequest.exists({ from: req.user._id, to: alumnus._id, status: "pending" })) {
      return fail(res, 400, "You already have a pending request to this person");
    }
    const pendingCount = await MentorshipRequest.countDocuments({ from: req.user._id, status: "pending" });
    if (pendingCount >= MAX_PENDING_PER_STUDENT) {
      return fail(res, 400, `You can have at most ${MAX_PENDING_PER_STUDENT} pending requests at a time`);
    }

    const request = await MentorshipRequest.create({ from: req.user._id, to: alumnus._id, message });

    notify(
      alumnus.email,
      "New mentorship request on Job Hunt",
      "You have a new mentorship request",
      `<b>${req.user.fullname}</b> (${req.user.branch || "student"}, year ${req.user.currentYear || "-"}) wrote: "${message}". Log in to accept or decline.`,
    );

    return res.status(201).json({ message: "Request sent", request, success: true });
  } catch (error) {
    console.error(error);
    return fail(res, 500, "Server error");
  }
};

// Student: my sent requests. The alumnus's email is shown only after they accept.
export const myRequests = async (req, res) => {
  try {
    const rows = await MentorshipRequest.find({ from: req.user._id })
      .sort({ createdAt: -1 })
      .populate({ path: "to", select: `${PUBLIC_USER_FIELDS} email` })
      .lean();

    rows.forEach((r) => {
      if (r.status !== "accepted" && r.to) delete r.to.email;
    });
    return res.status(200).json({ requests: rows, success: true });
  } catch (error) {
    console.error(error);
    return fail(res, 500, "Server error");
  }
};

// Alumnus: requests sent to me. The student's email is shown only after I accept.
export const incomingRequests = async (req, res) => {
  try {
    const rows = await MentorshipRequest.find({ to: req.user._id })
      .sort({ createdAt: -1 })
      .populate({ path: "from", select: `${PUBLIC_USER_FIELDS} email` })
      .lean();

    rows.forEach((r) => {
      if (r.status !== "accepted" && r.from) delete r.from.email;
    });
    return res.status(200).json({ requests: rows, success: true });
  } catch (error) {
    console.error(error);
    return fail(res, 500, "Server error");
  }
};

export const respond = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return fail(res, 400, "Invalid request id");
    const status = clean(req.body?.status, 10);
    if (!["accepted", "declined"].includes(status)) return fail(res, 400, "Status must be accepted or declined");

    const request = await MentorshipRequest.findById(req.params.id).populate("from", "fullname email");
    if (!request || String(request.to) !== String(req.user._id)) return fail(res, 404, "Request not found");
    if (request.status !== "pending") return fail(res, 400, "You have already responded to this request");

    request.status = status;
    request.reply = clean(req.body?.reply, 500);
    request.respondedAt = new Date();
    await request.save();

    const contact = status === "accepted" ? ` You can reach them at ${req.user.email}.` : "";
    notify(
      request.from.email,
      `Your mentorship request was ${status}`,
      "Mentorship update",
      `<b>${req.user.fullname}</b> ${status} your request.${request.reply ? ` They said: "${request.reply}".` : ""}${contact}`,
    );

    return res.status(200).json({ message: `Request ${status}`, success: true });
  } catch (error) {
    console.error(error);
    return fail(res, 500, "Server error");
  }
};

// Student cancels a request that has not been answered yet.
export const cancelRequest = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return fail(res, 400, "Invalid request id");
    const request = await MentorshipRequest.findById(req.params.id);
    if (!request || String(request.from) !== String(req.user._id)) return fail(res, 404, "Request not found");
    if (request.status !== "pending") return fail(res, 400, "Only pending requests can be cancelled");

    await MentorshipRequest.deleteOne({ _id: request._id });
    return res.status(200).json({ message: "Request cancelled", success: true });
  } catch (error) {
    console.error(error);
    return fail(res, 500, "Server error");
  }
};
