import { ArrowUpDown, Copy, MessageSquare, Search, X } from "lucide-react";
import { CLASS_STYLES, PRIORITY_STYLES } from "../utils/styles";

export default function IssueTable({
  issues,
  totalAnalyzed,
  selectedIssueNumber,
  onSelectIssue,
  searchQuery,
  setSearchQuery,
  classFilter,
  setClassFilter,
  priorityFilter,
  setPriorityFilter,
  onlyDuplicates,
  setOnlyDuplicates,
  sortBy,
  setSortBy,
  onClearFilters,
}) {
  const hasFilters =
    searchQuery.trim() !== "" ||
    classFilter !== "ALL" ||
    priorityFilter !== "ALL" ||
    onlyDuplicates;

  return (
    <div className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-slate-800 bg-[#10161F]">
      {/* Toolbar */}
      <div className="space-y-2.5 border-b border-slate-800 p-3.5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by #number, title, body, or author..."
              className="w-full rounded-lg border border-slate-700/80 bg-[#0B0F14] py-1.5 pr-3 pl-8 text-xs text-slate-200 placeholder-slate-500 outline-none focus:border-indigo-500"
            />
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex items-center gap-1 rounded-lg border border-slate-700/80 bg-[#0B0F14] px-2.5 py-1.5 text-xs text-slate-300">
              <ArrowUpDown className="h-3.5 w-3.5 text-slate-500" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="bg-transparent text-xs text-slate-200 outline-none"
                aria-label="Sort issues"
              >
                <option value="priority" className="bg-[#0B0F14]">
                  Sort: Heuristic Priority
                </option>
                <option value="confidence" className="bg-[#0B0F14]">
                  Sort: ML Confidence
                </option>
                <option value="comments" className="bg-[#0B0F14]">
                  Sort: Comments
                </option>
                <option value="newest" className="bg-[#0B0F14]">
                  Sort: Issue # (Desc)
                </option>
              </select>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-700/80 bg-[#0B0F14] px-2.5 py-1 text-slate-300 hover:border-slate-600">
              <input
                type="checkbox"
                checked={onlyDuplicates}
                onChange={(e) => setOnlyDuplicates(e.target.checked)}
                className="accent-indigo-500"
              />
              <Copy className="h-3 w-3 text-indigo-300" />
              <span>Has potential duplicate</span>
            </label>

            {classFilter !== "ALL" && (
              <span className="inline-flex items-center gap-1 rounded-md border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 text-indigo-200">
                Class: {classFilter}
                <button type="button" onClick={() => setClassFilter("ALL")}>
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
            {priorityFilter !== "ALL" && (
              <span className="inline-flex items-center gap-1 rounded-md border border-orange-500/30 bg-orange-500/10 px-2 py-0.5 text-orange-200">
                Priority: {priorityFilter}
                <button type="button" onClick={() => setPriorityFilter("ALL")}>
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 font-mono text-[11px] text-slate-400">
            <span>
              Showing {issues.length} of {totalAnalyzed}
            </span>
            {hasFilters && (
              <button
                type="button"
                onClick={onClearFilters}
                className="text-indigo-300 hover:underline"
              >
                Clear all
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Issue List */}
      {issues.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
          <p className="text-sm font-medium text-slate-300">No issues match the current filters.</p>
          <p className="mt-1 text-xs text-slate-500">
            Try clearing your search query or category filter.
          </p>
          {hasFilters && (
            <button
              type="button"
              onClick={onClearFilters}
              className="mt-3 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
            >
              Reset filters
            </button>
          )}
        </div>
      ) : (
        <div className="max-h-[680px] divide-y divide-slate-800/80 overflow-y-auto">
          {issues.map((issue) => {
            const isSelected = issue.issue_number === selectedIssueNumber;
            const clsStyle = CLASS_STYLES[issue.classification.predicted_label] || CLASS_STYLES.Bug;
            const priStyle =
              PRIORITY_STYLES[issue.priority_estimate.level] || PRIORITY_STYLES.Low;
            const dupCount = issue.potential_duplicates.length;

            return (
              <button
                key={issue.issue_number}
                type="button"
                onClick={() => onSelectIssue(issue.issue_number)}
                className={`block w-full px-4 py-3 text-left transition ${
                  isSelected
                    ? "border-l-2 border-l-indigo-400 bg-indigo-500/10"
                    : "border-l-2 border-l-transparent hover:bg-slate-800/40"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-xs text-slate-500">
                        #{issue.issue_number}
                      </span>
                      <span
                        className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[11px] font-medium ${clsStyle.badge}`}
                      >
                        {issue.classification.predicted_label}
                        <span className="ml-1 font-mono opacity-80">
                          {Math.round(issue.classification.confidence * 100)}%
                        </span>
                      </span>
                      <span
                        className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[11px] font-medium ${priStyle.badge}`}
                        title="Heuristic priority estimate"
                      >
                        {issue.priority_estimate.level}
                      </span>
                      {dupCount > 0 && (
                        <span className="inline-flex items-center gap-1 rounded border border-indigo-500/30 bg-indigo-500/15 px-1.5 py-0.5 font-mono text-[10px] text-indigo-200">
                          <Copy className="h-2.5 w-2.5" />
                          {dupCount} potential dup{dupCount > 1 ? "s" : ""}
                        </span>
                      )}
                    </div>

                    <h3 className="mt-1.5 line-clamp-2 text-sm font-medium text-slate-100">
                      {issue.title}
                    </h3>

                    {issue.body_preview && (
                      <p className="mt-1 line-clamp-1 text-xs text-slate-400">
                        {issue.body_preview}
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 flex-col items-end gap-1.5 font-mono text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <MessageSquare className="h-3 w-3" />
                      {issue.comments_count}
                    </span>
                    <span className="text-[10px] text-slate-600">{issue.author}</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
