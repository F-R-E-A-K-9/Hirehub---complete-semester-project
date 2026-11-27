import { btnGhost } from "./styles";

const Pagination = ({ page, pages, onChange }) => {
  if (!pages || pages <= 1) return null;
  return (
    <div className="flex items-center justify-between pt-6">
      <button className={btnGhost} disabled={page <= 1} onClick={() => onChange(page - 1)}>
        Previous
      </button>
      <span className="text-sm text-slate">
        Page {page} of {pages}
      </span>
      <button className={btnGhost} disabled={page >= pages} onClick={() => onChange(page + 1)}>
        Next
      </button>
    </div>
  );
};

export default Pagination;
