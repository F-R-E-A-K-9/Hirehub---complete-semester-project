// All API addresses live here. To point the app at another server, change API_BASE
// (or set VITE_API_URL in a Frontend/.env file).
export const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5011";

export const USER_API_ENDPOINT = `${API_BASE}/api/user`;
export const JOB_API_ENDPOINT = `${API_BASE}/api/job`;
export const APPLICATION_API_ENDPOINT = `${API_BASE}/api/application`;
export const COMPANY_API_ENDPOINT = `${API_BASE}/api/company`;
export const MATERIAL_API_ENDPOINT = `${API_BASE}/api/material`;
export const PLACEMENT_API_ENDPOINT = `${API_BASE}/api/placement`;
export const MENTORSHIP_API_ENDPOINT = `${API_BASE}/api/mentorship`;
export const REPORT_API_ENDPOINT = `${API_BASE}/api/report`;
export const ADMIN_API_ENDPOINT = `${API_BASE}/api/admin`;
