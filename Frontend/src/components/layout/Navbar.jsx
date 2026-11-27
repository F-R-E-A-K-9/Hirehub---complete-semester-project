import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import axios from "axios";
import { toast } from "sonner";
import { Menu, X } from "lucide-react";
import { setUser } from "../../redux/authSlice";
import { USER_API_ENDPOINT } from "../../utils/data";

const linkClass = ({ isActive }) =>
  `transition-colors ${isActive ? "text-ink font-medium" : "text-slate hover:text-ink"}`;

const Navbar = () => {
  const { user } = useSelector((store) => store.auth);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const logoutHandler = async () => {
    try {
      const res = await axios.post(`${USER_API_ENDPOINT}/logout`, {}, { withCredentials: true });
      dispatch(setUser(null));
      toast.success(res.data.message);
      setMenuOpen(false);
      navigate("/");
    } catch {
      toast.error("Something went wrong while logging out");
    }
  };

  // Recruiters only use the job portal; everyone else (and visitors) see the campus sections too.
  const showCampus = user?.role !== "Recruiter";
  const links = [
    { to: "/", label: "Home", end: true },
    ...(showCampus
      ? [
          { to: "/materials", label: "Materials" },
          { to: "/placements", label: "Placements" },
          { to: "/mentors", label: "Mentors" },
        ]
      : []),
    { to: "/jobs", label: "Jobs" },
  ];

  const accountLinks = [];
  if (user?.role === "Admin") accountLinks.push({ to: "/admin/dashboard", label: "Admin" });
  if (user?.role === "Recruiter") accountLinks.push({ to: "/admin/companies", label: "Dashboard" });
  if (user?.role === "Student" || user?.role === "Alumni") accountLinks.push({ to: "/mentorship", label: "Mentorship" });

  return (
    <header className="sticky top-0 z-40 bg-paper/95 backdrop-blur border-b border-line">
      <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-6">
        <Link to="/" className="font-display text-xl font-bold text-ink">
          Job Hunt
        </Link>

        <nav className="hidden md:flex items-center gap-7 text-sm flex-1">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} className={linkClass}>
              {l.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden md:flex items-center gap-5 text-sm">
          {!user ? (
            <>
              <Link to="/login" className="font-medium text-ink hover:text-signal transition-colors">
                Log in
              </Link>
              <Link to="/register" className="font-medium bg-ink text-paper px-4 py-2 rounded-md hover:bg-signal transition-colors">
                Sign up
              </Link>
            </>
          ) : (
            <>
              {accountLinks.map((l) => (
                <NavLink key={l.to} to={l.to} className={linkClass}>
                  {l.label}
                </NavLink>
              ))}
              <NavLink to="/profile" className={linkClass}>
                {user.fullname}
              </NavLink>
              <button onClick={logoutHandler} className="font-medium text-ink hover:text-signal transition-colors">
                Log out
              </button>
            </>
          )}
        </div>

        <button className="md:hidden text-ink" aria-label="Menu" onClick={() => setMenuOpen((o) => !o)}>
          {menuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>

      {menuOpen && (
        <div className="md:hidden border-t border-line bg-paper">
          <div className="max-w-6xl mx-auto px-6 py-4 flex flex-col gap-3 text-sm" onClick={() => setMenuOpen(false)}>
            {[...links, ...accountLinks].map((l) => (
              <NavLink key={l.to} to={l.to} end={l.end} className={linkClass}>
                {l.label}
              </NavLink>
            ))}
            {!user ? (
              <>
                <Link to="/login" className="text-ink font-medium">Log in</Link>
                <Link to="/register" className="text-ink font-medium">Sign up</Link>
              </>
            ) : (
              <>
                <NavLink to="/profile" className={linkClass}>{user.fullname}</NavLink>
                <button onClick={logoutHandler} className="text-left text-ink font-medium">Log out</button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
};

export default Navbar;
