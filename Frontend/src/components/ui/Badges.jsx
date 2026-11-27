import { initials } from "../../utils/format";

const base = "inline-block text-xs font-medium px-2 py-0.5 rounded-md";

export const Tag = ({ children }) => <span className={`${base} bg-line/40 text-slate`}>{children}</span>;

// "Official" for teacher uploads, plain label for students
export const UploaderBadge = ({ role }) =>
  role === "Teacher" || role === "Admin" ? (
    <span className={`${base} bg-signal/15 text-signal`}>Official</span>
  ) : (
    <span className={`${base} bg-line/40 text-slate`}>Student notes</span>
  );

export const StatusBadge = ({ status }) => {
  const tone =
    status === "accepted" || status === "Selected"
      ? "bg-signal/15 text-signal"
      : status === "rejected" || status === "declined" || status === "Rejected"
        ? "bg-flag/15 text-flag"
        : "bg-line/40 text-slate";
  return <span className={`${base} ${tone}`}>{status}</span>;
};

export const Avatar = ({ user, size = 40 }) =>
  user?.profile?.profilePhoto ? (
    <img src={user.profile.profilePhoto} alt="" style={{ width: size, height: size }} className="rounded-full object-cover border border-line" />
  ) : (
    <span
      style={{ width: size, height: size }}
      className="rounded-full bg-line/50 text-ink text-xs font-medium flex items-center justify-center shrink-0"
    >
      {initials(user?.fullname)}
    </span>
  );
