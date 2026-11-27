import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import axios from "axios";
import { toast } from "sonner";
import { setUser } from "../../redux/authSlice";
import { USER_API_ENDPOINT } from "../../utils/data";
import { errorMessage } from "../../utils/format";
import { btnPrimary, inputClass, labelClass, linkClass } from "../ui/styles";

const Login = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  const [loading, setLoading] = useState(false);
  const [input, setInput] = useState({ email: "", password: "" });

  const change = (e) => setInput({ ...input, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      const res = await axios.post(`${USER_API_ENDPOINT}/login`, input);
      if (res.data.success) {
        dispatch(setUser(res.data.user));
        toast.success(res.data.message);
        navigate(location.state?.from || "/", { replace: true });
      }
    } catch (error) {
      const data = error.response?.data;
      // Signed up but never entered the OTP: send them to the verification page
      if (data?.needVerification) {
        toast.error(data.message);
        navigate("/verify-otp", { state: { email: input.email } });
        return;
      }
      toast.error(errorMessage(error, "Login failed"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-6 py-16">
      <h1 className="font-display text-2xl font-bold text-ink">Welcome back</h1>
      <p className="mt-1 text-sm text-slate">Log in to continue.</p>

      <form onSubmit={submit} className="mt-8 space-y-4">
        <div>
          <label className={labelClass}>Email</label>
          <input type="email" name="email" value={input.email} onChange={change} required autoComplete="email" className={inputClass} />
        </div>
        <div>
          <div className="flex items-center justify-between">
            <label className={labelClass}>Password</label>
            <Link to="/forgot-password" className="text-xs text-signal hover:underline">
              Forgot password?
            </Link>
          </div>
          <input type="password" name="password" value={input.password} onChange={change} required autoComplete="current-password" className={inputClass} />
        </div>
        <button type="submit" disabled={loading} className={`${btnPrimary} w-full py-3`}>
          {loading ? "Logging in..." : "Log in"}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-slate">
        New here?{" "}
        <Link to="/register" className={linkClass}>
          Sign up
        </Link>
      </p>
    </div>
  );
};

export default Login;
