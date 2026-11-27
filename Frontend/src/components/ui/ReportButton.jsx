import { useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import Modal from "./Modal";
import { btnGhost, btnPrimary, inputClass } from "./styles";
import { REPORT_API_ENDPOINT } from "../../utils/data";
import { errorMessage } from "../../utils/format";

// type is "material", "experience" or "selection"
const ReportButton = ({ type, id, alreadyReported = false }) => {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [done, setDone] = useState(alreadyReported);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    try {
      setBusy(true);
      const res = await axios.post(`${REPORT_API_ENDPOINT}/${type}/${id}`, { reason });
      toast.success(res.data.message);
      setDone(true);
      setOpen(false);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  if (done) return <span className="text-sm text-slate">Reported</span>;
  return (
    <>
      <button className="text-sm text-slate hover:text-flag" onClick={() => setOpen(true)}>
        Report
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Report this post">
        <p className="text-sm text-slate">Tell the admins what is wrong. They will review it.</p>
        <textarea className={inputClass} rows={3} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (optional)" />
        <div className="flex gap-3 pt-4">
          <button className={`${btnGhost} flex-1`} onClick={() => setOpen(false)}>
            Cancel
          </button>
          <button className={`${btnPrimary} flex-1`} disabled={busy} onClick={submit}>
            {busy ? "Sending..." : "Send report"}
          </button>
        </div>
      </Modal>
    </>
  );
};

export default ReportButton;
