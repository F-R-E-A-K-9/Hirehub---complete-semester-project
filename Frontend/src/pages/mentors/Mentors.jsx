import { useState } from "react";
import { useSelector } from "react-redux";
import axios from "axios";
import { toast } from "sonner";
import { Search } from "lucide-react";
import useApi from "../../hooks/useApi";
import Modal from "../../components/ui/Modal";
import { Avatar, StatusBadge, Tag } from "../../components/ui/Badges";
import { EmptyState, ErrorNote, Loading, PageHeader } from "../../components/ui/Feedback";
import { btnGhost, btnPrimary, inputClass, labelClass } from "../../components/ui/styles";
import { MENTORSHIP_API_ENDPOINT } from "../../utils/data";
import { BRANCHES, branchLabel } from "../../utils/constants";
import { errorMessage } from "../../utils/format";

const Mentors = () => {
  const { user } = useSelector((store) => store.auth);
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [branch, setBranch] = useState("");
  const [target, setTarget] = useState(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const params = { q, branch };
  Object.keys(params).forEach((k) => !params[k] && delete params[k]);
  const { data, loading, error, reload } = useApi(`${MENTORSHIP_API_ENDPOINT}/alumni`, params);
  const isStudent = user?.role === "Student";

  const send = async () => {
    try {
      setBusy(true);
      const res = await axios.post(`${MENTORSHIP_API_ENDPOINT}/request`, { alumniId: target._id, message });
      toast.success(res.data.message);
      setTarget(null);
      setMessage("");
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-6 py-10">
      <PageHeader title="Alumni mentors" subtitle="Alumni who volunteered to guide juniors. Send a short, specific message." />

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setQ(text.trim());
          }}
          className="flex border border-line rounded-md overflow-hidden flex-1 min-w-[260px] max-w-md"
        >
          <div className="flex items-center gap-2 flex-1 px-4">
            <Search size={18} className="text-slate" />
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Name, company, role or skill" className="w-full py-2.5 outline-none bg-transparent text-ink placeholder:text-slate" />
          </div>
          <button className="px-5 bg-signal text-white font-medium">Search</button>
        </form>
        <select value={branch} onChange={(e) => setBranch(e.target.value)} className="border border-line rounded-md px-3 py-2.5 bg-transparent text-ink text-sm">
          <option value="">All branches</option>
          {BRANCHES.filter((b) => b !== "Common").map((b) => (
            <option key={b} value={b}>{branchLabel(b)}</option>
          ))}
        </select>
      </div>

      <div className="mt-6">
        {loading ? (
          <Loading />
        ) : error ? (
          <ErrorNote message={error} />
        ) : data?.alumni?.length > 0 ? (
          data.alumni.map((a) => (
            <div key={a._id} className="flex flex-wrap items-start justify-between gap-4 py-5 border-b border-line">
              <div className="flex gap-4 min-w-0">
                <Avatar user={a} size={44} />
                <div className="min-w-0">
                  <h3 className="font-medium text-ink">{a.fullname}</h3>
                  <p className="text-sm text-slate">
                    {a.currentRole} at {a.currentCompany}. {branchLabel(a.branch)}, batch of {a.batchYear}.
                  </p>
                  {a.profile?.bio && <p className="text-sm text-ink/80 mt-1 max-w-lg">{a.profile.bio}</p>}
                  {a.profile?.skills?.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {a.profile.skills.map((s) => <Tag key={s}>{s}</Tag>)}
                    </div>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-3">
                {a.requestStatus && <StatusBadge status={a.requestStatus} />}
                {isStudent && a.requestStatus !== "pending" && a.requestStatus !== "accepted" && (
                  <button className={btnPrimary} onClick={() => setTarget(a)}>
                    {a.requestStatus === "declined" ? "Ask again" : "Request mentorship"}
                  </button>
                )}
              </div>
            </div>
          ))
        ) : (
          <EmptyState title="No mentors found" text="Alumni appear here once an admin approves their account." />
        )}
      </div>

      <Modal open={Boolean(target)} onClose={() => setTarget(null)} title={`Message ${target?.fullname || ""}`}>
        <label className={labelClass}>What would you like help with?</label>
        <textarea className={inputClass} rows={5} maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Your year, what you are preparing for, and one or two specific questions." />
        <p className="text-xs text-slate mt-1">{message.length}/1000. Your email is shared only if they accept.</p>
        <div className="flex gap-3 pt-4">
          <button className={`${btnGhost} flex-1`} onClick={() => setTarget(null)}>Cancel</button>
          <button className={`${btnPrimary} flex-1`} disabled={busy || message.trim().length < 10} onClick={send}>
            {busy ? "Sending..." : "Send request"}
          </button>
        </div>
      </Modal>
    </div>
  );
};

export default Mentors;
