import { useState } from "react";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import axios from "axios";
import { toast } from "sonner";
import useGetAppliedJobs from "../hooks/useGetAppliedJobs";
import useApi from "../hooks/useApi";
import EditProfileModal from "../components/jobs/EditProfileModal";
import { Avatar, StatusBadge, Tag } from "../components/ui/Badges";
import { Loading } from "../components/ui/Feedback";
import { btnGhost, linkClass } from "../components/ui/styles";
import { MATERIAL_API_ENDPOINT } from "../utils/data";
import { branchLabel } from "../utils/constants";
import { errorMessage } from "../utils/format";

const AppliedJobs = () => {
  const { loading } = useGetAppliedJobs();
  const { allAppliedJobs } = useSelector((store) => store.job);

  return (
    <section className="mt-10">
      <h2 className="font-display text-lg font-bold text-ink mb-2">Applied jobs</h2>
      {loading ? (
        <Loading />
      ) : allAppliedJobs?.length > 0 ? (
        allAppliedJobs.map((application) => (
          <div key={application._id} className="flex items-center justify-between py-4 border-b border-line">
            <div>
              <h3 className="font-medium text-ink">{application.job?.title}</h3>
              <p className="text-sm text-slate mt-0.5">{application.job?.company?.name}</p>
            </div>
            <StatusBadge status={application.status} />
          </div>
        ))
      ) : (
        <p className="text-slate text-sm">You haven't applied to any jobs yet.</p>
      )}
    </section>
  );
};

const MyUploads = () => {
  const { data, loading, reload } = useApi(`${MATERIAL_API_ENDPOINT}/mine`);

  const remove = async (id) => {
    if (!window.confirm("Remove this material?")) return;
    try {
      await axios.delete(`${MATERIAL_API_ENDPOINT}/${id}`);
      toast.success("Material removed");
      reload();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <section className="mt-10">
      <div className="flex items-center justify-between mb-2">
        <h2 className="font-display text-lg font-bold text-ink">My uploads</h2>
        <Link to="/materials/upload" className={`text-sm ${linkClass}`}>
          Upload notes
        </Link>
      </div>
      {loading ? (
        <Loading />
      ) : data?.materials?.length > 0 ? (
        data.materials.map((m) => (
          <div key={m._id} className="flex items-center justify-between gap-4 py-4 border-b border-line">
            <div className="min-w-0">
              <Link to={`/materials/${m._id}`} className="font-medium text-ink hover:text-signal truncate block">
                {m.title}
              </Link>
              <p className="text-sm text-slate mt-0.5">
                {m.subject}, year {m.year}, {branchLabel(m.branch)}, {m.views} views
              </p>
            </div>
            <button onClick={() => remove(m._id)} className="text-sm text-slate hover:text-flag shrink-0">
              Remove
            </button>
          </div>
        ))
      ) : (
        <p className="text-slate text-sm">You haven't uploaded anything yet.</p>
      )}
    </section>
  );
};

const Profile = () => {
  const { user } = useSelector((store) => store.auth);
  const [modalOpen, setModalOpen] = useState(false);
  const role = user?.role;
  const canUpload = ["Student", "Teacher", "Admin"].includes(role);

  const facts = [
    user?.branch && branchLabel(user.branch),
    role === "Student" && user?.currentYear && `Year ${user.currentYear}`,
    role === "Alumni" && user?.batchYear && `Batch of ${user.batchYear}`,
    role === "Alumni" && user?.currentCompany && `${user.currentRole} at ${user.currentCompany}`,
  ].filter(Boolean);

  return (
    <div className="max-w-3xl mx-auto px-6 py-10">
      <div className="flex items-start justify-between gap-4 border-b border-line pb-6">
        <div className="flex gap-4">
          <Avatar user={user} size={56} />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-2xl font-bold text-ink">{user?.fullname}</h1>
              <Tag>{role}</Tag>
            </div>
            <p className="mt-1 text-slate text-sm">{user?.email}</p>
            <p className="text-slate text-sm">{user?.phoneNumber}</p>
            {facts.length > 0 && <p className="mt-2 text-sm text-ink">{facts.join(", ")}</p>}
            {user?.profile?.bio && <p className="mt-3 text-ink text-sm max-w-md">{user.profile.bio}</p>}
          </div>
        </div>
        <button onClick={() => setModalOpen(true)} className={btnGhost}>
          Edit profile
        </button>
      </div>

      {user?.isApproved === false && (
        <p className="mt-6 text-sm text-ink border border-line rounded-md px-4 py-3">
          Your account is waiting for admin approval. You can browse for now.
        </p>
      )}

      {user?.profile?.skills?.length > 0 && (
        <div className="mt-6">
          <h2 className="text-sm font-medium text-ink">Skills</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            {user.profile.skills.map((skill) => (
              <Tag key={skill}>{skill}</Tag>
            ))}
          </div>
        </div>
      )}

      {user?.profile?.resume && (
        <a href={user.profile.resume} target="_blank" rel="noreferrer" className={`mt-4 inline-block text-sm ${linkClass}`}>
          View resume
        </a>
      )}

      {role === "Student" && <AppliedJobs />}
      {canUpload && <MyUploads />}

      {role === "Alumni" && (
        <p className="mt-10 text-sm text-slate">
          Mentorship requests from students appear under{" "}
          <Link to="/mentorship" className={linkClass}>
            Mentorship
          </Link>
          .
        </p>
      )}
      {role === "Recruiter" && (
        <p className="mt-10 text-sm text-slate">
          Manage your companies and jobs from the{" "}
          <Link to="/admin/companies" className={linkClass}>
            dashboard
          </Link>
          .
        </p>
      )}

      {/* The modal is re-created every time it opens, so its fields always start from the saved profile */}
      {modalOpen && <EditProfileModal open onClose={() => setModalOpen(false)} />}
    </div>
  );
};

export default Profile;
