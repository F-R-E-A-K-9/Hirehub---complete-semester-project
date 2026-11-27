import { Link, useParams, useSearchParams } from "react-router-dom";
import axios from "axios";
import { toast } from "sonner";
import useApi from "../../hooks/useApi";
import Pagination from "../../components/ui/Pagination";
import { Avatar, StatusBadge, Tag } from "../../components/ui/Badges";
import { EmptyState, ErrorNote, Loading, PageHeader } from "../../components/ui/Feedback";
import ReportButton from "../../components/ui/ReportButton";
import { PLACEMENT_API_ENDPOINT } from "../../utils/data";
import { branchLabel } from "../../utils/constants";
import { errorMessage, formatDate } from "../../utils/format";

const tabClass = (active) =>
  `py-3 text-sm font-medium border-b-2 -mb-px transition-colors ${active ? "border-signal text-ink" : "border-transparent text-slate hover:text-ink"}`;

const PlacementCompany = () => {
  const { key } = useParams();
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "selections" ? "selections" : "experiences";
  const page = Number(params.get("page") || 1);

  const experiences = useApi(`${PLACEMENT_API_ENDPOINT}/experiences`, { company: key, page, limit: 10 }, { skip: tab !== "experiences" });
  const selections = useApi(`${PLACEMENT_API_ENDPOINT}/selections`, { company: key, page, limit: 10 }, { skip: tab !== "selections" });
  const companies = useApi(`${PLACEMENT_API_ENDPOINT}/companies`);
  const name = companies.data?.companies?.find((c) => c.key === key)?.name || key;
  const active = tab === "experiences" ? experiences : selections;

  const remove = async (id) => {
    if (!window.confirm("Remove this post?")) return;
    try {
      await axios.delete(`${PLACEMENT_API_ENDPOINT}/selections/${id}`);
      toast.success("Post removed");
      selections.reload();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const go = (changes) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setParams(next);
  };

  return (
    <div className="max-w-5xl mx-auto px-6 py-10">
      <p className="text-sm text-slate mb-3">
        <Link to="/placements" className="hover:text-ink">Placements</Link> / {name}
      </p>
      <PageHeader title={name} />

      <div className="flex gap-6 border-b border-line">
        <button className={tabClass(tab === "experiences")} onClick={() => go({ tab: "", page: "" })}>
          Interview experiences
        </button>
        <button className={tabClass(tab === "selections")} onClick={() => go({ tab: "selections", page: "" })}>
          Selections and resumes
        </button>
      </div>

      <div className="mt-4">
        {active.loading ? (
          <Loading />
        ) : active.error ? (
          <ErrorNote message={active.error} />
        ) : tab === "experiences" ? (
          experiences.data?.experiences?.length > 0 ? (
            <>
              {experiences.data.experiences.map((e) => (
                <Link key={e._id} to={`/placements/experience/${e._id}`} className="block py-4 border-b border-line hover:bg-line/20 -mx-2 px-2 rounded-md transition-colors">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h3 className="font-medium text-ink">{e.role}</h3>
                      <p className="text-sm text-slate mt-0.5">
                        {e.offerType}, {e.roundCount} rounds, {e.difficulty.toLowerCase()} difficulty
                      </p>
                    </div>
                    <StatusBadge status={e.result} />
                  </div>
                  {e.preview && <p className="mt-2 text-sm text-ink/80">{e.preview}{e.preview.length >= 160 ? "..." : ""}</p>}
                  <p className="mt-2 text-xs text-slate">By {e.postedBy?.fullname}, {formatDate(e.createdAt)}</p>
                </Link>
              ))}
              <Pagination page={experiences.data.page} pages={experiences.data.pages} onChange={(p) => go({ page: String(p) })} />
            </>
          ) : (
            <EmptyState title="No interview experiences yet" text="Have you interviewed here? Share what was asked." actionTo="/placements/share" actionLabel="Share an experience" />
          )
        ) : selections.data?.selections?.length > 0 ? (
          <>
            {selections.data.selections.map((s) => (
              <div key={s._id} className="flex flex-wrap items-center justify-between gap-4 py-4 border-b border-line">
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar user={s.postedBy} />
                  <div className="min-w-0">
                    <h3 className="font-medium text-ink">{s.postedBy?.fullname}</h3>
                    <p className="text-sm text-slate">
                      {s.role}, {s.offerType}, batch of {s.batch}
                      {s.postedBy?.branch ? `, ${branchLabel(s.postedBy.branch)}` : ""}
                    </p>
                    {s.note && <p className="text-sm text-ink/80 mt-1 max-w-lg">{s.note}</p>}
                  </div>
                </div>
                <div className="flex items-center gap-4 text-sm">
                  {s.package != null && <Tag>{s.package} LPA</Tag>}
                  {s.hasResume && (
                    <a href={`${PLACEMENT_API_ENDPOINT}/selections/${s._id}/resume`} target="_blank" rel="noreferrer" className="text-signal font-medium hover:underline">
                      View resume
                    </a>
                  )}
                  {s.canDelete ? (
                    <button onClick={() => remove(s._id)} className="text-slate hover:text-flag">Remove</button>
                  ) : (
                    <ReportButton type="selection" id={s._id} />
                  )}
                </div>
              </div>
            ))}
            <Pagination page={selections.data.page} pages={selections.data.pages} onChange={(p) => go({ page: String(p) })} />
          </>
        ) : (
          <EmptyState title="No selections shared yet" text="Got selected here? Share your resume to help juniors." actionTo="/placements/share?type=selection" actionLabel="Share your selection" />
        )}
      </div>
    </div>
  );
};

export default PlacementCompany;
