import { Link } from "react-router-dom";

export const Loading = ({ label = "Loading..." }) => <p className="text-slate text-sm py-6">{label}</p>;

export const ErrorNote = ({ message }) =>
  message ? <p className="text-flag text-sm py-4">{message}</p> : null;

export const EmptyState = ({ title, text, actionTo, actionLabel }) => (
  <div className="py-10 border-t border-line">
    <p className="font-medium text-ink">{title}</p>
    {text && <p className="text-sm text-slate mt-1 max-w-md">{text}</p>}
    {actionTo && (
      <Link to={actionTo} className="inline-block mt-3 text-sm text-signal font-medium hover:underline">
        {actionLabel}
      </Link>
    )}
  </div>
);

export const PageHeader = ({ title, subtitle, children }) => (
  <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-line">
    <div>
      <h1 className="font-display text-2xl font-bold text-ink">{title}</h1>
      {subtitle && <p className="mt-1 text-sm text-slate max-w-xl">{subtitle}</p>}
    </div>
    <div className="flex items-center gap-2">{children}</div>
  </div>
);
