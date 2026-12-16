import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Copy,
  ExternalLink,
  FolderGit2,
  GitBranch,
  Loader2,
  Sparkles,
  Star,
} from "lucide-react";
import AnimatedCounter from "../components/AnimatedCounter";
import { useTriage } from "../context/TriageContext";
import { CLASS_ORDER, CLASS_STYLES, PRIORITY_ORDER, PRIORITY_STYLES } from "../utils/styles";

const QUICK_REPOS = ["pallets/flask", "pytest-dev/pytest", "tiangolo/fastapi", "vitejs/vite"];

export default function DashboardPage() {
  const {
    triageData,
    loading,
    error,
    clearError,
    backendColdStart,
    repoUrl,
    setRepoUrl,
    analyzeRepo,
    setSelectedIssueNumber,
  } = useTriage();
  const navigate = useNavigate();

  const handleQuickAnalyze = async (target) => {
    await analyzeRepo(target);
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-[1380px] space-y-6 px-4 py-8 sm:px-6">
        <div className="flex items-center gap-3 rounded-2xl border border-violet-500/30 bg-violet-500/10 p-5">
          <Loader2 className="h-5 w-5 animate-spin text-violet-300" />
          <div>
            <h1 className="text-sm font-semibold text-white">Loading Live Repository Insights...</h1>
            <p className="text-xs text-slate-300">
              Fetching public issues, filtering pull requests, and running Scikit-learn predictions.
            </p>
            {backendColdStart && (
              <p className="mt-1 text-xs text-amber-300">
                The Render backend is waking up from idle (cold starts can take 30–60 seconds).
              </p>
            )}
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-2xl border border-slate-800 bg-[#0D121C]"
            />
          ))}
        </div>
      </div>
    );
  }

  if (!triageData) {
    return (
      <div className="mx-auto max-w-[1380px] space-y-6 px-4 py-10 sm:px-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <span className="font-mono text-xs font-semibold tracking-wider text-cyan-400 uppercase">
              Repository Dashboard
            </span>
            <h1 className="mt-1 text-2xl font-bold text-white sm:text-3xl">
              Live Triage Overview &amp; Statistics
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Fixora never displays fake numbers. Analyze any public repository below to populate
              real charts and activity.
            </p>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/35 bg-rose-500/10 p-4 text-xs text-rose-200"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-rose-400" />
              <span>{error}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleQuickAnalyze(repoUrl)}
                className="rounded border border-rose-400/40 bg-rose-500/20 px-2.5 py-1 text-rose-100 hover:bg-rose-500/30"
              >
                Retry
              </button>
              <button
                type="button"
                onClick={clearError}
                className="rounded border border-slate-700 bg-slate-900 px-2.5 py-1 text-slate-200"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        <div className="gradient-border-card rounded-2xl p-6 sm:p-8">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-violet-500/30 bg-violet-500/15 text-violet-200">
              <FolderGit2 className="h-5 w-5" />
            </div>
            <div className="flex-1 space-y-4">
              <div>
                <h2 className="text-base font-semibold text-white">
                  Connect a public GitHub repository to view live metrics
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  Enter any public repository URL or choose a sample project to compute real issue
                  classifications, priority estimates, and duplicate clusters.
                </p>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleQuickAnalyze(repoUrl);
                }}
                className="flex flex-col gap-2.5 sm:flex-row"
              >
                <input
                  type="text"
                  value={repoUrl}
                  onChange={(e) => setRepoUrl(e.target.value)}
                  placeholder="https://github.com/owner/repo or owner/repo"
                  className="flex-1 rounded-xl border border-slate-700 bg-[#07090E] px-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-violet-500"
                />
                <button
                  type="submit"
                  disabled={!repoUrl.trim()}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
                >
                  <span>Analyze Repository</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-slate-500">Quick-load real data:</span>
                {QUICK_REPOS.map((repo) => (
                  <button
                    key={repo}
                    type="button"
                    onClick={() => handleQuickAnalyze(repo)}
                    className="rounded-lg border border-slate-700/80 bg-slate-900 px-2.5 py-1 font-mono text-[11px] text-slate-300 transition hover:border-violet-500/50 hover:text-white"
                  >
                    {repo}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const { repository, summary, issues, duplicate_clusters, rate_limit_remaining } = triageData;
  const total = Math.max(1, summary.total_issues_analyzed);
  const avgConfidence =
    issues.length > 0
      ? (issues.reduce((acc, item) => acc + item.classification.confidence, 0) / issues.length) *
        100
      : 0;

  const topAttentionIssues = [...issues]
    .sort(
      (a, b) =>
        b.priority_estimate.score - a.priority_estimate.score ||
        b.classification.confidence - a.classification.confidence
    )
    .slice(0, 6);

  return (
    <div className="mx-auto max-w-[1380px] space-y-6 px-4 py-8 sm:px-6">
      {/* Header Row */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <span className="font-mono text-xs font-semibold tracking-wider text-cyan-400 uppercase">
            Live Repository Dashboard
          </span>
          <div className="mt-1 flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold text-white">{repository.full_name}</h1>
            <a
              href={repository.html_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-slate-300 hover:text-white"
            >
              <span>GitHub</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
          {repository.description && (
            <p className="mt-1 max-w-2xl text-xs text-slate-400">{repository.description}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/analyze"
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:brightness-110"
          >
            <span>Open Issue Inspector</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <button
            type="button"
            onClick={() => analyzeRepo(repository.full_name)}
            className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
          >
            Refresh Data
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="gradient-border-card rounded-2xl p-5">
          <div className="text-xs text-slate-400">Issues Processed</div>
          <div className="mt-2 font-mono text-3xl font-bold text-white">
            <AnimatedCounter value={summary.total_issues_analyzed} />
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {summary.pull_requests_filtered} pull request(s) excluded
          </div>
        </div>

        <div className="gradient-border-card rounded-2xl p-5">
          <div className="text-xs text-slate-400">Average ML Confidence</div>
          <div className="mt-2 font-mono text-3xl font-bold text-cyan-300">
            <AnimatedCounter value={avgConfidence} decimals={1} suffix="%" />
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            Scikit-learn TF-IDF + Logistic Regression
          </div>
        </div>

        <div className="gradient-border-card rounded-2xl p-5">
          <div className="text-xs text-slate-400">Potential Duplicates</div>
          <div className="mt-2 font-mono text-3xl font-bold text-violet-300">
            <AnimatedCounter value={summary.issues_with_potential_duplicates} />
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            Across {summary.duplicate_clusters_count} potential cluster(s)
          </div>
        </div>

        <div className="gradient-border-card rounded-2xl p-5">
          <div className="text-xs text-slate-400">Repository Profile</div>
          <div className="mt-2 flex items-center gap-3 font-mono text-xl font-bold text-amber-300">
            <span className="inline-flex items-center gap-1">
              <Star className="h-4 w-4 fill-amber-400/20" />
              <AnimatedCounter value={repository.stars} />
            </span>
          </div>
          <div className="mt-2 flex items-center gap-3 text-[11px] text-slate-400">
            <span>{repository.language || "Multi-language"}</span>
            <span className="inline-flex items-center gap-1">
              <GitBranch className="h-3 w-3" /> {repository.default_branch}
            </span>
            {rate_limit_remaining !== null && rate_limit_remaining !== undefined && (
              <span>Quota: {rate_limit_remaining}</span>
            )}
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Categories Chart */}
        <div className="rounded-2xl border border-slate-800 bg-[#0D121C] p-5">
          <h2 className="text-sm font-semibold text-white">Issue Category Distribution</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Predicted automatically from issue titles and descriptions
          </p>
          <div className="mt-5 space-y-4">
            {CLASS_ORDER.map((cls) => {
              const count = summary.by_class[cls] || 0;
              const pct = Math.round((count / total) * 100);
              const style = CLASS_STYLES[cls];
              return (
                <div key={cls} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 font-medium text-slate-200">
                      <span className={`h-2.5 w-2.5 rounded-full ${style.dot}`} />
                      {cls}
                    </span>
                    <span className="font-mono text-slate-300">
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800/90">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.6, ease: "easeOut" }}
                      className={`h-full rounded-full ${style.bar}`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Priority Distribution Chart */}
        <div className="rounded-2xl border border-slate-800 bg-[#0D121C] p-5">
          <h2 className="text-sm font-semibold text-white">
            Priority Distribution (Heuristic Estimate)
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Transparent rule-based urgency score—not a verified severity label
          </p>
          <div className="mt-5 space-y-4">
            {PRIORITY_ORDER.map((lvl) => {
              const count = summary.by_priority[lvl] || 0;
              const pct = Math.round((count / total) * 100);
              const style = PRIORITY_STYLES[lvl];
              return (
                <div key={lvl} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 font-medium text-slate-200">
                      <span className={`h-2.5 w-2.5 rounded-full ${style.dot}`} />
                      {lvl}
                    </span>
                    <span className="font-mono text-slate-300">
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800/90">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.6, ease: "easeOut" }}
                      className={`h-full rounded-full ${style.bar}`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Recent / High-Priority Activity */}
      <div className="rounded-2xl border border-slate-800 bg-[#0D121C] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Activity className="h-4 w-4 text-violet-400" />
              <span>Priority Triage Queue Highlights</span>
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Click any issue to inspect its full ML explanation and generate a maintainer brief
            </p>
          </div>
          {duplicate_clusters.length > 0 && (
            <Link
              to="/analyze?tab=clusters"
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 text-xs font-medium text-cyan-200 hover:bg-cyan-500/20"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>{duplicate_clusters.length} Duplicate Cluster(s)</span>
            </Link>
          )}
        </div>

        {topAttentionIssues.length === 0 ? (
          <div className="mt-6 space-y-2 text-center">
            <p className="text-xs text-slate-400">
              No matching issues were found in {repository.full_name} ({summary.pull_requests_filtered}{" "}
              pull request(s) filtered).
            </p>
            <Link
              to="/analyze"
              className="inline-flex items-center gap-1 text-xs font-medium text-violet-300 hover:underline"
            >
              <span>Adjust state filter in Issue Inspector</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-slate-800/80">
            {topAttentionIssues.map((issue) => {
              const clsStyle = CLASS_STYLES[issue.classification.predicted_label] || CLASS_STYLES.Bug;
              const priStyle =
                PRIORITY_STYLES[issue.priority_estimate.level] || PRIORITY_STYLES.Low;
              return (
                <button
                  key={issue.issue_number}
                  type="button"
                  onClick={() => {
                    setSelectedIssueNumber(issue.issue_number);
                    navigate(`/analyze?issue=${issue.issue_number}`);
                  }}
                  className="flex w-full flex-col justify-between gap-2 py-3 text-left transition hover:bg-slate-800/30 sm:flex-row sm:items-center sm:px-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-slate-500">
                        #{issue.issue_number}
                      </span>
                      <span
                        className={`rounded border px-2 py-0.5 text-[11px] font-medium ${clsStyle.badge}`}
                      >
                        {issue.classification.predicted_label} (
                        {Math.round(issue.classification.confidence * 100)}%)
                      </span>
                      <span
                        className={`rounded border px-2 py-0.5 text-[11px] font-medium ${priStyle.badge}`}
                      >
                        {issue.priority_estimate.level}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-sm font-medium text-slate-100">
                      {issue.title}
                    </p>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-violet-300">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Inspect</span>
                    <ArrowRight className="h-3 w-3" />
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
