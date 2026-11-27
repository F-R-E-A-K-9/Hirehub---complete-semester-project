import { Link } from "react-router-dom";
import axios from "axios";
import { toast } from "sonner";
import useApi from "../../hooks/useApi";
import { EmptyState, ErrorNote, Loading, PageHeader } from "../../components/ui/Feedback";
import { Tag } from "../../components/ui/Badges";
import { btnAccent, btnGhost } from "../../components/ui/styles";
import { ADMIN_API_ENDPOINT } from "../../utils/data";
import { branchLabel } from "../../utils/constants";
import { errorMessage, formatDate } from "../../utils/format";

const typeLink = (item) =>
  item.type === "material" ? `/materials/${item._id}` : item.type === "experience" ? `/placements/experience/${item._id}` : null;

const StatRow = ({ label, value }) => (
  <div className="flex items-baseline justify-between py-3 border-b border-line">
    <span className="text-sm text-slate">{label}</span>
    <span className="font-display text-xl font-bold text-ink">{value ?? 0}</span>
  </div>
);

const AdminDashboard = () => {
  const stats = useApi(`${ADMIN_API_ENDPOINT}/stats`);
  const pending = useApi(`${ADMIN_API_ENDPOINT}/pending`);
  const reports = useApi(`${ADMIN_API_ENDPOINT}/reports`);
  const s = stats.data?.stats;

  const act = async (request, done, after) => {
    try {
      await request();
      toast.success(done);
      after();
      stats.reload();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-6 py-10">
      <PageHeader title="Admin dashboard" subtitle="Approve teachers and alumni, and review reported content." />

      <section className="mt-6">
        <h2 className="font-display text-lg font-bold text-ink mb-1">Overview</h2>
        {stats.loading ? (
          <Loading />
        ) : stats.error ? (
          <ErrorNote message={stats.error} />
        ) : (
          <div className="grid md:grid-cols-2 gap-x-12">
            <div>
              <StatRow label="Members (verified)" value={s.totalUsers} />
              <StatRow label="Students" value={s.users.Student} />
              <StatRow label="Teachers" value={s.users.Teacher} />
              <StatRow label="Alumni" value={s.users.Alumni} />
              <StatRow label="Recruiters" value={s.users.Recruiter} />
            </div>
            <div>
              <StatRow label="Study materials" value={s.materials} />
              <StatRow label="Interview experiences" value={s.experiences} />
              <StatRow label="Selections shared" value={s.selections} />
              <StatRow label="Mentorship requests" value={s.mentorshipRequests} />
              <StatRow label="Jobs and applications" value={`${s.jobs} / ${s.applications}`} />
            </div>
          </div>
        )}
      </section>

      <section className="mt-10">
        <h2 className="font-display text-lg font-bold text-ink mb-1">Waiting for approval {pending.data?.users?.length ? `(${pending.data.users.length})` : ""}</h2>
        {pending.loading ? (
          <Loading />
        ) : pending.data?.users?.length > 0 ? (
          pending.data.users.map((u) => (
            <div key={u._id} className="flex flex-wrap items-center justify-between gap-4 py-4 border-b border-line">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-medium text-ink">{u.fullname}</h3>
                  <Tag>{u.role}</Tag>
                </div>
                <p className="text-sm text-slate mt-0.5">
                  {u.email}. {branchLabel(u.branch)}
                  {u.role === "Alumni" ? `, batch of ${u.batchYear}, ${u.currentRole} at ${u.currentCompany}` : ""}. Signed up {formatDate(u.createdAt)}.
                </p>
              </div>
              <div className="flex gap-2">
                <button className={btnGhost} onClick={() => act(() => axios.post(`${ADMIN_API_ENDPOINT}/reject/${u._id}`), "Account rejected", pending.reload)}>
                  Reject
                </button>
                <button className={btnAccent} onClick={() => act(() => axios.post(`${ADMIN_API_ENDPOINT}/approve/${u._id}`), "Account approved", pending.reload)}>
                  Approve
                </button>
              </div>
            </div>
          ))
        ) : (
          <EmptyState title="Nobody is waiting" text="New teacher and alumni accounts show up here for approval." />
        )}
      </section>

      <section className="mt-10">
        <h2 className="font-display text-lg font-bold text-ink mb-1">Reported content</h2>
        {reports.loading ? (
          <Loading />
        ) : reports.data?.items?.length > 0 ? (
          reports.data.items.map((item) => (
            <div key={`${item.type}-${item._id}`} className="py-4 border-b border-line">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    {typeLink(item) ? (
                      <Link to={typeLink(item)} className="font-medium text-ink hover:text-signal">{item.title}</Link>
                    ) : (
                      <span className="font-medium text-ink">{item.title}</span>
                    )}
                    <Tag>{item.type}</Tag>
                    <Tag>{item.reportCount} {item.reportCount === 1 ? "report" : "reports"}</Tag>
                  </div>
                  <p className="text-sm text-slate mt-0.5">By {item.author?.fullname}.{item.reasons?.length ? ` Reasons: ${item.reasons.join("; ")}` : ""}</p>
                </div>
                <div className="flex gap-2">
                  <button className={btnGhost} onClick={() => act(() => axios.post(`${ADMIN_API_ENDPOINT}/content/${item.type}/${item._id}/dismiss`), "Reports dismissed", reports.reload)}>
                    Keep it
                  </button>
                  <button
                    className={btnAccent}
                    onClick={() => window.confirm("Remove this content?") && act(() => axios.delete(`${ADMIN_API_ENDPOINT}/content/${item.type}/${item._id}`), "Content removed", reports.reload)}
                  >
                    Remove
                  </button>
                </div>
              </div>
            </div>
          ))
        ) : (
          <EmptyState title="Nothing reported" text="Posts reported by members will appear here." />
        )}
      </section>
    </div>
  );
};

export default AdminDashboard;
