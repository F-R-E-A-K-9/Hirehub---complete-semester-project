import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import axios from "axios";
import { toast } from "sonner";
import useApi from "../../hooks/useApi";
import { PageHeader } from "../../components/ui/Feedback";
import { btnGhost, btnPrimary, inputClass, labelClass } from "../../components/ui/styles";
import { MATERIAL_API_ENDPOINT } from "../../utils/data";
import { BRANCHES, YEARS, branchLabel } from "../../utils/constants";
import { errorMessage, formatSize } from "../../utils/format";

const MAX_MB = 15;

const MaterialUpload = () => {
  const navigate = useNavigate();
  const { user } = useSelector((store) => store.auth);
  const subjects = useApi(`${MATERIAL_API_ENDPOINT}/subjects`);
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [input, setInput] = useState({
    title: "",
    subject: "",
    year: user?.currentYear ? String(user.currentYear) : "",
    branch: user?.branch || "",
    tags: "",
    description: "",
  });

  const change = (e) => setInput({ ...input, [e.target.name]: e.target.value });
  const pending = user?.isApproved === false;

  const pickFile = (e) => {
    const chosen = e.target.files?.[0];
    if (!chosen) return setFile(null);
    if (chosen.type !== "application/pdf") {
      toast.error("Please choose a PDF file");
      e.target.value = "";
      return setFile(null);
    }
    if (chosen.size > MAX_MB * 1024 * 1024) {
      toast.error(`The file is larger than ${MAX_MB} MB`);
      e.target.value = "";
      return setFile(null);
    }
    setFile(chosen);
    if (!input.title) setInput((prev) => ({ ...prev, title: chosen.name.replace(/\.pdf$/i, "").replace(/[-_]+/g, " ") }));
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!file) return toast.error("Please choose a PDF file");
    const formData = new FormData();
    Object.entries(input).forEach(([k, v]) => formData.append(k, v));
    formData.append("file", file);

    try {
      setBusy(true);
      const res = await axios.post(`${MATERIAL_API_ENDPOINT}/upload`, formData);
      toast.success(res.data.message);
      if (!res.data.searchable) toast.info("This PDF has no readable text (maybe scanned), so search can only use its title and tags.");
      navigate(`/materials/${res.data.material._id}`);
    } catch (error) {
      toast.error(errorMessage(error, "Upload failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto px-6 py-10">
      <PageHeader title="Upload notes" subtitle={user?.role === "Teacher" ? "Your upload will be marked Official." : "Share notes with your juniors and classmates."} />

      {pending && (
        <p className="mt-6 text-sm border border-line rounded-md px-4 py-3">
          Uploading is available after an admin approves your account.
        </p>
      )}

      <form onSubmit={submit} className="mt-6 space-y-4">
        <div>
          <label className={labelClass}>PDF file (up to {MAX_MB} MB)</label>
          <input type="file" accept="application/pdf" onChange={pickFile} className="mt-1 w-full text-sm text-slate" />
          {file && <p className="text-xs text-slate mt-1">{file.name}, {formatSize(file.size)}</p>}
        </div>
        <div>
          <label className={labelClass}>Title</label>
          <input name="title" value={input.title} onChange={change} required minLength={3} maxLength={120} className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Subject</label>
          <input name="subject" list="subject-list" value={input.subject} onChange={change} required minLength={2} placeholder="e.g. Data Structures" className={inputClass} />
          <datalist id="subject-list">
            {(subjects.data?.subjects || []).map((s) => (
              <option key={s.key} value={s.subject} />
            ))}
          </datalist>
          <p className="text-xs text-slate mt-1">Pick an existing subject from the list when it matches, so notes stay together.</p>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelClass}>Year</label>
            <select name="year" value={input.year} onChange={change} required className={inputClass}>
              <option value="">Select</option>
              {YEARS.map((y) => (
                <option key={y} value={y}>
                  Year {y}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass}>Branch</label>
            <select name="branch" value={input.branch} onChange={change} required className={inputClass}>
              <option value="">Select</option>
              {BRANCHES.map((b) => (
                <option key={b} value={b}>
                  {branchLabel(b)}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className={labelClass}>Tags (comma separated)</label>
          <input name="tags" value={input.tags} onChange={change} placeholder="unit 2, trees, revision" className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Description (optional)</label>
          <textarea name="description" value={input.description} onChange={change} rows={3} maxLength={1000} className={inputClass} />
        </div>
        <div className="flex gap-3 pt-2">
          <Link to="/materials" className={`${btnGhost} flex-1 text-center`}>
            Cancel
          </Link>
          <button type="submit" disabled={busy || pending} className={`${btnPrimary} flex-1`}>
            {busy ? "Uploading..." : "Upload"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default MaterialUpload;
