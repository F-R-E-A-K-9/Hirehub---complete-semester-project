// Single source of truth for fixed lists used across the backend.
// (The frontend keeps a matching copy in Frontend/src/utils/constants.js)

export const ROLES = {
  STUDENT: "Student",
  TEACHER: "Teacher",
  ALUMNI: "Alumni",
  ADMIN: "Admin",
  RECRUITER: "Recruiter",
};

export const ROLE_LIST = Object.values(ROLES);

// Roles a person may pick while signing up. Admin accounts are created manually (see seed.js).
export const SIGNUP_ROLES = [ROLES.STUDENT, ROLES.TEACHER, ROLES.ALUMNI, ROLES.RECRUITER];

// These roles can log in right away but cannot contribute until an admin approves them.
export const APPROVAL_ROLES = [ROLES.TEACHER, ROLES.ALUMNI];

// These roles must sign up with an institute email address.
export const INSTITUTE_EMAIL_ROLES = [ROLES.STUDENT, ROLES.TEACHER];
export const INSTITUTE_DOMAIN = "iiitmanipur.ac.in";

export const BRANCHES = ["CSE", "ECE", "VLSI", "Common"];
export const YEARS = [1, 2, 3, 4];

export const UPLOADER_ROLES = [ROLES.STUDENT, ROLES.TEACHER, ROLES.ADMIN];

export const DIFFICULTIES = ["Easy", "Medium", "Hard"];
export const RESULTS = ["Selected", "Rejected", "Waiting"];
export const OFFER_TYPES = ["Full-time", "Internship"];

export const MAX_PDF_BYTES = 15 * 1024 * 1024;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
