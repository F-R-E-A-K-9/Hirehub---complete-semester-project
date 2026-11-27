import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import useGetAllJobs from "../hooks/useGetAllJobs";
import useApi from "../hooks/useApi";
import JobCard from "../components/jobs/JobCard";
import { UploaderBadge } from "../components/ui/Badges";
import { MATERIAL_API_ENDPOINT } from "../utils/data";
import { branchLabel } from "../utils/constants";

const sections = [
  { to: "/materials", title: "Study material", text: "Notes organised by year, branch and subject. Search inside the PDFs and read them without downloading." },
  { to: "/placements", title: "Placement hub", text: "Interview experiences and resumes from seniors, grouped company by company." },
  { to: "/mentors", title: "Alumni mentors", text: "Ask an alumnus who works where you want to work." },
  { to: "/jobs", title: "Job board", text: "Jobs from recruiters, with one click applications." },
];

const campusRoles = ["Student", "Teacher", "Alumni", "Admin"];

const LatestNotes = () => {
  const { data } = useApi(MATERIAL_API_ENDPOINT, { limit: 5 });
  if (!data?.materials?.length) return null;
  return (
    <section className="border-t border-line py-10">
      <div className="flex items-center justify-between mb-2">
        <h2 className="font-display text-xl font-bold text-ink">Recently added notes</h2>
        <Link to="/materials" className="text-signal font-medium text-sm hover:underline">
          All materials
        </Link>
      </div>
      {data.materials.map((m) => (
        <Link key={m._id} to={`/materials/${m._id}`} className="flex items-center justify-between gap-4 py-3 border-b border-line hover:bg-line/20 -mx-2 px-2 rounded-md transition-colors">
          <div className="min-w-0">
            <p className="font-medium text-ink truncate">{m.title}</p>
            <p className="text-sm text-slate">
              {m.subject}, year {m.year}, {branchLabel(m.branch)}
            </p>
          </div>
          <UploaderBadge role={m.uploaderRole} />
        </Link>
      ))}
    </section>
  );
};

const Home = () => {
  useGetAllJobs();
  const { allJobs } = useSelector((store) => store.job);
  const { user } = useSelector((store) => store.auth);

  return (
    <div className="max-w-6xl mx-auto px-6">
      <section className="py-14 md:py-20 max-w-2xl">
        <h1 className="font-display text-4xl md:text-5xl font-bold text-ink leading-tight">
          Everything IIIT Manipur students need, in one place.
        </h1>
        <p className="mt-4 text-slate text-lg">
          Year-wise notes, placement experiences from seniors, alumni who will answer your questions, and a job board.
        </p>
        {!user && (
          <div className="mt-8 flex gap-3">
            <Link to="/register" className="bg-ink text-paper px-5 py-2.5 rounded-md text-sm font-medium hover:bg-signal transition-colors">
              Create an account
            </Link>
            <Link to="/login" className="border border-line text-ink px-5 py-2.5 rounded-md text-sm font-medium hover:bg-line/20 transition-colors">
              Log in
            </Link>
          </div>
        )}
      </section>

      <section className="border-t border-line">
        {sections.map((s) => (
          <Link key={s.to} to={s.to} className="grid md:grid-cols-[220px_1fr] gap-1 md:gap-6 py-5 border-b border-line hover:bg-line/20 -mx-2 px-2 rounded-md transition-colors">
            <span className="font-display font-bold text-ink">{s.title}</span>
            <span className="text-slate text-sm">{s.text}</span>
          </Link>
        ))}
      </section>

      {user && campusRoles.includes(user.role) && <LatestNotes />}

      <section className="border-t border-line py-10 mt-10">
        <h2 className="font-display text-xl font-bold text-ink mb-2">Latest jobs</h2>
        {allJobs?.length > 0 ? (
          allJobs.slice(0, 6).map((job) => <JobCard key={job._id} job={job} />)
        ) : (
          <p className="text-slate text-sm">No jobs posted yet.</p>
        )}
        <div className="mt-6">
          <Link to="/jobs" className="text-signal font-medium text-sm hover:underline">
            Browse all jobs
          </Link>
        </div>
      </section>
    </div>
  );
};

export default Home;
