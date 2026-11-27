import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useSelector } from "react-redux";
import { Search } from "lucide-react";
import useApi from "../../hooks/useApi";
import Pagination from "../../components/ui/Pagination";
import { UploaderBadge, Tag } from "../../components/ui/Badges";
import { EmptyState, ErrorNote, Loading, PageHeader } from "../../components/ui/Feedback";
import { btnPrimary } from "../../components/ui/styles";
import { MATERIAL_API_ENDPOINT } from "../../utils/data";
import { BRANCHES, YEARS, branchLabel } from "../../utils/constants";
import { formatDate, formatSize } from "../../utils/format";

const chip = (active) =>
  `px-3 py-1.5 text-sm rounded-md border transition-colors ${
    active ? "bg-ink text-paper border-ink" : "border-line text-ink hover:bg-line/20"
  }`;

const Materials = () => {
  const { user } = useSelector((store) => store.auth);
  const [params, setParams] = useSearchParams();
  const [text, setText] = useState(params.get("q") || "");

  const year = params.get("year") || "";
  const branch = params.get("branch") || "";
  const subject = params.get("subject") || "";
  const uploaderRole = params.get("uploaderRole") || "";
  const sort = params.get("sort") || "latest";
  const q = params.get("q") || "";
  const page = Number(params.get("page") || 1);

  // First visit: open the page on the student's own year and branch.
  useEffect(() => {
    if (user?.role === "Student" && params.size === 0 && user.currentYear && user.branch) {
      setParams({ year: String(user.currentYear), branch: user.branch }, { replace: true });
    }
    // only on first load
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setParam = (changes) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)));
    if (!("page" in changes)) next.delete("page");
    setParams(next);
  };

  const listParams = { year, branch, subject, uploaderRole, q, page, sort: q ? undefined : sort };
  Object.keys(listParams).forEach((k) => (listParams[k] === "" || listParams[k] === undefined) && delete listParams[k]);

  const list = useApi(MATERIAL_API_ENDPOINT, listParams);
  const subjects = useApi(`${MATERIAL_API_ENDPOINT}/subjects`, { year, branch });
  const summary = useApi(`${MATERIAL_API_ENDPOINT}/summary`);

  // How many materials a year has, given the selected branch ("Common" notes belong to every branch)
  const matchesBranch = (b) => !branch || b === branch || b === "Common";
  const yearCount = (y) => (summary.data?.counts || []).filter((c) => c.year === y && matchesBranch(c.branch)).reduce((a, c) => a + c.count, 0);

  const canUpload = ["Student", "Teacher", "Admin"].includes(user?.role);
  const hasFilters = year || branch || subject || uploaderRole || q;

  const submitSearch = (e) => {
    e.preventDefault();
    setParam({ q: text.trim() });
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-10">
      <PageHeader title="Study material" subtitle="Notes by year, branch and subject. Search also looks inside the PDFs.">
        {canUpload && (
          <Link to="/materials/upload" className={btnPrimary}>
            Upload notes
          </Link>
        )}
      </PageHeader>

      <form onSubmit={submitSearch} className="mt-6 flex border border-line rounded-md overflow-hidden max-w-xl">
        <div className="flex items-center gap-2 flex-1 px-4">
          <Search size={18} className="text-slate" />
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Search notes, subjects, or words inside PDFs"
            className="w-full py-3 outline-none bg-transparent text-ink placeholder:text-slate"
          />
        </div>
        <button className="px-6 bg-signal text-white font-medium">Search</button>
      </form>

      <div className="mt-6 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-slate w-16">Year</span>
          <button className={chip(!year)} onClick={() => setParam({ year: "" })}>
            All
          </button>
          {YEARS.map((y) => (
            <button key={y} className={chip(year === String(y))} onClick={() => setParam({ year: String(y) })}>
              Year {y} <span className="opacity-60">({yearCount(y)})</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-slate w-16">Branch</span>
          <button className={chip(!branch)} onClick={() => setParam({ branch: "" })}>
            All
          </button>
          {BRANCHES.map((b) => (
            <button key={b} className={chip(branch === b)} onClick={() => setParam({ branch: b })}>
              {branchLabel(b)}
            </button>
          ))}
        </div>
        {subjects.data?.subjects?.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-slate w-16">Subject</span>
            <button className={chip(!subject)} onClick={() => setParam({ subject: "" })}>
              All
            </button>
            {subjects.data.subjects.map((s) => (
              <button key={s.key} className={chip(subject === s.key)} onClick={() => setParam({ subject: s.key })}>
                {s.subject} <span className="opacity-60">({s.count})</span>
              </button>
            ))}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-4 pt-1 text-sm">
          <label className="flex items-center gap-2 text-slate">
            From
            <select value={uploaderRole} onChange={(e) => setParam({ uploaderRole: e.target.value })} className="border border-line rounded-md px-2 py-1 bg-transparent text-ink">
              <option value="">Everyone</option>
              <option value="Teacher">Teachers (official)</option>
              <option value="Student">Students</option>
            </select>
          </label>
          {!q && (
            <label className="flex items-center gap-2 text-slate">
              Sort by
              <select value={sort} onChange={(e) => setParam({ sort: e.target.value })} className="border border-line rounded-md px-2 py-1 bg-transparent text-ink">
                <option value="latest">Newest</option>
                <option value="popular">Most viewed</option>
                <option value="title">Title</option>
              </select>
            </label>
          )}
          {hasFilters && (
            <button
              className="text-signal hover:underline"
              onClick={() => {
                setText("");
                setParams({});
              }}
            >
              Clear all filters
            </button>
          )}
        </div>
      </div>

      <div className="mt-8">
        {list.loading ? (
          <Loading />
        ) : list.error ? (
          <ErrorNote message={list.error} />
        ) : list.data?.materials?.length > 0 ? (
          <>
            <p className="text-sm text-slate pb-2">
              {list.data.total} {list.data.total === 1 ? "result" : "results"}
              {q && <> for "{q}", best match first</>}
            </p>
            {list.data.materials.map((m) => (
              <Link key={m._id} to={`/materials/${m._id}`} className="block py-4 border-b border-line hover:bg-line/20 -mx-2 px-2 rounded-md transition-colors">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-medium text-ink">{m.title}</h3>
                    <p className="text-sm text-slate mt-0.5">
                      {m.subject}, year {m.year}, {branchLabel(m.branch)}
                    </p>
                  </div>
                  <UploaderBadge role={m.uploaderRole} />
                </div>
                {m.snippet && (
                  <p className="mt-2 text-sm text-ink/80 border-l-2 border-signal pl-3">
                    {m.snippet}
                  </p>
                )}
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate">
                  <span>{m.uploadedBy?.fullname}</span>
                  <span>{formatDate(m.createdAt)}</span>
                  <span>{formatSize(m.fileSize)}</span>
                  <span>{m.views} views</span>
                  {m.matchedIn?.includes("pdf") && <Tag>Matched inside the PDF</Tag>}
                </div>
              </Link>
            ))}
            <Pagination page={list.data.page} pages={list.data.pages} onChange={(p) => setParam({ page: String(p) })} />
          </>
        ) : (
          <EmptyState
            title="No material found"
            text={hasFilters ? "Try removing a filter or searching for a different word." : "Nothing has been uploaded yet. Be the first to share your notes."}
            actionTo={canUpload ? "/materials/upload" : undefined}
            actionLabel="Upload notes"
          />
        )}
      </div>
    </div>
  );
};

export default Materials;
