import { Navigate, useLocation } from "react-router-dom";
import { useSelector } from "react-redux";

// Wrap a page to control who can open it.
//   <ProtectedRoute>                          recruiters only (the original behaviour)
//   <ProtectedRoute roles={["Student"]}>      students only
//   <ProtectedRoute roles={[]}>               any logged-in user
const ProtectedRoute = ({ children, roles = ["Recruiter"] }) => {
  const { user } = useSelector((store) => store.auth);
  const location = useLocation();

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }
  if (roles.length > 0 && !roles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }
  return children;
};

export default ProtectedRoute;
