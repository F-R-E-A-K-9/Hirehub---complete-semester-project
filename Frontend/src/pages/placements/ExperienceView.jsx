import { Link, useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import { toast } from "sonner";
import useApi from "../../hooks/useApi";
import ReportButton from "../../components/ui/ReportButton";
import { Avatar, StatusBadge, Tag } from "../../components/ui/Badges";
import { ErrorNote, Loading } from "../../components/ui/Feedback";
import { PLACEMENT_API_ENDPOINT } from "../../utils/data";
import { branchLabel } from "../../utils/constants";
import { errorMessage, formatDate } from "../../utils/format";

const ExperienceView = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data, loading, error } = useApi(`${PLACEMENT_API_ENDPOINT}/experiences/${id}`);
  const e = data?.experience;

  const remove = async () => {
    if (!window.confirm("Remove this experience?")) return;
    try {
      await axios.delete(`${PLACEMENT_API_ENDPOINT}/experiences/${id}`);
      toast.success("Experience removed");
      navigate("/placements");
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  if (loading) return <div className="max-w-3xl mx-auto px-6"><Loading /></div>;
  if (error || !e) return <div className="max-w-3xl mx-auto px-6"><ErrorNote message={error || "Not found"} /></div>;

  return (
    <div className="max-w-3xl mx-auto px-6 py-10">
      <p className="text-sm text-slate mb-3">
        <Link to="/placements" className="hover:text-ink">Placements</Link> /{" "}
        <Link to={`/placements/company/${encodeURIComponent(e.companyKey)}`} className="hover:text-ink">{e.company}</Link>
      </p>

      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">
            {e.company}, {e.role}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Tag>{e.offerType}</Tag>
            <Tag>{e.difficulty} difficulty</Tag>
            {e.batch && <Tag>Batch of {e.batch}</Tag>}
          </div>
        </div>
        <StatusBadge status={e.result} />
      </div>

      <div className="mt-5 flex items-center gap-3 pb-6 border-b border-line">
        <Avatar user={e.postedBy} />
        <p className="text-sm text-slate">
          <span className="text-ink font-medium">{e.postedBy?.fullname}</span>
          {e.postedBy?.branch ? `, ${branchLabel(e.postedBy.branch)}` : ""}. Shared on {formatDate(e.createdAt)}.
        </p>
      </div>

      <div className="mt-6 space-y-6">
        {e.rounds.map((r, i) => (
          <section key={i}>
            <h2 className="font-display font-bold text-ink">
              Round {i + 1}: {r.name}
            </h2>
            {r.questions && <p className="mt-2 text-sm text-ink whitespace-pre-line leading-relaxed">{r.questions}</p>}
            {r.notes && <p className="mt-2 text-sm text-slate whitespace-pre-line">{r.notes}</p>}
          </section>
        ))}
      </div>

      {e.tips && (
        <section className="mt-8 pt-6 border-t border-line">
          <h2 className="font-display font-bold text-ink">Preparation tips</h2>
          <p className="mt-2 text-sm text-ink whitespace-pre-line leading-relaxed">{e.tips}</p>
        </section>
      )}

      <div className="mt-8 flex items-center gap-4">
        {e.canDelete ? (
          <button onClick={remove} className="text-sm text-slate hover:text-flag">Remove</button>
        ) : (
          <ReportButton type="experience" id={e._id} alreadyReported={e.reportedByMe} />
        )}
      </div>
    </div>
  );
};

export default ExperienceView;
