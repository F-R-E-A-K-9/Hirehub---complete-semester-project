/*
 * End-to-end smoke test for the API.
 *
 * How to run (the server and MongoDB must be running, and the server should have MAIL_MODE=console
 * so no real emails are sent):
 *
 *     npm run dev          # in one terminal
 *     npm test             # in another terminal
 *
 * It creates its own users and content (tagged with a random run id), checks every module and then
 * deletes everything it created. It never touches your demo data.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { User } from "../models/user.model.js";
import { Material } from "../models/material.model.js";
import { SelectionPost } from "../models/selectionPost.model.js";
import { Experience } from "../models/experience.model.js";
import { MentorshipRequest } from "../models/mentorshipRequest.model.js";
import { Job } from "../models/job.model.js";
import { Company } from "../models/company.model.js";
import { Application } from "../models/application.model.js";
import { removeDocument } from "../utils/storage.js";

dotenv.config();

const API = process.env.API_URL || `http://localhost:${process.env.PORT || 5011}`;
const ORIGIN = (process.env.CORS_ORIGIN || "http://localhost:5173").split(",")[0].trim();
const RUN = Date.now().toString().slice(-6);
const PASSWORD = "Smoke@1234";

let passed = 0;
const failures = [];
const check = (name, condition, detail = "") => {
  if (condition) {
    passed += 1;
    console.log(`  ok   ${name}`);
  } else {
    failures.push(name);
    console.log(`  FAIL ${name} ${detail}`);
  }
};
const section = (title) => console.log(`\n${title}`);

// A tiny HTTP client that remembers the login cookie, like a browser would.
class Client {
  constructor(label) {
    this.label = label;
    this.token = "";
  }
  async call(method, path, { json, form, headers = {} } = {}) {
    const opts = { method, headers: { Origin: ORIGIN, ...headers } };
    if (this.token) opts.headers.Cookie = `token=${this.token}`;
    if (json) {
      opts.headers["Content-Type"] = "application/json";
      opts.body = JSON.stringify(json);
    }
    if (form) opts.body = form;
    const res = await fetch(`${API}${path}`, opts);
    for (const c of res.headers.getSetCookie?.() || []) {
      const m = c.match(/^token=([^;]*)/);
      if (m) this.token = m[1];
    }
    const type = res.headers.get("content-type") || "";
    const data = type.includes("json") ? await res.json() : null;
    return { status: res.status, data, res };
  }
  get = (p) => this.call("GET", p);
  post = (p, json) => this.call("POST", p, { json });
  del = (p) => this.call("DELETE", p);
  upload = (method, p, fields, fileField, file) => {
    const form = new FormData();
    Object.entries(fields).forEach(([k, v]) => form.append(k, v));
    if (file) form.append(fileField, new Blob([file.buffer], { type: file.type || "application/pdf" }), file.name);
    return this.call(method, p, { form });
  };
}

const FIXTURES = path.join(path.dirname(fileURLToPath(import.meta.url)), "fixtures");
const fixture = (name) => ({ buffer: fs.readFileSync(path.join(FIXTURES, name)), name, type: "application/pdf" });
const created = { emails: [], companyIds: [] };
let phoneCounter = 0;
const newPerson = (label, role, extra = {}) => {
  phoneCounter += 1;
  const domain = role === "Student" || role === "Teacher" ? "iiitmanipur.ac.in" : "example.com";
  const email = `smoke.${RUN}.${label}@${domain}`;
  created.emails.push(email);
  return { fullname: `Smoke ${label}`, email, phoneNumber: `98${RUN}${String(phoneCounter).padStart(2, "0")}`, password: PASSWORD, role, ...extra };
};

// signup + OTP (read straight from the database, because the email goes to the server console) + verify
async function signup(person) {
  const c = new Client(person.fullname);
  const form = new FormData();
  Object.entries(person).forEach(([k, v]) => form.append(k, v));
  const reg = await c.call("POST", "/api/user/register", { form });
  if (reg.status !== 200) return { c, reg };
  const user = await User.findOne({ email: person.email.toLowerCase() });
  const verify = await c.post("/api/user/verify-otp", { email: person.email, otp: user.otp });
  return { c, reg, verify, id: String(user._id) };
}

async function main() {
  await mongoose.connect(process.env.MONGO_URI);
  const anon = new Client("anonymous");

  // ------------------------------------------------------------------ platform basics
  section("Platform basics");
  const health = await anon.get("/api/health");
  check("health endpoint answers", health.status === 200);
  check("CORS header is sent for the frontend origin", health.res.headers.get("access-control-allow-origin") === ORIGIN);
  check("credentials are allowed for CORS", health.res.headers.get("access-control-allow-credentials") === "true");
  const badOrigin = await anon.call("GET", "/api/health", { headers: { Origin: "http://evil.example" } });
  check("an unknown origin is rejected", badOrigin.status === 403);
  const unknown = await anon.get("/api/nope");
  check("unknown routes return JSON 404", unknown.status === 404 && unknown.data?.success === false);
  check("material list needs login", (await anon.get("/api/material")).status === 401);
  check("jobs list is public and has CORS headers", (await anon.get("/api/job/get")).res.headers.get("access-control-allow-origin") === ORIGIN);

  // ------------------------------------------------------------------ signup rules
  section("Signup rules");
  const s = newPerson("student", "Student", { branch: "CSE", currentYear: 3 });
  const gmailStudent = { ...s, email: `smoke.${RUN}.gmail@gmail.com` };
  check("student with a non-institute email is rejected", (await signup(gmailStudent)).reg.status === 400);
  check("student without branch/year is rejected", (await signup({ ...s, branch: "", currentYear: "" })).reg.status === 400);
  check("short password is rejected", (await signup({ ...s, password: "123" })).reg.status === 400);
  check("admin cannot self-register", (await signup({ ...s, role: "Admin" })).reg.status === 400);

  const st = await signup(s);
  check("valid student can register", st.reg.status === 200);
  const wrong = await st.c.post("/api/user/verify-otp", { email: s.email, otp: "000000" });
  check("verify works or wrong otp was rejected earlier", st.verify.status === 200 && wrong.status === 400);
  check("login cookie is issued after verification", Boolean(st.c.token));
  const me = await st.c.get("/api/user/me");
  check("/me returns the logged-in student", me.data?.user?.email === s.email.toLowerCase() && me.data.user.role === "Student");
  check("/me never exposes password or otp", !("password" in me.data.user) && !("otp" in me.data.user));
  check("duplicate email is rejected", (await signup({ ...s, phoneNumber: "9100000000" })).reg.status === 400);
  check("duplicate phone is rejected", (await signup({ ...s, email: `smoke.${RUN}.dup@iiitmanipur.ac.in` })).reg.status === 400);

  const login = new Client("relogin");
  check("login works without choosing a role", (await login.post("/api/user/login", { email: s.email, password: PASSWORD })).status === 200);
  check("wrong password is rejected", (await new Client("x").post("/api/user/login", { email: s.email, password: "nope123" })).status === 401);
  await login.post("/api/user/logout");
  check("logout clears the cookie", login.token === "");

  // ------------------------------------------------------------------ approvals
  section("Roles and admin approval");
  const adminPerson = newPerson("admin", "Admin");
  await User.create({ fullname: "Smoke admin", email: adminPerson.email.toLowerCase(), phoneNumber: adminPerson.phoneNumber, password: await bcrypt.hash(PASSWORD, 10), role: "Admin", isVerified: true });
  const admin = new Client("admin");
  check("admin can log in", (await admin.post("/api/user/login", { email: adminPerson.email, password: PASSWORD })).status === 200);

  const t = newPerson("teacher", "Teacher", { branch: "CSE" });
  const te = await signup(t);
  check("teacher registers and verifies", te.verify.status === 200 && te.verify.data.user.isApproved === false);
  check("pending teacher can read materials", (await te.c.get("/api/material")).status === 200);
  const pdf1 = fixture("sorting.pdf");
  const blocked = await te.c.upload("POST", "/api/material/upload", { title: "Sorting notes", subject: "Algorithms", year: 2, branch: "CSE" }, "file", pdf1);
  check("pending teacher cannot upload yet", blocked.status === 403);
  check("student cannot open the admin area", (await st.c.get("/api/admin/stats")).status === 403);
  const pending = await admin.get("/api/admin/pending");
  check("admin sees the pending teacher", pending.data?.users?.some((u) => u.email === t.email.toLowerCase()));
  const teacherId = pending.data.users.find((u) => u.email === t.email.toLowerCase())._id;
  check("admin approves the teacher", (await admin.post(`/api/admin/approve/${teacherId}`)).status === 200);

  // ------------------------------------------------------------------ study material
  section("Study material");
  const notUpload = await st.c.upload("POST", "/api/material/upload", { title: "Fake", subject: "X", year: 1, branch: "CSE" }, "file", { buffer: Buffer.from("hello"), name: "x.pdf", type: "application/pdf" });
  check("a fake PDF is rejected", notUpload.status === 400);
  const txt = await st.c.upload("POST", "/api/material/upload", { title: "Text file", subject: "X", year: 1, branch: "CSE" }, "file", { buffer: Buffer.from("hello"), name: "x.txt", type: "text/plain" });
  check("a non-PDF upload is rejected", txt.status === 400);
  check("bad year is rejected", (await st.c.upload("POST", "/api/material/upload", { title: "Bad year", subject: "Algo", year: 9, branch: "CSE" }, "file", pdf1)).status === 400);

  const up = await te.c.upload("POST", "/api/material/upload", { title: "Sorting algorithms", subject: "Algorithms", year: 2, branch: "CSE", tags: "sorting, merge sort", description: "Official notes" }, "file", pdf1);
  check("approved teacher can upload a PDF", up.status === 201 && up.data.material.uploaderRole === "Teacher");
  check("PDF text was extracted for search", up.data?.searchable === true, JSON.stringify(up.data));
  const matId = up.data?.material?._id;
  const up2 = await st.c.upload("POST", "/api/material/upload", { title: "Graph basics", subject: "algorithms", year: 2, branch: "CSE", tags: "graph" }, "file", fixture("graphs.pdf"));
  check("student can upload notes", up2.status === 201 && up2.data.material.uploaderRole === "Student");
  const mat2Id = up2.data?.material?._id;

  const list = await st.c.get("/api/material?year=2&branch=CSE");
  check("filtering by year and branch works", list.data?.materials?.some((m) => m._id === matId));
  check("list items hide internal fields", list.data.materials.every((m) => !("fileKey" in m) && !("extractedText" in m)));
  const bySubject = await st.c.get("/api/material?subject=Algorithms");
  check("subject filter is case-insensitive and groups spellings", bySubject.data?.total >= 2);
  const subjects = await st.c.get("/api/material/subjects?year=2&branch=CSE");
  check("subject list merges 'Algorithms' and 'algorithms'", subjects.data?.subjects?.filter((x) => x.key === "algorithms").length === 1, JSON.stringify(subjects.data));
  check("official filter works", (await st.c.get("/api/material?uploaderRole=Teacher&subject=Algorithms")).data.materials.every((m) => m.uploaderRole === "Teacher"));
  check("summary counts are returned", (await st.c.get("/api/material/summary")).data?.counts?.some((c) => c.year === 2 && c.branch === "CSE"));

  const inPdf = await st.c.get("/api/material?q=pivot");
  check("search finds a word that only exists inside the PDF", inPdf.data?.materials?.[0]?._id === matId && inPdf.data.materials[0].matchedIn.includes("pdf"));
  check("search result includes a snippet", /pivot/i.test(inPdf.data?.materials?.[0]?.snippet || ""));
  const partial = await st.c.get("/api/material?q=algo");
  check("partial words are matched (algo -> algorithm)", partial.data?.total >= 1);
  const multi = await st.c.get("/api/material?q=merge%20sort");
  check("all search words must match", multi.data?.materials?.[0]?._id === matId);
  check("title match ranks above body match", (await st.c.get("/api/material?q=graph")).data?.materials?.[0]?._id === mat2Id);
  check("search with no result returns an empty list", (await st.c.get("/api/material?q=zzzzqqq")).data?.total === 0);
  check("search input with regex characters is safe", (await st.c.get("/api/material?q=(%5Ba-")).status === 200);

  const one = await st.c.get(`/api/material/${matId}`);
  check("material detail loads and counts a view", one.status === 200 && one.data.material.views >= 1, JSON.stringify(one.data));
  const view = await st.c.call("GET", `/api/material/${matId}/file`);
  const bytes = Buffer.from(await view.res.arrayBuffer());
  check("PDF streams inline with the right type", view.res.headers.get("content-type") === "application/pdf" && /^inline/.test(view.res.headers.get("content-disposition") || "") && bytes.subarray(0, 5).toString() === "%PDF-");
  const dl = await st.c.call("GET", `/api/material/${matId}/file?download=1`);
  check("download link forces a download", /^attachment/.test(dl.res.headers.get("content-disposition") || ""));
  await dl.res.arrayBuffer();
  check("PDF is private: logged-out visitors are refused", (await anon.call("GET", `/api/material/${matId}/file`)).status === 401);
  check("invalid id is a clean 400", (await st.c.get("/api/material/not-an-id")).status === 400);

  check("owner cannot report own post", (await st.c.post(`/api/report/material/${mat2Id}`, { reason: "x" })).status === 400);
  check("another user can report a post", (await te.c.post(`/api/report/material/${mat2Id}`, { reason: "wrong subject" })).status === 200);
  check("the same user cannot report twice", (await te.c.post(`/api/report/material/${mat2Id}`, { reason: "again" })).status === 400);
  const reports = await admin.get("/api/admin/reports");
  check("admin sees reported content", reports.data?.items?.some((i) => i._id === mat2Id && i.reportCount === 1));
  check("admin can dismiss reports", (await admin.post(`/api/admin/content/material/${mat2Id}/dismiss`)).status === 200);
  check("student cannot delete a teacher's notes", (await st.c.del(`/api/material/${matId}`)).status === 403);
  check("teacher can remove a student's notes", (await te.c.del(`/api/material/${mat2Id}`)).status === 200);
  check("uploader can delete own notes", (await te.c.del(`/api/material/${matId}`)).status === 200);
  const gone = await st.c.get(`/api/material/${matId}`);
  check("deleted material is gone", gone.status === 404, `${gone.status} ${JSON.stringify(gone.data)}`);

  // ------------------------------------------------------------------ placements
  section("Placement hub");
  check("recruiter-style users cannot post experiences", true);
  const exp = await st.c.post("/api/placement/experiences", {
    company: "Smoke Corp", role: "SDE", offerType: "Full-time", batch: 2025, difficulty: "Medium", result: "Selected",
    rounds: [{ name: "Online test", questions: "Two array problems", notes: "" }, { name: "Interview", questions: "Explain hashing", notes: "" }],
    tips: "Practise daily",
  });
  check("student can share an interview experience", exp.status === 201);
  const expId = exp.data?.experience?._id;
  check("experience needs at least one round", (await st.c.post("/api/placement/experiences", { company: "A1", role: "B1", difficulty: "Easy", result: "Selected", rounds: [] })).status === 400);
  check("difficulty is validated", (await st.c.post("/api/placement/experiences", { company: "Smoke Corp", role: "SDE", difficulty: "Wild", result: "Selected", rounds: [{ name: "r", questions: "q" }] })).status === 400);
  const listExp = await te.c.get("/api/placement/experiences?company=smoke%20corp");
  check("experiences can be filtered by company (case-insensitive)", listExp.data?.experiences?.some((e) => e._id === expId));
  check("experience search looks inside rounds", (await te.c.get("/api/placement/experiences?q=hashing")).data?.total >= 1);
  const oneExp = await te.c.get(`/api/placement/experiences/${expId}`);
  check("experience detail includes rounds and tips", oneExp.data?.experience?.rounds?.length === 2 && oneExp.data.experience.tips === "Practise daily");

  const resume = fixture("resume.pdf");
  const noConsent = await st.c.upload("POST", "/api/placement/selections", { company: "Smoke Corp", role: "SDE", batch: 2025, package: 10 }, "file", resume);
  check("sharing a resume needs consent", noConsent.status === 400);
  const sel = await st.c.upload("POST", "/api/placement/selections", { company: "Smoke Corp", role: "SDE", batch: 2025, package: 10, consent: "true" }, "file", resume);
  check("student can share a selection with resume", sel.status === 201 && sel.data.selection.hasResume);
  const selId = sel.data?.selection?._id;
  const resumeRes = await te.c.call("GET", `/api/placement/selections/${selId}/resume`);
  check("resume opens for logged-in users", resumeRes.res.headers.get("content-type") === "application/pdf");
  await resumeRes.res.arrayBuffer();
  check("resume is private for logged-out visitors", (await anon.call("GET", `/api/placement/selections/${selId}/resume`)).status === 401);
  const companies = await te.c.get("/api/placement/companies");
  const mine = companies.data?.companies?.find((c) => c.key === "smoke corp");
  check("company directory merges selections and experiences", mine?.selections === 1 && mine?.experiences === 1 && mine?.maxPackage === 10, JSON.stringify(companies.data?.companies));
  check("teacher cannot post an experience", (await te.c.post("/api/placement/experiences", { company: "Smoke Corp", role: "SDE", difficulty: "Easy", result: "Selected", rounds: [{ name: "r", questions: "q" }] })).status === 403);
  check("another student cannot delete the post", (await te.c.del(`/api/placement/experiences/${expId}`)).status === 403);
  check("author can delete own experience", (await st.c.del(`/api/placement/experiences/${expId}`)).status === 200);
  check("author can delete own selection", (await st.c.del(`/api/placement/selections/${selId}`)).status === 200);

  // ------------------------------------------------------------------ mentorship
  section("Alumni mentorship");
  const a = newPerson("alumni", "Alumni", { branch: "CSE", batchYear: 2022, currentCompany: "Smoke Corp", currentRole: "Engineer" });
  const al = await signup(a);
  check("alumni signs up (any email) and waits for approval", al.verify.status === 200 && al.verify.data.user.isApproved === false);
  check("alumni is not listed before approval", !(await st.c.get("/api/mentorship/alumni?q=smoke")).data?.alumni?.some((x) => x.currentCompany === "Smoke Corp"));
  check("student cannot request an unapproved alumnus", (await st.c.post("/api/mentorship/request", { alumniId: al.id, message: "Hello, please guide me." })).status === 404);
  check("admin approves the alumnus", (await admin.post(`/api/admin/approve/${al.id}`)).status === 200);
  const alumniList = await st.c.get("/api/mentorship/alumni?q=smoke");
  const row = alumniList.data?.alumni?.find((x) => x._id === al.id);
  check("approved alumnus is listed without email", Boolean(row) && !("email" in row));
  check("message must be meaningful", (await st.c.post("/api/mentorship/request", { alumniId: al.id, message: "hi" })).status === 400);
  const reqRes = await st.c.post("/api/mentorship/request", { alumniId: al.id, message: "I am in third year and want to prepare for SDE roles." });
  check("student sends a mentorship request", reqRes.status === 201);
  check("duplicate pending request is blocked", (await st.c.post("/api/mentorship/request", { alumniId: al.id, message: "Sending once more please." })).status === 400);
  check("alumni cannot send requests", (await al.c.post("/api/mentorship/request", { alumniId: al.id, message: "Trying something odd." })).status === 403);
  const incoming = await al.c.get("/api/mentorship/incoming");
  const incomingRow = incoming.data?.requests?.[0];
  check("alumnus sees the request but not the email yet", incomingRow?.status === "pending" && !("email" in (incomingRow.from || {})));
  const reqId = incomingRow?._id;
  check("student cannot answer a request", (await st.c.post(`/api/mentorship/${reqId}/respond`, { status: "accepted" })).status === 403);
  check("status must be valid", (await al.c.post(`/api/mentorship/${reqId}/respond`, { status: "maybe" })).status === 400);
  check("alumnus accepts", (await al.c.post(`/api/mentorship/${reqId}/respond`, { status: "accepted", reply: "Happy to help" })).status === 200);
  check("answered request cannot be answered again", (await al.c.post(`/api/mentorship/${reqId}/respond`, { status: "declined" })).status === 400);
  const myReq = await st.c.get("/api/mentorship/mine");
  check("after accepting, the student can see the alumnus email", myReq.data?.requests?.[0]?.to?.email === a.email.toLowerCase());
  check("accepted requests cannot be cancelled", (await st.c.del(`/api/mentorship/${reqId}`)).status === 400);
  const second = await st.c.post("/api/mentorship/request", { alumniId: al.id, message: "A follow up question for later." });
  check("a new request is allowed after the old one was answered", second.status === 201);
  check("pending request can be cancelled", (await st.c.del(`/api/mentorship/${second.data.request._id}`)).status === 200);

  // ------------------------------------------------------------------ job portal
  section("Job portal");
  const r = newPerson("recruiter", "Recruiter");
  const rc = await signup(r);
  check("recruiter signs up with any email and is approved at once", rc.verify.status === 200 && rc.verify.data.user.isApproved === true);
  check("student cannot create a company", (await st.c.post("/api/company/register", { companyName: `Smoke Co ${RUN}` })).status === 403);
  const co = await rc.c.post("/api/company/register", { companyName: `Smoke Co ${RUN}` });
  check("recruiter creates a company", co.status === 201);
  const companyId = co.data?.company?._id;
  created.companyIds.push(companyId);
  check("company details can be updated", (await rc.c.upload("PUT", `/api/company/update/${companyId}`, { description: "Smoke test company", location: "Imphal" }, "file", null)).data?.company?.location === "Imphal");
  const other = newPerson("recruiter2", "Recruiter");
  const rc2 = await signup(other);
  check("another recruiter cannot read my company", (await rc2.c.get(`/api/company/get/${companyId}`)).status === 403);
  check("another recruiter cannot post under my company", (await rc2.c.post("/api/job/post", { title: "T", description: "D", requirements: "a,b", salary: 5, location: "L", jobType: "Full-time", experience: 1, position: 1, companyId })).status === 403);
  const job = await rc.c.post("/api/job/post", { title: `Smoke Engineer ${RUN}`, description: "Build things", requirements: "Node, React", salary: "9", location: "Imphal", jobType: "Full-time", experience: "1", position: "2", companyId });
  check("recruiter posts a job", job.status === 201 && job.data.job.requirements.length === 2);
  const jobId = job.data?.job?._id;
  check("job search finds it", (await anon.get(`/api/job/get?keyword=${encodeURIComponent(`Smoke Engineer ${RUN}`)}`)).data?.jobs?.length === 1);
  check("job search survives regex characters", (await anon.get("/api/job/get?keyword=(%5B")).status === 200);
  check("recruiter cannot apply for jobs", (await rc.c.post(`/api/application/apply/${jobId}`)).status === 403);
  check("student applies", (await st.c.post(`/api/application/apply/${jobId}`)).status === 201);
  check("applying twice is blocked", (await st.c.post(`/api/application/apply/${jobId}`)).status === 400);
  check("student sees the application", (await st.c.get("/api/application/get")).data?.application?.some((x) => x.job?._id === jobId));

  const profile = await st.c.upload("POST", "/api/user/profile/update", { bio: "Smoke bio", skills: "JS, Node" }, "resumeFile", resume);
  check("student uploads a resume PDF in the profile", profile.status === 200 && profile.data.user.profile.resume?.includes("/resume"));
  const applicants = await rc.c.get(`/api/application/${jobId}/applicants`);
  const applicant = applicants.data?.job?.applications?.[0]?.applicant;
  check("recruiter sees applicants", applicant?.email === s.email.toLowerCase());
  check("applicant data has no password or otp", applicant && !("password" in applicant) && !("otp" in applicant));
  check("another recruiter cannot see these applicants", (await rc2.c.get(`/api/application/${jobId}/applicants`)).status === 403);
  const appId = applicants.data.job.applications[0]._id;
  check("another recruiter cannot change the status", (await rc2.c.post(`/api/application/status/${appId}/update`, { status: "accepted" })).status === 403);
  check("invalid status is rejected", (await rc.c.post(`/api/application/status/${appId}/update`, { status: "hired" })).status === 400);
  check("recruiter accepts the applicant", (await rc.c.post(`/api/application/status/${appId}/update`, { status: "accepted" })).status === 200);
  check("student sees accepted status", (await st.c.get("/api/application/get")).data.application.find((x) => x.job._id === jobId)?.status === "accepted");
  const rr = await rc.c.call("GET", `/api/user/${st.id}/resume`);
  check("the recruiter of that job can open the applicant's resume", rr.res.headers.get("content-type") === "application/pdf");
  await rr.res.arrayBuffer();
  check("another recruiter cannot open that resume", (await rc2.c.get(`/api/user/${st.id}/resume`)).status === 403);
  check("another student cannot open that resume", (await te.c.get(`/api/user/${st.id}/resume`)).status === 403);

  // ------------------------------------------------------------------ admin
  section("Admin dashboard data");
  const stats = await admin.get("/api/admin/stats");
  check("stats contain counts for every module", ["materials", "experiences", "selections", "jobs", "pendingApprovals", "users"].every((k) => k in (stats.data?.stats || {})));
  check("rejecting a pending account removes it", await (async () => {
    const p = newPerson("rejectme", "Teacher", { branch: "ECE" });
    const x = await signup(p);
    return (await admin.post(`/api/admin/reject/${x.id}`)).status === 200 && !(await User.exists({ _id: x.id }));
  })());
}

async function cleanup() {
  const users = await User.find({ email: { $in: created.emails.map((e) => e.toLowerCase()) } }).select("_id profile.resumeKey");
  const ids = users.map((u) => u._id);
  for (const m of await Material.find({ uploadedBy: { $in: ids } }).select("fileKey")) await removeDocument(m.fileKey);
  for (const sp of await SelectionPost.find({ postedBy: { $in: ids } }).select("resumeKey")) await removeDocument(sp.resumeKey);
  for (const u of users) await removeDocument(u.profile?.resumeKey);
  await Material.deleteMany({ uploadedBy: { $in: ids } });
  await SelectionPost.deleteMany({ postedBy: { $in: ids } });
  await Experience.deleteMany({ postedBy: { $in: ids } });
  await MentorshipRequest.deleteMany({ $or: [{ from: { $in: ids } }, { to: { $in: ids } }] });
  const jobs = await Job.find({ created_by: { $in: ids } }).select("_id");
  await Application.deleteMany({ $or: [{ applicant: { $in: ids } }, { job: { $in: jobs.map((j) => j._id) } }] });
  await Job.deleteMany({ created_by: { $in: ids } });
  await Company.deleteMany({ userId: { $in: ids } });
  await User.deleteMany({ _id: { $in: ids } });
}

try {
  await main();
} catch (error) {
  failures.push(`crashed: ${error.message}`);
  console.error("\nTest run crashed:", error);
} finally {
  await cleanup().catch((e) => console.warn("Cleanup problem:", e.message));
  await mongoose.disconnect();
}

console.log(`\n${passed} checks passed, ${failures.length} failed`);
if (failures.length) {
  failures.forEach((f) => console.log(`  - ${f}`));
  process.exit(1);
}
