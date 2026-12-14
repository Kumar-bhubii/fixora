import { Loader2, Search, SlidersHorizontal } from "lucide-react";

const SAMPLE_REPOS = [
  "pallets/flask",
  "tiangolo/fastapi",
  "vitejs/vite",
  "scikit-learn/scikit-learn",
];

export default function RepoInputBar({
  repoUrl,
  setRepoUrl,
  stateFilter,
  setStateFilter,
  maxIssues,
  setMaxIssues,
  duplicateThreshold,
  setDuplicateThreshold,
  loading,
  onSubmit,
}) {
  const handleFormSubmit = (e) => {
    e.preventDefault();
    onSubmit(repoUrl);
  };

  return (
    <section className="rounded-xl border border-slate-800 bg-[#10161F] p-4 sm:p-5">
      <form onSubmit={handleFormSubmit} className="space-y-3">
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={repoUrl}
              onChange={(e) => setRepoUrl(e.target.value)}
              placeholder="Enter public GitHub repo URL or owner/repo (e.g. https://github.com/pallets/flask)"
              className="w-full rounded-lg border border-slate-700/90 bg-[#0B0F14] py-2.5 pr-3 pl-10 text-sm text-slate-100 placeholder-slate-500 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
              aria-label="GitHub Repository URL"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
              className="rounded-lg border border-slate-700/90 bg-[#0B0F14] px-3 py-2.5 text-xs font-medium text-slate-200 outline-none focus:border-indigo-500"
              aria-label="Issue state"
            >
              <option value="open">Open Issues</option>
              <option value="closed">Closed Issues</option>
              <option value="all">All Issues</option>
            </select>

            <select
              value={maxIssues}
              onChange={(e) => setMaxIssues(Number(e.target.value))}
              className="rounded-lg border border-slate-700/90 bg-[#0B0F14] px-3 py-2.5 text-xs font-medium text-slate-200 outline-none focus:border-indigo-500"
              aria-label="Maximum issues to analyze"
            >
              <option value={15}>15 issues</option>
              <option value={30}>30 issues</option>
              <option value={50}>50 issues</option>
              <option value={100}>100 issues</option>
            </select>

            <button
              type="submit"
              disabled={loading || !repoUrl.trim()}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Analyzing...</span>
                </>
              ) : (
                <span>Analyze Issues</span>
              )}
            </button>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-2 pt-0.5 text-xs text-slate-400 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-slate-500">Try public repo:</span>
            {SAMPLE_REPOS.map((sample) => (
              <button
                key={sample}
                type="button"
                disabled={loading}
                onClick={() => {
                  setRepoUrl(sample);
                  onSubmit(sample);
                }}
                className="rounded border border-slate-700/80 bg-slate-800/60 px-2 py-0.5 font-mono text-[11px] text-slate-300 transition hover:border-indigo-500/40 hover:text-indigo-200 disabled:opacity-50"
              >
                {sample}
              </button>
            ))}
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-slate-400">
            <SlidersHorizontal className="h-3.5 w-3.5 text-slate-500" />
            <span>Dup similarity threshold:</span>
            <input
              type="range"
              min="0.25"
              max="0.75"
              step="0.05"
              value={duplicateThreshold}
              onChange={(e) => setDuplicateThreshold(Number(e.target.value))}
              className="h-1.5 w-24 accent-indigo-500"
            />
            <span className="w-10 text-right font-mono text-slate-200">
              {Math.round(duplicateThreshold * 100)}%
            </span>
          </label>
        </div>
      </form>
    </section>
  );
}
