import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useSelector } from "react-redux";
import axios from "axios";
import { toast } from "sonner";
import useApi from "../../hooks/useApi";
import { PageHeader } from "../../components/ui/Feedback";
import { btnGhost, btnPrimary, inputClass, labelClass } from "../../components/ui/styles";
import { PLACEMENT_API_ENDPOINT } from "../../utils/data";
import { DIFFICULTIES, OFFER_TYPES, RESULTS } from "../../utils/constants";
import { errorMessage } from "../../utils/format";

const thisYear = new Date().getFullYear();
const emptyRound = { name: "", questions: "", notes: "" };

const tabClass = (active) =>
  `py-3 text-sm font-medium border-b-2 -mb-px transition-colors ${active ? "border-signal text-ink" : "border-transparent text-slate hover:text-ink"}`;

const CompanyField = ({ value, onChange, companies }) => (
  <div>
    <label className={labelClass}>Company</label>
    <input name="company" list="company-list" value={value} onChange={onChange} required minLength={2} className={inputClass} />
    <datalist id="company-list">
      {companies.map((c) => (
        <option key={c.key} value={c.name} />
      ))}
    </datalist>
  </div>
);

const ExperienceForm = ({ companies }) => {
  const navigate = useNavigate();
  const { user } = useSelector((store) => store.auth);
  const [busy, setBusy] = useState(false);
  const [input, setInput] = useState({
    company: "",
    role: "",
    offerType: "Full-time",
    batch: user?.batchYear || "",
    difficulty: "Medium",
    result: "Selected",
    tips: "",
  });
  const [rounds, setRounds] = useState([{ ...emptyRound }]);

  const change = (e) => setInput({ ...input, [e.target.name]: e.target.value });
  const changeRound = (i, field, value) => setRounds(rounds.map((r, idx) => (idx === i ? { ...r, [field]: value } : r)));

  const submit = async (e) => {
    e.preventDefault();
    try {
      setBusy(true);
      const res = await axios.post(`${PLACEMENT_API_ENDPOINT}/experiences`, { ...input, batch: input.batch || undefined, rounds });
      toast.success(res.data.message);
      navigate(`/placements/experience/${res.data.experience._id}`);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <CompanyField value={input.company} onChange={change} companies={companies} />
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className={labelClass}>Role</label>
          <input name="role" value={input.role} onChange={change} required placeholder="SDE, Design Engineer..." className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Offer type</label>
          <select name="offerType" value={input.offerType} onChange={change} className={inputClass}>
            {OFFER_TYPES.map((o) => <option key={o}>{o}</option>)}
          </select>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-4">
        <div>
          <label className={labelClass}>Difficulty</label>
          <select name="difficulty" value={input.difficulty} onChange={change} className={inputClass}>
            {DIFFICULTIES.map((o) => <option key={o}>{o}</option>)}
          </select>
        </div>
        <div>
          <label className={labelClass}>Result</label>
          <select name="result" value={input.result} onChange={change} className={inputClass}>
            {RESULTS.map((o) => <option key={o}>{o}</option>)}
          </select>
        </div>
        <div>
          <label className={labelClass}>Batch</label>
          <input type="number" name="batch" value={input.batch} onChange={change} min="2010" max={thisYear + 2} placeholder={String(thisYear)} className={inputClass} />
        </div>
      </div>

      <div className="space-y-4 pt-2">
        {rounds.map((r, i) => (
          <div key={i} className="border border-line rounded-md p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-ink">Round {i + 1}</span>
              {rounds.length > 1 && (
                <button type="button" className="text-xs text-slate hover:text-flag" onClick={() => setRounds(rounds.filter((_, idx) => idx !== i))}>
                  Remove round
                </button>
              )}
            </div>
            <input value={r.name} onChange={(e) => changeRound(i, "name", e.target.value)} required placeholder="Round name, e.g. Online test, Technical 1" className={inputClass} />
            <textarea value={r.questions} onChange={(e) => changeRound(i, "questions", e.target.value)} rows={3} placeholder="What was asked?" className={inputClass} />
            <input value={r.notes} onChange={(e) => changeRound(i, "notes", e.target.value)} placeholder="Notes (optional)" className={inputClass} />
          </div>
        ))}
        {rounds.length < 8 && (
          <button type="button" className={btnGhost} onClick={() => setRounds([...rounds, { ...emptyRound }])}>
            Add another round
          </button>
        )}
      </div>

      <div>
        <label className={labelClass}>Preparation tips</label>
        <textarea name="tips" value={input.tips} onChange={change} rows={4} maxLength={3000} placeholder="What would you tell a junior preparing for this company?" className={inputClass} />
      </div>
      <button type="submit" disabled={busy} className={`${btnPrimary} w-full py-3`}>
        {busy ? "Sharing..." : "Share experience"}
      </button>
    </form>
  );
};

const SelectionForm = ({ companies }) => {
  const navigate = useNavigate();
  const { user } = useSelector((store) => store.auth);
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState(null);
  const [consent, setConsent] = useState(false);
  const [input, setInput] = useState({ company: "", role: "", offerType: "Full-time", package: "", batch: user?.batchYear || "", note: "" });

  const change = (e) => setInput({ ...input, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    const formData = new FormData();
    Object.entries(input).forEach(([k, v]) => v !== "" && formData.append(k, v));
    if (file) {
      formData.append("file", file);
      formData.append("consent", String(consent));
    }
    try {
      setBusy(true);
      const res = await axios.post(`${PLACEMENT_API_ENDPOINT}/selections`, formData);
      toast.success(res.data.message);
      navigate(`/placements/company/${encodeURIComponent(res.data.selection.companyKey)}?tab=selections`);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <CompanyField value={input.company} onChange={change} companies={companies} />
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className={labelClass}>Role</label>
          <input name="role" value={input.role} onChange={change} required className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Offer type</label>
          <select name="offerType" value={input.offerType} onChange={change} className={inputClass}>
            {OFFER_TYPES.map((o) => <option key={o}>{o}</option>)}
          </select>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className={labelClass}>Package in LPA (optional)</label>
          <input type="number" step="0.1" min="0" name="package" value={input.package} onChange={change} className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Batch</label>
          <input type="number" name="batch" value={input.batch} onChange={change} required min="2010" max={thisYear + 2} placeholder={String(thisYear)} className={inputClass} />
        </div>
      </div>
      <div>
        <label className={labelClass}>Note for juniors (optional)</label>
        <textarea name="note" value={input.note} onChange={change} rows={3} maxLength={1000} className={inputClass} />
      </div>
      <div>
        <label className={labelClass}>Resume (PDF, optional)</label>
        <input type="file" accept="application/pdf" onChange={(e) => setFile(e.target.files?.[0] || null)} className="mt-1 w-full text-sm text-slate" />
        {file && (
          <label className="mt-2 flex items-start gap-2 text-sm text-ink">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1" />
            I agree to share this resume with logged-in members of the portal. It may contain my phone number and email.
          </label>
        )}
      </div>
      <button type="submit" disabled={busy || (file && !consent)} className={`${btnPrimary} w-full py-3`}>
        {busy ? "Sharing..." : "Share selection"}
      </button>
    </form>
  );
};

const PlacementShare = () => {
  const [params, setParams] = useSearchParams();
  const type = params.get("type") === "selection" ? "selection" : "experience";
  const { user } = useSelector((store) => store.auth);
  const companies = useApi(`${PLACEMENT_API_ENDPOINT}/companies`);
  const list = companies.data?.companies || [];

  return (
    <div className="max-w-xl mx-auto px-6 py-10">
      <PageHeader title="Share with juniors" subtitle="Your experience can save someone weeks of guessing." />
      {user?.isApproved === false && (
        <p className="mt-6 text-sm border border-line rounded-md px-4 py-3">Posting is available after an admin approves your account.</p>
      )}
      <div className="flex gap-6 border-b border-line mt-4">
        <button className={tabClass(type === "experience")} onClick={() => setParams({})}>
          Interview experience
        </button>
        <button className={tabClass(type === "selection")} onClick={() => setParams({ type: "selection" })}>
          Selection and resume
        </button>
      </div>
      <div className="mt-6">{type === "experience" ? <ExperienceForm companies={list} /> : <SelectionForm companies={list} />}</div>
    </div>
  );
};

export default PlacementShare;
