# Job Hunt: IIIT Manipur Student Portal

A full-stack MERN web application for the students of IIIT Manipur. It started as a job board and now also gives students:

- **Study material by year.** Notes organised by year, branch and subject, uploaded by students and teachers, with search that looks inside the PDFs and a viewer that opens the PDF in the page.
- **A placement hub.** Interview experiences (what each round asked), selections with optional resumes, grouped by company.
- **Alumni mentorship.** Students send a request, alumni accept or decline, and both get an email.
- **The original job portal.** Recruiters post jobs, students apply, recruiters accept or reject.

Full documentation (architecture, data models, API, tests, problems fixed) is in `docs/JobHunt_IIITM_Portal_Documentation.pdf`.

## Roles

| Role | What they can do | How they join |
|---|---|---|
| Student | Upload and read notes, share experiences and resumes, request mentorship, apply to jobs | `@iiitmanipur.ac.in` email, OTP |
| Teacher | Upload notes marked **Official**, remove any notes | Institute email, OTP, then **admin approval** |
| Alumni | Share experiences, accept or decline mentorship requests | Any email, OTP, then **admin approval** |
| Admin | Approve accounts, handle reported content, see statistics | Created by `npm run seed` |
| Recruiter | Companies, jobs and applicants (job portal only) | Any email, OTP |

## Quick start

You need Node.js 20 or newer and a MongoDB database (MongoDB Atlas or a local MongoDB).

```bash
# 1. backend
cd backend
npm install
# put your values in backend/.env (see .env.example for every setting)
npm run seed        # demo accounts, notes, placement posts, jobs
npm run dev         # http://localhost:5011

# 2. frontend (second terminal)
cd Frontend
npm install
npm run dev         # http://localhost:5173
```

Tips:

- **No Gmail set up?** Add `MAIL_MODE=console` to `backend/.env`. Emails (including OTP codes) are then printed in the backend terminal instead of being sent.
- **Testing with a non-institute email?** Set `ENFORCE_INSTITUTE_EMAIL=false`.
- Put a database name at the end of `MONGO_URI` (for example `.../jobhunt`), otherwise MongoDB uses the shared default database `test`.

## Demo accounts

Created by `npm run seed`. The password for all of them is `Demo@1234`.

| Role | Email |
|---|---|
| Admin | admin.demo@iiitmanipur.ac.in |
| Teacher | teacher.demo@iiitmanipur.ac.in |
| Teacher (waiting for approval) | pending.teacher.demo@iiitmanipur.ac.in |
| Student (CSE, year 3) | student.demo@iiitmanipur.ac.in |
| Student (ECE, year 2) | student2.demo@iiitmanipur.ac.in |
| Alumni (Amazon) | alumni.demo@example.com |
| Alumni (Texas Instruments) | alumni2.demo@example.com |
| Recruiter | recruiter.demo@example.com |

`npm run seed:reset` removes the demo data and creates it again.

## Suggested demo order

1. **Visitor.** Home page, then try `/materials`: you are sent to login.
2. **Sign up** a new student with an `@iiitmanipur.ac.in` email, enter the OTP, and land logged in.
3. **Materials.** Your year and branch are pre-selected. Search `deadlock`: the result shows a snippet from *inside* the PDF. Open it: the PDF reads in the page.
4. **Upload** a PDF, then search for a word that exists only inside it.
5. **Placements.** Open Amazon: experiences round by round, a selection with a resume. Share your own experience.
6. **Mentors.** Request mentorship from an alumnus. Log in as the alumnus and accept. The student can now see the email.
7. **Admin.** Approve the waiting teacher, check the statistics, remove a reported note.
8. **Recruiter.** Dashboard, applicants, accept or reject. The student sees the status.

## Project layout

```
backend/
  index.js            server: middleware first, then routes, then error handler
  controllers/        user, job, company, application, material, placement, mentorship, report, admin
  models/             User, Company, Job, Application, Material, SelectionPost, Experience, MentorshipRequest
  routes/             one router per resource
  middleware/         isAuthenticated (JWT), roles (role and approval checks), multer (uploads)
  utils/              constants, helpers, storage (files), pdfText (PDF search text), mailer, db
  seed.js             demo data   |   seed-assets/  sample PDFs   |   tests/  smoke test
  uploads/            public images and private PDFs (not committed)
Frontend/src/
  components/         auth, layout, ui, jobs, admin
  pages/              Home, Jobs, Profile ... plus materials/, placements/, mentors/, admin/
  hooks/  redux/  utils/
docs/                 project documentation (PDF)
```

## Testing

With MongoDB reachable and the backend running:

```bash
cd backend
npm test
```

`tests/smoke.mjs` runs 121 checks through the real HTTP API (signup rules, OTP, approvals, uploads, search, private files, reports, placements, mentorship, jobs, admin) and removes the data it created. Set `MAIL_MODE=console` before starting the server so no real email is sent.

The frontend passes `npm run lint` and `npm run build`.

## Design notes worth knowing

- **Private files.** Study PDFs and resumes are stored in `backend/uploads/private` and are only streamed by routes that check the login (and, for resumes, the owner, admin or the recruiter of that job). Profile photos and company logos are public images.
- **Search.** Every word must appear in the title, subject, tags, description or the PDF text. Matching is by part of a word. Results are ranked in code (title 10, subject 6, tags 4, description 2, PDF 1 per hit) and show a snippet.
- **Security checks run on the server.** Role guards on every route, ownership checks, explicit field lists when populating users, escaped search input, OTP attempt limit.
- **Cookies are `SameSite=Strict`.** The frontend and the API must be on the same site. `localhost` with different ports is fine.

## Things fixed in the original code

- API routes were registered *before* `cors()`, `express.json()` and `cookieParser()`. This caused the browser CORS errors and meant cookies were never read.
- The user model was registered as `users`, but other models referenced `User`, which broke the applicants list.
- Applicant lists returned password hashes and OTPs to recruiters.
- Any logged-in person could create companies or read another recruiter's applicants.
- Signup crashed without a photo, and a duplicate phone number caused a server error.
- Logout did not send the cookie, so it never logged out.
- The old seed script had wrong import paths.

## Before you share the project

`backend/.env` contains real credentials (database, Cloudinary, Google). Rotate them or remove the file before sending the project to anyone. `backend/.env.example` shows every setting without secrets.
