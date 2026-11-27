import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import axios from "axios";
import { toast } from "sonner";
import Modal from "../ui/Modal";
import { setUser } from "../../redux/authSlice";
import { USER_API_ENDPOINT } from "../../utils/data";
import { BRANCHES, YEARS, branchLabel } from "../../utils/constants";
import { errorMessage } from "../../utils/format";
import { btnGhost, btnPrimary, inputClass, labelClass } from "../ui/styles";

const EditProfileModal = ({ open, onClose }) => {
  const dispatch = useDispatch();
  const { user } = useSelector((store) => store.auth);
  const [loading, setLoading] = useState(false);
  const [photo, setPhoto] = useState(null);
  const [resumeFile, setResumeFile] = useState(null);
  const [input, setInput] = useState({
    fullname: user?.fullname || "",
    phoneNumber: user?.phoneNumber || "",
    bio: user?.profile?.bio || "",
    skills: user?.profile?.skills?.join(", ") || "",
    resume: user?.profile?.resume || "",
    branch: user?.branch || "",
    currentYear: user?.currentYear || "",
    batchYear: user?.batchYear || "",
    currentCompany: user?.currentCompany || "",
    currentRole: user?.currentRole || "",
  });

  const change = (e) => setInput({ ...input, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    const formData = new FormData();
    Object.entries(input).forEach(([key, value]) => formData.append(key, value ?? ""));
    if (photo) formData.append("photo", photo);
    if (resumeFile) formData.append("resumeFile", resumeFile);

    try {
      setLoading(true);
      const res = await axios.post(`${USER_API_ENDPOINT}/profile/update`, formData);
      if (res.data.success) {
        dispatch(setUser(res.data.user));
        toast.success(res.data.message);
        setPhoto(null);
        setResumeFile(null);
        onClose();
      }
    } catch (error) {
      toast.error(errorMessage(error, "Could not update profile"));
    } finally {
      setLoading(false);
    }
  };

  const role = user?.role;

  return (
    <Modal open={open} onClose={onClose} title="Edit profile">
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className={labelClass}>Full name</label>
          <input name="fullname" value={input.fullname} onChange={change} className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Phone number</label>
          <input name="phoneNumber" value={input.phoneNumber} onChange={change} className={inputClass} />
        </div>

        {(role === "Student" || role === "Teacher" || role === "Alumni") && (
          <div className={`grid gap-4 ${role === "Student" ? "grid-cols-2" : "grid-cols-1"}`}>
            <div>
              <label className={labelClass}>{role === "Teacher" ? "Department" : "Branch"}</label>
              <select name="branch" value={input.branch} onChange={change} className={inputClass}>
                {BRANCHES.filter((b) => b !== "Common").map((b) => (
                  <option key={b} value={b}>
                    {branchLabel(b)}
                  </option>
                ))}
              </select>
            </div>
            {role === "Student" && (
              <div>
                <label className={labelClass}>Current year</label>
                <select name="currentYear" value={input.currentYear} onChange={change} className={inputClass}>
                  {YEARS.map((y) => (
                    <option key={y} value={y}>
                      Year {y}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}

        {role === "Alumni" && (
          <>
            <div>
              <label className={labelClass}>Passing-out year</label>
              <input type="number" name="batchYear" value={input.batchYear} onChange={change} className={inputClass} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Company</label>
                <input name="currentCompany" value={input.currentCompany} onChange={change} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Role</label>
                <input name="currentRole" value={input.currentRole} onChange={change} className={inputClass} />
              </div>
            </div>
          </>
        )}

        <div>
          <label className={labelClass}>Bio</label>
          <textarea name="bio" value={input.bio} onChange={change} rows={3} maxLength={500} className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Skills (comma separated)</label>
          <input name="skills" value={input.skills} onChange={change} placeholder="React, Node, MongoDB" className={inputClass} />
        </div>

        <div>
          <label className={labelClass}>Profile photo</label>
          <input type="file" accept="image/*" onChange={(e) => setPhoto(e.target.files?.[0] || null)} className="mt-1 w-full text-sm text-slate" />
        </div>

        {(role === "Student" || role === "Alumni") && (
          <div>
            <label className={labelClass}>Resume</label>
            <input type="file" accept="application/pdf" onChange={(e) => setResumeFile(e.target.files?.[0] || null)} className="mt-1 w-full text-sm text-slate" />
            <p className="text-xs text-slate mt-1">Upload a PDF, or paste a link instead:</p>
            <input name="resume" value={input.resume} onChange={change} placeholder="https://..." className={inputClass} />
          </div>
        )}

        <div className="flex gap-3 pt-2">
          <button type="button" onClick={onClose} className={`${btnGhost} flex-1`}>
            Cancel
          </button>
          <button type="submit" disabled={loading} className={`${btnPrimary} flex-1`}>
            {loading ? "Saving..." : "Save"}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default EditProfileModal;
