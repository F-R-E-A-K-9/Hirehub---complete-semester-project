// Fixed lists. Keep these in sync with Backend/utils/constants.js.
export const ROLES = {
  STUDENT: "Student",
  TEACHER: "Teacher",
  ALUMNI: "Alumni",
  ADMIN: "Admin",
  RECRUITER: "Recruiter",
};

export const SIGNUP_ROLES = [
  { value: "Student", label: "Student", hint: "Use your @iiitmanipur.ac.in email." },
  { value: "Teacher", label: "Teacher", hint: "Use your institute email. An admin approves your account." },
  { value: "Alumni", label: "Alumni", hint: "Any email works. An admin approves your account." },
  { value: "Recruiter", label: "Recruiter", hint: "Post jobs and review applicants." },
];

export const BRANCHES = ["CSE", "ECE", "VLSI", "Common"];
export const BRANCH_LABELS = { Common: "Common (all branches)" };
export const YEARS = [1, 2, 3, 4];

export const DIFFICULTIES = ["Easy", "Medium", "Hard"];
export const RESULTS = ["Selected", "Rejected", "Waiting"];
export const OFFER_TYPES = ["Full-time", "Internship"];

export const branchLabel = (b) => BRANCH_LABELS[b] || b;
