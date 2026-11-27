import { Link, useNavigate, useParams } from "react-router-dom";
import { useSelector } from "react-redux";
import axios from "axios";
import { toast } from "sonner";
import useApi from "../../hooks/useApi";
import ReportButton from "../../components/ui/ReportButton";
import { Tag, UploaderBadge } from "../../components/ui/Badges";
import { ErrorNote, Loading } from "../../components/ui/Feedback";
import { btnGhost, linkClass } from "../../components/ui/styles";
import { MATERIAL_API_ENDPOINT } from "../../utils/data";
import { branchLabel } from "../../utils/constants";
import { errorMessage, formatDate, formatSize } from "../../utils/format";

const MaterialView = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useSelector((store) => store.auth);
  const { data, loading, error } = useApi(`${MATERIAL_API_ENDPOINT}/${id}`);
  const m = data?.material;

  // The PDF is served by the API (only for logged-in users) and opens inside the page.
  const fileUrl = `${MATERIAL_API_ENDPOINT}/${id}/file`;

  const remove = async () => {
    if (!window.confirm("Remove this material for everyone?")) return;
    try {
      await axios.delete(`${MATERIAL_API_ENDPOINT}/${id}`);
      toast.success("Material removed");
      navigate("/materials");
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  if (loading) return <div className="max-w-5xl mx-auto px-6"><Loading /></div>;
  if (error || !m) return <div className="max-w-5xl mx-auto px-6"><ErrorNote message={error || "Material not found"} /></div>;

  const isOwner = String(m.uploadedBy?._id) === String(user?._id);

  return (
    <div className="max-w-5xl mx-auto px-6 py-8">
      <p className="text-sm text-slate">
        <Link to="/materials" className="hover:text-ink">Materials</Link>
        {" / "}
        <Link to={`/materials?year=${m.year}`} className="hover:text-ink">Year {m.year}</Link>
        {" / "}
        <Link to={`/materials?year=${m.year}&branch=${m.branch}&subject=${encodeURIComponent(m.subject.toLowerCase())}`} className="hover:text-ink">
          {m.subject}
        </Link>
      </p>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">{m.title}</h1>
          <p className="mt-1 text-sm text-slate">
            {m.subject}, year {m.year}, {branchLabel(m.branch)}. Uploaded by {m.uploadedBy?.fullname} on {formatDate(m.createdAt)}. {formatSize(m.fileSize)}, {m.views} views.
          </p>
        </div>
        <UploaderBadge role={m.uploaderRole} />
      </div>

      {m.description && <p className="mt-4 text-ink text-sm max-w-2xl">{m.description}</p>}
      {m.tags?.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {m.tags.map((t) => (
            <Tag key={t}>{t}</Tag>
          ))}
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <a href={`${fileUrl}?download=1`} className={btnGhost}>
          Download
        </a>
        <a href={fileUrl} target="_blank" rel="noreferrer" className={btnGhost}>
          Open in a new tab
        </a>
        {!isOwner && <ReportButton type="material" id={m._id} alreadyReported={m.reportedByMe} />}
        {m.canDelete && (
          <button onClick={remove} className="text-sm text-slate hover:text-flag">
            Remove
          </button>
        )}
      </div>

      <div className="mt-6 border border-line rounded-md overflow-hidden bg-line/20">
        <iframe title={m.title} src={fileUrl} className="w-full h-[78vh]" />
      </div>
      <p className="mt-2 text-xs text-slate">
        Can't see the PDF? Your browser may block embedded PDFs.{" "}
        <a href={fileUrl} target="_blank" rel="noreferrer" className={linkClass}>
          Open it in a new tab
        </a>
        .
      </p>
    </div>
  );
};

export default MaterialView;
