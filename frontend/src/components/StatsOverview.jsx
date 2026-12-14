import { Copy, ExternalLink, Filter, GitBranch, Star } from "lucide-react";
import { CLASS_ORDER, CLASS_STYLES, PRIORITY_ORDER, PRIORITY_STYLES } from "../utils/styles";

export default function StatsOverview({
  repository,
  summary,
  rateLimitRemaining,
  classFilter,
  setClassFilter,
  priorityFilter,
  setPriorityFilter,
  onOpenDuplicatesTab,
}) {
  const total = Math.max(1, summary.total_issues_analyzed);

  return (
    <section className="space-y-3">
      {/* Repository Metadata Strip */}
      <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-800 bg-[#10161F] px-4 py-3.5 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={repository.html_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 font-mono text-sm font-semibold text-slate-100 hover:text-indigo-300"
            >
              <span>{repository.full_name}</span>
              <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
            </a>
            {repository.language && (
              <span className="rounded border border-slate-700 bg-slate-800/80 px-2 py-0.5 font-mono text-[11px] text-slate-300">
                {repository.language}
              </span>
            )}
            <span className="inline-flex items-center gap-1 font-mono text-xs text-amber-300">
              <Star className="h-3.5 w-3.5 fill-amber-400/20" />
              {repository.stars.toLocaleString()}
            </span>
          </div>
          {repository.description && (
            <p className="line-clamp-1 text-xs text-slate-400">{repository.description}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 font-mono text-xs text-slate-400">
          <span>
            Analyzed: <strong className="text-slate-100">{summary.total_issues_analyzed}</strong>
          </span>
          <span title="Pull requests returned by GitHub's /issues endpoint were excluded">
            PRs filtered: <strong className="text-slate-200">{summary.pull_requests_filtered}</strong>
          </span>
          <span className="inline-flex items-center gap-1">
            <GitBranch className="h-3.5 w-3.5 text-slate-500" />
            {repository.default_branch}
          </span>
          {rateLimitRemaining !== null && rateLimitRemaining !== undefined && (
            <span title="Remaining GitHub API requests in current window">
              API quota: <strong className="text-slate-200">{rateLimitRemaining}</strong>
            </span>
          )}
        </div>
      </div>

      {/* Analytics Cards */}
      <div className="grid gap-3 lg:grid-cols-3">
        {/* Issue Classification Breakdown */}
        <div className="min-w-0 rounded-xl border border-slate-800 bg-[#10161F] p-4">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-xs font-semibold tracking-wider text-slate-300 uppercase">
                ML Issue Classification
              </h2>
              <p className="text-[11px] text-slate-500">Click any category to filter queue</p>
            </div>
            {classFilter !== "ALL" && (
              <button
                type="button"
                onClick={() => setClassFilter("ALL")}
                className="inline-flex items-center gap-1 text-[11px] text-indigo-300 hover:underline"
              >
                <Filter className="h-3 w-3" /> Reset
              </button>
            )}
          </div>
          <div className="space-y-2.5">
            {CLASS_ORDER.map((cls) => {
              const count = summary.by_class[cls] || 0;
              const pct = Math.round((count / total) * 100);
              const style = CLASS_STYLES[cls];
              const active = classFilter === cls;
              return (
                <button
                  key={cls}
                  type="button"
                  onClick={() => setClassFilter(active ? "ALL" : cls)}
                  className={`block w-full rounded-md px-1.5 py-1 text-left transition ${
                    active ? "bg-slate-800/90 ring-1 ring-indigo-500/40" : "hover:bg-slate-800/50"
                  }`}
                >
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 text-slate-200">
                      <span className={`h-2 w-2 rounded-full ${style.dot}`} />
                      {cls}
                    </span>
                    <span className="font-mono text-slate-300">
                      {count} <span className="text-slate-500">({pct}%)</span>
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className={`h-full rounded-full ${style.bar}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Heuristic Priority Breakdown */}
        <div className="min-w-0 rounded-xl border border-slate-800 bg-[#10161F] p-4">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-xs font-semibold tracking-wider text-slate-300 uppercase">
                Priority Estimate (Heuristic)
              </h2>
              <p className="text-[11px] text-slate-500">
                Rule-based estimate, not verified severity
              </p>
            </div>
            {priorityFilter !== "ALL" && (
              <button
                type="button"
                onClick={() => setPriorityFilter("ALL")}
                className="inline-flex items-center gap-1 text-[11px] text-indigo-300 hover:underline"
              >
                <Filter className="h-3 w-3" /> Reset
              </button>
            )}
          </div>
          <div className="space-y-2.5">
            {PRIORITY_ORDER.map((lvl) => {
              const count = summary.by_priority[lvl] || 0;
              const pct = Math.round((count / total) * 100);
              const style = PRIORITY_STYLES[lvl];
              const active = priorityFilter === lvl;
              return (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setPriorityFilter(active ? "ALL" : lvl)}
                  className={`block w-full rounded-md px-1.5 py-1 text-left transition ${
                    active ? "bg-slate-800/90 ring-1 ring-indigo-500/40" : "hover:bg-slate-800/50"
                  }`}
                >
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 text-slate-200">
                      <span className={`h-2 w-2 rounded-full ${style.dot}`} />
                      {lvl}
                    </span>
                    <span className="font-mono text-slate-300">
                      {count} <span className="text-slate-500">({pct}%)</span>
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className={`h-full rounded-full ${style.bar}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Potential Duplicates Summary */}
        <div className="flex min-w-0 flex-col justify-between rounded-xl border border-slate-800 bg-[#10161F] p-4">
          <div>
            <h2 className="text-xs font-semibold tracking-wider text-slate-300 uppercase">
              Potential Duplicate Detection
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Pairwise TF-IDF cosine similarity (self-matches excluded)
            </p>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-slate-800 bg-[#0B0F14] p-3">
                <div className="font-mono text-2xl font-semibold text-slate-100">
                  {summary.issues_with_potential_duplicates}
                </div>
                <div className="mt-1 text-[11px] text-slate-400">
                  Issues with potential match
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#0B0F14] p-3">
                <div className="font-mono text-2xl font-semibold text-indigo-300">
                  {summary.duplicate_clusters_count}
                </div>
                <div className="mt-1 text-[11px] text-slate-400">Potential clusters</div>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenDuplicatesTab}
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-indigo-500/40 hover:bg-slate-800"
          >
            <Copy className="h-3.5 w-3.5 text-indigo-300" />
            <span>
              {summary.duplicate_clusters_count > 0
                ? `Inspect ${summary.duplicate_clusters_count} Potential Cluster(s)`
                : "View Potential Duplicate Clusters"}
            </span>
          </button>
        </div>
      </div>
    </section>
  );
}
