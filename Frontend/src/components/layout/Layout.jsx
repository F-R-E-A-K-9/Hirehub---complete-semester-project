import { useEffect } from "react";
import { Outlet, ScrollRestoration } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import axios from "axios";
import Navbar from "./Navbar";
import { setUser } from "../../redux/authSlice";
import { USER_API_ENDPOINT } from "../../utils/data";

const Layout = () => {
  const dispatch = useDispatch();
  const { user } = useSelector((store) => store.auth);
  const userId = user?._id;

  // The saved user can be out of date (role approved, session expired). Refresh it on load.
  useEffect(() => {
    if (!userId) return;
    axios
      .get(`${USER_API_ENDPOINT}/me`)
      .then((res) => dispatch(setUser(res.data.user)))
      .catch((error) => {
        if (error.response?.status === 401) dispatch(setUser(null));
      });
  }, [userId, dispatch]);

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      {user && user.isApproved === false && (
        <div className="bg-line/40 border-b border-line">
          <p className="max-w-6xl mx-auto px-6 py-2 text-sm text-ink">
            Your {user.role.toLowerCase()} account is waiting for admin approval. You can browse, but you cannot upload or post yet.
          </p>
        </div>
      )}
      <main className="flex-1">
        <Outlet />
      </main>
      <footer className="border-t border-line mt-16">
        <p className="max-w-6xl mx-auto px-6 py-6 text-xs text-slate">Job Hunt, the IIIT Manipur student portal.</p>
      </footer>
      <ScrollRestoration />
    </div>
  );
};

export default Layout;
