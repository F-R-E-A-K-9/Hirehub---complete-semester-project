import { useState } from "react";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { Search } from "lucide-react";
import useApi from "../../hooks/useApi";
import { EmptyState, ErrorNote, Loading, PageHeader } from "../../components/ui/Feedback";
import { StatusBadge } from "../../components/ui/Badges";
import { btnPrimary } from "../../components/ui/styles";
import { PLACEMENT_API_ENDPOINT } from "../../utils/data";
import { formatDate } from "../../utils/format";

const Placements = () => {
  const { user } = useSelector((store) => store.auth);
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const companies = useApi(`${PLACEMENT_API_ENDPOINT}/companies`, { q });
  const recent = useApi(`${PLACEMENT_API_ENDPOINT}/experiences`, { limit: 5 });
  const canShare = ["Student", "Alumni"].includes(user?.role);

  return (
    <div className="max-w-6xl mx-auto px-6 py-10">
      <PageHeader title="Placement hub" subtitle="How seniors got selected: what each round asked, how they prepared, and their resumes.">
        {canShare && (
          <Link to="/placements/share" className={btnPrimary}>
            Share your experience
          </Link>
        )}
      </PageHeader>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          setQ(text.trim());
        }}
        className="mt-6 flex border border-line rounded-md overflow-hidden max-w-xl"
      >
        <div className="flex items-center gap-2 flex-1 px-4">
          <Search size={18} className="text-slate" />
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Find a company" className="w-full py-3 outline-none bg-transparent text-ink placeholder:text-slate" />
        </div>
        <button className="px-6 bg-signal text-white font-medium">Search</button>
      </form>

      <section className="mt-8">
        <h2 className="font-display text-lg font-bold text-ink mb-2">Companies</h2>
        {companies.loading ? (
          <Loading />
        ) : companies.error ? (
          <ErrorNote message={companies.error} />
        ) : companies.data?.companies?.length > 0 ? (
          companies.data.companies.map((c) => (
            <Link key={c.key} to={`/placements/company/${encodeURIComponent(c.key)}`} className="flex items-center justify-between gap-4 py-4 border-b border-line hover:bg-line/20 -mx-2 px-2 rounded-md transition-colors">
              <h3 className="font-medium text-ink">{c.name}</h3>
              <div className="flex gap-6 text-sm text-slate text-right">
                <span>{c.experiences} experiences</span>
                <span>{c.selections} selections</span>
                <span className="text-ink font-medium w-20">{c.maxPackage ? `up to ${c.maxPackage} LPA` : ""}</span>
              </div>
            </Link>
          ))
        ) : (
          <EmptyState title="No companies yet" text={q ? "No company matches your search." : "Be the first to share how you got selected."} actionTo={canShare ? "/placements/share" : undefined} actionLabel="Share your experience" />
        )}
      </section>

      {recent.data?.experiences?.length > 0 && (
        <section className="mt-10">
          <h2 className="font-display text-lg font-bold text-ink mb-2">Recent interview experiences</h2>
          {recent.data.experiences.map((e) => (
            <Link key={e._id} to={`/placements/experience/${e._id}`} className="flex items-center justify-between gap-4 py-4 border-b border-line hover:bg-line/20 -mx-2 px-2 rounded-md transition-colors">
              <div className="min-w-0">
                <h3 className="font-medium text-ink">
                  {e.company}, {e.role}
                </h3>
                <p className="text-sm text-slate mt-0.5">
                  {e.roundCount} rounds, {e.difficulty.toLowerCase()}, by {e.postedBy?.fullname}, {formatDate(e.createdAt)}
                </p>
              </div>
              <StatusBadge status={e.result} />
            </Link>
          ))}
        </section>
      )}
    </div>
  );
};

export default Placements;
