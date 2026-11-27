import { createBrowserRouter, RouterProvider } from "react-router-dom";
import Layout from "./components/layout/Layout";
import ProtectedRoute from "./components/admin/ProtectedRoute";

import Home from "./pages/Home";
import Jobs from "./pages/Jobs";
import Description from "./pages/Description";
import Profile from "./pages/Profile";
import VerifyOtp from "./pages/VerifyOtp";
import ForgotPassword from "./pages/ForgotPassword";
import Login from "./components/auth/Login";
import Register from "./components/auth/Register";

import Materials from "./pages/materials/Materials";
import MaterialView from "./pages/materials/MaterialView";
import MaterialUpload from "./pages/materials/MaterialUpload";
import Placements from "./pages/placements/Placements";
import PlacementCompany from "./pages/placements/PlacementCompany";
import ExperienceView from "./pages/placements/ExperienceView";
import PlacementShare from "./pages/placements/PlacementShare";
import Mentors from "./pages/mentors/Mentors";
import Mentorship from "./pages/mentors/Mentorship";
import AdminDashboard from "./pages/admin/AdminDashboard";

import Companies from "./components/admin/Companies";
import CompanyCreate from "./components/admin/CompanyCreate";
import CompanySetup from "./components/admin/CompanySetup";
import PostJob from "./components/admin/PostJob";
import AdminJobs from "./components/admin/AdminJobs";
import Applicants from "./components/admin/Applicants";

const CAMPUS = ["Student", "Teacher", "Alumni", "Admin"]; // everyone except recruiters
const guard = (element, roles) => <ProtectedRoute roles={roles}>{element}</ProtectedRoute>;

const router = createBrowserRouter([
  {
    path: "/",
    element: <Layout />,
    children: [
      { index: true, element: <Home /> },

      // public
      { path: "jobs", element: <Jobs /> },
      { path: "description/:id", element: <Description /> },
      { path: "login", element: <Login /> },
      { path: "register", element: <Register /> },
      { path: "verify-otp", element: <VerifyOtp /> },
      { path: "forgot-password", element: <ForgotPassword /> },

      // any logged-in user
      { path: "profile", element: guard(<Profile />, []) },

      // study material
      { path: "materials", element: guard(<Materials />, CAMPUS) },
      { path: "materials/upload", element: guard(<MaterialUpload />, ["Student", "Teacher", "Admin"]) },
      { path: "materials/:id", element: guard(<MaterialView />, CAMPUS) },

      // placement hub
      { path: "placements", element: guard(<Placements />, CAMPUS) },
      { path: "placements/share", element: guard(<PlacementShare />, ["Student", "Alumni"]) },
      { path: "placements/company/:key", element: guard(<PlacementCompany />, CAMPUS) },
      { path: "placements/experience/:id", element: guard(<ExperienceView />, CAMPUS) },

      // mentorship
      { path: "mentors", element: guard(<Mentors />, CAMPUS) },
      { path: "mentorship", element: guard(<Mentorship />, ["Student", "Alumni"]) },

      // administrator
      { path: "admin/dashboard", element: guard(<AdminDashboard />, ["Admin"]) },

      // recruiter dashboard (the original job-portal screens)
      { path: "admin/companies", element: guard(<Companies />) },
      { path: "admin/companies/create", element: guard(<CompanyCreate />) },
      { path: "admin/companies/:id", element: guard(<CompanySetup />) },
      { path: "admin/jobs", element: guard(<AdminJobs />) },
      { path: "admin/jobs/create", element: guard(<PostJob />) },
      { path: "admin/jobs/:id/applicants", element: guard(<Applicants />) },

      { path: "*", element: <p className="max-w-6xl mx-auto px-6 py-16 text-slate">Page not found.</p> },
    ],
  },
]);

function App() {
  return <RouterProvider router={router} />;
}

export default App;
