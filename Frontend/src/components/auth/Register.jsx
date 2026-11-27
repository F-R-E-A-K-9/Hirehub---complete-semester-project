import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { toast } from "sonner";
import { USER_API_ENDPOINT } from "../../utils/data";
import { BRANCHES, SIGNUP_ROLES, YEARS, branchLabel } from "../../utils/constants";
import { errorMessage } from "../../utils/format";
import { btnPrimary, inputClass, labelClass, linkClass } from "../ui/styles";

const Register = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [input, setInput] = useState({
    fullname: "",
    email: "",
    phoneNumber: "",
    password: "",
    role: "Student",
    branch: "",
    currentYear: "",
    batchYear: "",
    currentCompany: "",
    currentRole: "",
    file: null,
  });

  const change = (e) => setInput({ ...input, [e.target.name]: e.target.value });
  const role = input.role;
  const roleHint = SIGNUP_ROLES.find((r) => r.value === role)?.hint;

  const submit = async (e) => {
    e.preventDefault();
    const formData = new FormData();
    Object.entries(input).forEach(([key, value]) => {
      if (key === "file") return;
      if (value !== "") formData.append(key, value);
    });
    if (input.file) formData.append("file", input.file);

    try {
      setLoading(true);
      const res = await axios.post(`${USER_API_ENDPOINT}/register`, formData);
      if (res.data.success) {
        toast.success(res.data.message);
        navigate("/verify-otp", { state: { email: input.email } });
      }
    } catch (error) {
      toast.error(errorMessage(error, "Registration failed"));
    } finally {
      setLoading(false);
    }
  };

  const branchField = (label) => (
    <div>
      <label className={labelClass}>{label}</label>
      <select name="branch" value={input.branch} onChange={change} required className={inputClass}>
        <option value="">Select</option>
        {BRANCHES.filter((b) => b !== "Common").map((b) => (
          <option key={b} value={b}>
            {branchLabel(b)}
          </option>
        ))}
      </select>
    </div>
  );

  return (
    <div className="max-w-md mx-auto px-6 py-14">
      <h1 className="font-display text-2xl font-bold text-ink">Create an account</h1>
      <p className="mt-1 text-sm text-slate">Join the IIIT Manipur student portal.</p>

      <form onSubmit={submit} className="mt-8 space-y-4">
        <div>
          <label className={labelClass}>I am a</label>
          <div className="mt-1 grid grid-cols-4 border border-line rounded-md overflow-hidden text-sm">
            {SIGNUP_ROLES.map((r) => (
              <button
                key={r.value}
                type="button"
                onClick={() => setInput({ ...input, role: r.value })}
                className={`py-2 transition-colors ${role === r.value ? "bg-ink text-paper" : "text-ink hover:bg-line/20"}`}
              >
                {r.label}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-slate">{roleHint}</p>
        </div>

        <div>
          <label className={labelClass}>Full name</label>
          <input name="fullname" value={input.fullname} onChange={change} required className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Email</label>
          <input type="email" name="email" value={input.email} onChange={change} required className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Phone number</label>
          <input type="tel" name="phoneNumber" value={input.phoneNumber} onChange={change} required className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Password</label>
          <input type="password" name="password" value={input.password} onChange={change} required minLength={6} className={inputClass} />
        </div>

        {role === "Student" && (
          <div className="grid grid-cols-2 gap-4">
            {branchField("Branch")}
            <div>
              <label className={labelClass}>Current year</label>
              <select name="currentYear" value={input.currentYear} onChange={change} required className={inputClass}>
                <option value="">Select</option>
                {YEARS.map((y) => (
                  <option key={y} value={y}>
                    Year {y}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {role === "Teacher" && branchField("Department")}

        {role === "Alumni" && (
          <>
            <div className="grid grid-cols-2 gap-4">
              {branchField("Branch")}
              <div>
                <label className={labelClass}>Passing-out year</label>
                <input type="number" name="batchYear" value={input.batchYear} onChange={change} required min="2010" max="2100" className={inputClass} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Current company</label>
                <input name="currentCompany" value={input.currentCompany} onChange={change} required className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Your role</label>
                <input name="currentRole" value={input.currentRole} onChange={change} required className={inputClass} />
              </div>
            </div>
          </>
        )}

        <div>
          <label className={labelClass}>Profile photo (optional)</label>
          <input type="file" accept="image/*" onChange={(e) => setInput({ ...input, file: e.target.files?.[0] || null })} className="mt-1 w-full text-sm text-slate" />
        </div>

        <button type="submit" disabled={loading} className={`${btnPrimary} w-full py-3`}>
          {loading ? "Creating account..." : "Create account"}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-slate">
        Already have an account?{" "}
        <Link to="/login" className={linkClass}>
          Log in
        </Link>
      </p>
    </div>
  );
};

export default Register;
