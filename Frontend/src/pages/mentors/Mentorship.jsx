import { useState } from "react";
import { useSelector } from "react-redux";
import axios from "axios";
import { toast } from "sonner";
import useApi from "../../hooks/useApi";
import { Avatar, StatusBadge } from "../../components/ui/Badges";
import { EmptyState, ErrorNote, Loading, PageHeader } from "../../components/ui/Feedback";
import { btnAccent, btnGhost, inputClass } from "../../components/ui/styles";
import { MENTORSHIP_API_ENDPOINT } from "../../utils/data";
import { branchLabel } from "../../utils/constants";
import { errorMessage, formatDate } from "../../utils/format";

// Student view: requests I sent
const Sent = () => {
  const { data, loading, error, reload } = useApi(`${MENTORSHIP_API_ENDPOINT}/mine`);

  const cancel = async (id) => {
    try {
      await axios.delete(`${MENTORSHIP_API_ENDPOINT}/${id}`);
      toast.success("Request cancelled");
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  if (loading) return <Loading />;
  if (error) return <ErrorNote message={error} />;
  if (!data?.requests?.length) return <EmptyState title="No requests yet" text="Find an alumnus and send your first message." actionTo="/mentors" actionLabel="Browse mentors" />;

  return data.requests.map((r) => (
    <div key={r._id} className="py-5 border-b border-line">
      <div className="flex items-start justify-between gap-4">
        <div className="flex gap-3">
          <Avatar user={r.to} />
          <div>
            <h3 className="font-medium text-ink">{r.to?.fullname}</h3>
            <p className="text-sm text-slate">{r.to?.currentRole} at {r.to?.currentCompany}. Sent {formatDate(r.createdAt)}.</p>
          </div>
        </div>
        <StatusBadge status={r.status} />
      </div>
      <p className="mt-3 text-sm text-ink whitespace-pre-line">{r.message}</p>
      {r.reply && <p className="mt-3 text-sm text-ink border-l-2 border-signal pl-3">{r.to?.fullname}: {r.reply}</p>}
      {r.status === "accepted" && r.to?.email && (
        <p className="mt-3 text-sm text-ink">You can reach them at <a className="text-signal font-medium" href={`mailto:${r.to.email}`}>{r.to.email}</a>.</p>
      )}
      {r.status === "pending" && (
        <button className="mt-3 text-sm text-slate hover:text-flag" onClick={() => cancel(r._id)}>Cancel request</button>
      )}
    </div>
  ));
};

// Alumni view: requests sent to me
const Incoming = () => {
  const { data, loading, error, reload } = useApi(`${MENTORSHIP_API_ENDPOINT}/incoming`);
  const [replies, setReplies] = useState({});

  const respond = async (id, status) => {
    try {
      await axios.post(`${MENTORSHIP_API_ENDPOINT}/${id}/respond`, { status, reply: replies[id] || "" });
      toast.success(`Request ${status}`);
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  if (loading) return <Loading />;
  if (error) return <ErrorNote message={error} />;
  if (!data?.requests?.length) return <EmptyState title="No requests yet" text="When a student asks for mentorship, it shows up here." />;

  return data.requests.map((r) => (
    <div key={r._id} className="py-5 border-b border-line">
      <div className="flex items-start justify-between gap-4">
        <div className="flex gap-3">
          <Avatar user={r.from} />
          <div>
            <h3 className="font-medium text-ink">{r.from?.fullname}</h3>
            <p className="text-sm text-slate">
              {branchLabel(r.from?.branch)}{r.from?.currentYear ? `, year ${r.from.currentYear}` : ""}. Sent {formatDate(r.createdAt)}.
            </p>
          </div>
        </div>
        <StatusBadge status={r.status} />
      </div>
      <p className="mt-3 text-sm text-ink whitespace-pre-line">{r.message}</p>
      {r.status === "pending" ? (
        <div className="mt-3 space-y-2 max-w-lg">
          <input className={inputClass} placeholder="Optional reply" maxLength={500} value={replies[r._id] || ""} onChange={(e) => setReplies({ ...replies, [r._id]: e.target.value })} />
          <div className="flex gap-2">
            <button className={btnGhost} onClick={() => respond(r._id, "declined")}>Decline</button>
            <button className={btnAccent} onClick={() => respond(r._id, "accepted")}>Accept</button>
          </div>
        </div>
      ) : (
        <>
          {r.reply && <p className="mt-3 text-sm text-slate">Your reply: {r.reply}</p>}
          {r.status === "accepted" && r.from?.email && <p className="mt-2 text-sm text-ink">Student's email: {r.from.email}</p>}
        </>
      )}
    </div>
  ));
};

const Mentorship = () => {
  const { user } = useSelector((store) => store.auth);
  const isAlumni = user?.role === "Alumni";
  return (
    <div className="max-w-3xl mx-auto px-6 py-10">
      <PageHeader title="Mentorship" subtitle={isAlumni ? "Requests from students who would like your guidance." : "Requests you have sent to alumni."} />
      <div className="mt-2">{isAlumni ? <Incoming /> : <Sent />}</div>
    </div>
  );
};

export default Mentorship;
