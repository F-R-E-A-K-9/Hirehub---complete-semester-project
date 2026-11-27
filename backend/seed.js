/*
 * Demo data for the Job Hunt portal.
 *
 *   npm run seed          creates demo accounts, sample jobs, study notes (real PDFs), placement posts
 *   npm run seed:reset    removes the demo data first and creates it again
 *
 * Every demo account uses the password  Demo@1234
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import mongoose from "mongoose";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import { User } from "./models/user.model.js";
import { Company } from "./models/company.model.js";
import { Job } from "./models/job.model.js";
import { Application } from "./models/application.model.js";
import { Material } from "./models/material.model.js";
import { SelectionPost } from "./models/selectionPost.model.js";
import { Experience } from "./models/experience.model.js";
import { MentorshipRequest } from "./models/mentorshipRequest.model.js";
import { extractPdfText } from "./utils/pdfText.js";
import { saveDocument, removeDocument } from "./utils/storage.js";
import { normalizeCompany } from "./utils/helpers.js";
import { ROLES } from "./utils/constants.js";

dotenv.config();

const ASSETS = path.join(path.dirname(fileURLToPath(import.meta.url)), "seed-assets");
const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const DEMO_PASSWORD = "Demo@1234";

const DEMO_USERS = [
  { key: "admin", fullname: "Admin Demo", email: "admin.demo@iiitmanipur.ac.in", phoneNumber: "9000000001", role: ROLES.ADMIN },
  { key: "teacher", fullname: "Dr. Anita Sharma", email: "teacher.demo@iiitmanipur.ac.in", phoneNumber: "9000000002", role: ROLES.TEACHER, branch: "CSE" },
  { key: "student", fullname: "Rahul Singh", email: "student.demo@iiitmanipur.ac.in", phoneNumber: "9000000003", role: ROLES.STUDENT, branch: "CSE", currentYear: 3 },
  { key: "student2", fullname: "Meera Devi", email: "student2.demo@iiitmanipur.ac.in", phoneNumber: "9000000004", role: ROLES.STUDENT, branch: "ECE", currentYear: 2 },
  { key: "alumni", fullname: "Aarav Kapoor", email: "alumni.demo@example.com", phoneNumber: "9000000005", role: ROLES.ALUMNI, branch: "CSE", batchYear: 2023, currentCompany: "Amazon", currentRole: "SDE II" },
  { key: "alumni2", fullname: "Sneha Roy", email: "alumni2.demo@example.com", phoneNumber: "9000000006", role: ROLES.ALUMNI, branch: "VLSI", batchYear: 2022, currentCompany: "Texas Instruments", currentRole: "Design Engineer" },
  { key: "pending", fullname: "Prof. Pending Approval", email: "pending.teacher.demo@iiitmanipur.ac.in", phoneNumber: "9000000007", role: ROLES.TEACHER, branch: "ECE", isApproved: false },
  { key: "recruiter", fullname: "Recruiter Demo", email: "recruiter.demo@example.com", phoneNumber: "9000000008", role: ROLES.RECRUITER },
];

const NOTES = [
  { by: "teacher", year: 1, branch: "Common", subject: "Engineering Mathematics", title: "Calculus revision: limits, derivatives and integrals", tags: ["calculus", "limits", "integration"],
    description: "One-page-per-topic revision of first year calculus." },
  { by: "student", year: 1, branch: "Common", subject: "Programming in C", title: "Pointers and arrays made simple", tags: ["c", "pointers", "arrays"],
    description: "Notes written after the mid-sem to explain pointers." },
  { by: "teacher", year: 2, branch: "CSE", subject: "Data Structures", title: "Linked lists, stacks and queues", tags: ["linked list", "stack", "queue"],
    description: "Official notes for unit 1 and unit 2." },
  { by: "student", year: 2, branch: "CSE", subject: "Data Structures", title: "Trees and graph traversal cheat sheet", tags: ["tree", "bfs", "dfs", "graph"],
    description: "Quick revision sheet before the end-sem." },
  { by: "teacher", year: 2, branch: "ECE", subject: "Signals and Systems", title: "Fourier series and transform summary", tags: ["fourier", "signals", "transform"],
    description: "Formulas and properties for the Fourier unit." },
  { by: "teacher", year: 3, branch: "CSE", subject: "Database Management Systems", title: "Normalization and transactions", tags: ["dbms", "normalization", "acid", "sql"],
    description: "Normal forms with examples, and ACID properties." },
  { by: "student", year: 3, branch: "CSE", subject: "Operating Systems", title: "Process scheduling and deadlocks", tags: ["os", "scheduling", "deadlock"],
    description: "Scheduling algorithms with worked examples." },
  { by: "student", year: 3, branch: "CSE", subject: "Computer Networks", title: "TCP, UDP and routing basics", tags: ["networks", "tcp", "udp", "routing"],
    description: "Transport layer and routing summary." },
  { by: "teacher", year: 3, branch: "VLSI", subject: "VLSI Design", title: "CMOS inverter and layout rules", tags: ["cmos", "vlsi", "inverter", "layout"],
    description: "Voltage transfer characteristics and basic layout rules." },
  { by: "student", year: 4, branch: "CSE", subject: "Machine Learning", title: "Bias, variance and regularization", tags: ["ml", "bias", "variance", "regularization"],
    description: "Short explainer with intuition and exam questions." },
];

const EXPERIENCES = [
  { by: "alumni", company: "Amazon", role: "SDE Intern", offerType: "Internship", batch: 2023, difficulty: "Medium", result: "Selected",
    rounds: [
      { name: "Online assessment", questions: "Two coding questions (one array problem with two pointers, one graph BFS problem) and a work style questionnaire.", notes: "90 minutes. Both solutions needed to pass all test cases." },
      { name: "Technical interview 1", questions: "Reverse a linked list in groups of k. Then asked for time and space complexity and edge cases for k larger than the list.", notes: "The interviewer cared more about the thought process than a perfect first attempt." },
      { name: "Technical interview 2", questions: "Design a parking lot with classes and discuss which data structure finds the nearest free slot. Two leadership principle questions.", notes: "Prepare stories using the STAR format." },
    ],
    tips: "Practise arrays, strings, trees and graphs. Read the leadership principles and prepare two stories for each. Explain your thinking out loud." },
  { by: "alumni", company: "Microsoft", role: "Software Engineer", offerType: "Full-time", batch: 2023, difficulty: "Hard", result: "Rejected",
    rounds: [
      { name: "Coding round", questions: "Find the longest substring without repeating characters, then optimise to O(n) with a sliding window.", notes: "" },
      { name: "Technical interview", questions: "Implement an LRU cache. Follow up: make it thread safe. Questions on operating systems: difference between process and thread.", notes: "I was slow on the thread safety follow up." },
    ],
    tips: "Revise OS and DBMS basics along with DSA. Practise follow up questions, not just the first solution." },
  { by: "alumni2", company: "Texas Instruments", role: "Design Engineer", offerType: "Full-time", batch: 2022, difficulty: "Medium", result: "Selected",
    rounds: [
      { name: "Aptitude and technical written test", questions: "Digital logic, CMOS basics, op-amp circuits and basic analog questions.", notes: "Negative marking, so do not guess." },
      { name: "Technical interview", questions: "Draw a CMOS NAND gate and explain its layout. Explain the difference between latch and flip flop. Setup and hold time with a timing diagram.", notes: "They asked about my project in detail, so know it well." },
      { name: "HR interview", questions: "Why TI, strengths and weaknesses, willingness to relocate.", notes: "" },
    ],
    tips: "Be very clear on digital design and basic analog. Know every line of your resume and project." },
  { by: "student", company: "Zoho", role: "Software Developer", offerType: "Full-time", batch: 2025, difficulty: "Medium", result: "Waiting",
    rounds: [
      { name: "Round 1: C programming", questions: "Output prediction questions on pointers, then a program to print a pattern and find a pair with a given sum.", notes: "No IDE shortcuts, plain editor." },
      { name: "Round 2: Advanced programming", questions: "Build a small library management system with classes and file handling in 2 hours.", notes: "Clean, working code mattered more than extra features." },
    ],
    tips: "Zoho focuses on logic and clean code without libraries. Practise pattern and string problems in a plain editor." },
];

const JOBS = [
  ["Frontend Developer", "Build responsive UIs using React and Tailwind.", "React,JavaScript,CSS", 8, "Bangalore", "Full-time", 2, 3],
  ["Backend Developer", "Design and maintain REST APIs using Node and Express.", "Node,Express,MongoDB", 10, "Bangalore", "Full-time", 3, 2],
  ["Full Stack Developer", "Work across the stack on a fast-moving product team.", "React,Node,MongoDB", 12, "Remote", "Full-time", 3, 2],
  ["UI/UX Designer", "Design clean, usable interfaces for web and mobile.", "Figma,Prototyping", 7, "Mumbai", "Full-time", 1, 1],
  ["DevOps Engineer", "Manage CI/CD pipelines and cloud infrastructure.", "AWS,Docker,Kubernetes", 14, "Pune", "Full-time", 4, 1],
  ["Data Analyst", "Analyze product data and build dashboards.", "SQL,Python,Excel", 6, "Hyderabad", "Full-time", 1, 2],
  ["Product Manager", "Own the roadmap for a core product area.", "Communication,Strategy", 18, "Bangalore", "Full-time", 5, 1],
  ["QA Engineer", "Write automated tests and ensure release quality.", "Selenium,Cypress", 6, "Chennai", "Full-time", 2, 2],
  ["Android Developer", "Build and maintain our Android app in Kotlin.", "Kotlin,Android SDK", 9, "Delhi", "Full-time", 2, 1],
  ["Marketing Intern", "Support social media and content campaigns.", "Content Writing,SEO", 3, "Remote", "Internship", 0, 3],
  ["Machine Learning Engineer", "Build and deploy ML models for recommendations.", "Python,TensorFlow", 16, "Bangalore", "Full-time", 3, 1],
  ["Technical Writer", "Write clear docs for developers using our API.", "Writing,Markdown", 5, "Remote", "Part-time", 1, 1],
];

async function removeDemoData() {
  const emails = DEMO_USERS.map((u) => u.email);
  const users = await User.find({ email: { $in: emails } }).select("_id profile.resumeKey");
  const ids = users.map((u) => u._id);

  for (const m of await Material.find({ uploadedBy: { $in: ids } }).select("fileKey")) await removeDocument(m.fileKey);
  for (const s of await SelectionPost.find({ postedBy: { $in: ids } }).select("resumeKey")) await removeDocument(s.resumeKey);
  for (const u of users) await removeDocument(u.profile?.resumeKey);

  await Material.deleteMany({ uploadedBy: { $in: ids } });
  await SelectionPost.deleteMany({ postedBy: { $in: ids } });
  await Experience.deleteMany({ postedBy: { $in: ids } });
  await MentorshipRequest.deleteMany({ $or: [{ from: { $in: ids } }, { to: { $in: ids } }] });
  await Application.deleteMany({ applicant: { $in: ids } });
  const jobs = await Job.find({ created_by: { $in: ids } }).select("_id");
  await Application.deleteMany({ job: { $in: jobs.map((j) => j._id) } });
  await Job.deleteMany({ created_by: { $in: ids } });
  await Company.deleteMany({ userId: { $in: ids } });
  await User.deleteMany({ _id: { $in: ids } });
}

async function seed() {
  const reset = process.argv.includes("--reset");
  await mongoose.connect(process.env.MONGO_URI);
  console.log("Connected to MongoDB");

  if (reset) {
    await removeDemoData();
    console.log("Old demo data removed");
  } else if (await User.exists({ email: DEMO_USERS[0].email })) {
    console.log("Demo data already exists. Run  npm run seed:reset  to recreate it.");
    await mongoose.disconnect();
    return;
  }

  // ---- users
  const password = await bcrypt.hash(DEMO_PASSWORD, 10);
  const people = {};
  for (const { key, ...data } of DEMO_USERS) {
    people[key] = await User.create({ isVerified: true, isApproved: true, ...data, password, profile: { bio: "Demo account created by the seed script." } });
  }

  // ---- study material: real PDFs from seed-assets/notes, so inline viewing and search inside PDFs work
  for (const n of NOTES) {
    const originalname = `${slug(n.title)}.pdf`;
    const buffer = fs.readFileSync(path.join(ASSETS, "notes", originalname));
    await Material.create({
      title: n.title,
      description: n.description,
      year: n.year,
      branch: n.branch,
      subject: n.subject,
      subjectKey: n.subject.toLowerCase(),
      tags: n.tags,
      fileKey: await saveDocument({ buffer }, "materials"),
      fileName: originalname,
      fileSize: buffer.length,
      extractedText: await extractPdfText(buffer),
      uploadedBy: people[n.by]._id,
      uploaderRole: people[n.by].role,
      views: Math.floor(Math.random() * 40),
    });
  }

  // ---- placement hub
  const resumeFor = async (originalname) => {
    const buffer = fs.readFileSync(path.join(ASSETS, "resumes", originalname));
    return { resumeKey: await saveDocument({ buffer }, "resumes"), resumeName: originalname, consent: true };
  };

  await SelectionPost.create({
    company: "Amazon", companyKey: normalizeCompany("Amazon"), role: "SDE Intern", offerType: "Internship", package: 12, batch: 2023,
    note: "Applied through the campus drive. Focus on DSA and two good projects.", postedBy: people.alumni._id,
    ...(await resumeFor("aarav-kapoor-resume.pdf")),
  });
  await SelectionPost.create({
    company: "Texas Instruments", companyKey: normalizeCompany("Texas Instruments"), role: "Design Engineer", offerType: "Full-time", package: 14, batch: 2022,
    note: "VLSI branch. Digital design and a good project on a RISC-V core helped.", postedBy: people.alumni2._id,
    ...(await resumeFor("sneha-roy-resume.pdf")),
  });
  await SelectionPost.create({
    company: "Zoho", companyKey: normalizeCompany("Zoho"), role: "Software Developer", offerType: "Full-time", package: 7.5, batch: 2025,
    note: "Three programming rounds. No resume shared.", postedBy: people.student._id,
  });

  for (const e of EXPERIENCES) {
    const { by, ...data } = e;
    await Experience.create({ ...data, companyKey: normalizeCompany(e.company), postedBy: people[by]._id });
  }

  await MentorshipRequest.create({ from: people.student._id, to: people.alumni._id, status: "accepted", respondedAt: new Date(),
    message: "Hello! I am in third year CSE and preparing for SDE roles. Could you guide me on how to plan the next six months?",
    reply: "Happy to help. Send me your current plan and we can set up a call." });
  await MentorshipRequest.create({ from: people.student2._id, to: people.alumni2._id,
    message: "Hi, I am in second year ECE and interested in VLSI. How should I choose projects and electives?" });

  // ---- job portal data
  const company = await Company.create({ name: "Acme Corp", description: "A sample company used for the demo jobs.", location: "Bangalore", userId: people.recruiter._id });
  const jobs = [];
  for (const [title, description, requirements, salary, location, jobType, experienceLevel, position] of JOBS) {
    jobs.push(await Job.create({ title, description, requirements: requirements.split(","), salary, location, jobType, experienceLevel, position, company: company._id, created_by: people.recruiter._id }));
  }
  for (const [i, status] of [[0, "accepted"], [1, "pending"]]) {
    const application = await Application.create({ job: jobs[i]._id, applicant: people.student._id, status });
    jobs[i].applications.push(application._id);
    await jobs[i].save();
  }

  console.log(`\nDone: ${DEMO_USERS.length} users, ${NOTES.length} study materials, 3 selections, ${EXPERIENCES.length} experiences, ${JOBS.length} jobs.\n`);
  console.log("Demo logins (password for all: " + DEMO_PASSWORD + ")");
  for (const u of DEMO_USERS) console.log(`  ${u.role.padEnd(10)} ${u.email}${u.isApproved === false ? "   (waiting for admin approval)" : ""}`);

  await mongoose.disconnect();
}

seed().catch(async (error) => {
  console.error("Seed failed:", error);
  await mongoose.disconnect();
  process.exit(1);
});
