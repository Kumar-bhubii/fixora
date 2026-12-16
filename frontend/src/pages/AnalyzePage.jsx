import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AlertCircle, CheckCircle2, Copy, FolderGit2, Layers, Loader2 } from "lucide-react";
import DuplicateClusters from "../components/DuplicateClusters";
import IssueDetailPanel from "../components/IssueDetailPanel";
import IssueTable from "../components/IssueTable";
import RepoInputBar from "../components/RepoInputBar";
import StatsOverview from "../components/StatsOverview";
import { useTriage } from "../context/TriageContext";

export default function AnalyzePage() {
  const {
    repoUrl,
    setRepoUrl,
    stateFilter,
    setStateFilter,
    maxIssues,
    setMaxIssues,
    duplicateThreshold,
    setDuplicateThreshold,
    loading,
    error,
    clearError,
    backendColdStart,
    triageData,
    selectedIssueNumber,
    setSelectedIssueNumber,
    analyzeRepo,
    recommendations,
    recLoading,
    recError,
    setRecError,
    generateRecommendation,
  } = useTriage();

  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get("tab") === "clusters" ? "clusters" : "queue";
  const [activeTab, setActiveTab] = useState(initialTab);
  const [searchQuery, setSearchQuery] = useState("");
  const [classFilter, setClassFilter] = useState("ALL");
  const [priorityFilter, setPriorityFilter] = useState("ALL");
  const [onlyDuplicates, setOnlyDuplicates] = useState(false);
  const [sortBy, setSortBy] = useState("priority");

  useEffect(() => {
    const tabParam = searchParams.get("tab");
    if (tabParam === "clusters" || tabParam === "queue") {
      setActiveTab(tabParam);
    }
    const issueParam = Number(searchParams.get("issue"));
    if (issueParam && triageData?.issues?.some((i) => i.issue_number === issueParam)) {
      setSelectedIssueNumber(issueParam);
    }
  }, [searchParams, triageData, setSelectedIssueNumber]);

  const handleAnalyzeRepo = async (targetUrl = repoUrl, overrideState = stateFilter) => {
    setActiveTab("queue");
    setClassFilter("ALL");
    setPriorityFilter("ALL");
    setOnlyDuplicates(false);
    setSearchQuery("");
    await analyzeRepo(targetUrl, overrideState);
  };

  const issuesByNumber = useMemo(() => {
    const map = {};
    for (const issue of triageData?.issues || []) {
      map[issue.issue_number] = issue;
    }
    return map;
  }, [triageData]);

  const filteredIssues = useMemo(() => {
    const raw = triageData?.issues || [];
    const q = searchQuery.trim().toLowerCase();

    const filtered = raw.filter((issue) => {
      if (classFilter !== "ALL" && issue.classification.predicted_label !== classFilter) {
        return false;
      }
      if (priorityFilter !== "ALL" && issue.priority_estimate.level !== priorityFilter) {
        return false;
      }
      if (onlyDuplicates && issue.potential_duplicates.length === 0) {
        return false;
      }
      if (q) {
        const hay =
          `#${issue.issue_number} ${issue.title} ${issue.body} ${issue.author}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "priority") {
        return (
          b.priority_estimate.score - a.priority_estimate.score ||
          b.classification.confidence - a.classification.confidence
        );
      }
      if (sortBy === "confidence") {
        return b.classification.confidence - a.classification.confidence;
      }
      if (sortBy === "comments") {
        return b.comments_count - a.comments_count;
      }
      return b.issue_number - a.issue_number;
    });
  }, [triageData, classFilter, priorityFilter, onlyDuplicates, searchQuery, sortBy]);

  const selectedIssue =
    selectedIssueNumber !== null ? issuesByNumber[selectedIssueNumber] || null : null;

  const clearFilters = () => {
    setSearchQuery("");
    setClassFilter("ALL");
    setPriorityFilter("ALL");
    setOnlyDuplicates(false);
  };

  const switchTab = (nextTab) => {
    setActiveTab(nextTab);
    setSearchParams(nextTab === "clusters" ? { tab: "clusters" } : {});
  };

  return (
    <div className="mx-auto max-w-[1380px] space-y-5 px-4 py-6 sm:px-6">
      <div>
        <span className="font-mono text-xs font-semibold tracking-wider text-violet-400 uppercase">
          Issue Analysis Workbench
        </span>
        <h1 className="mt-1 text-2xl font-bold text-white">
          Analyze &amp; Prioritize Public GitHub Issues
        </h1>
        <p className="mt-0.5 text-xs text-slate-400">
          Fetch issues, inspect plain-English ML reasoning, review heuristic priority signals, and
          generate editable maintainer replies.
        </p>
      </div>

      <RepoInputBar
        repoUrl={repoUrl}
        setRepoUrl={setRepoUrl}
        stateFilter={stateFilter}
        setStateFilter={setStateFilter}
        maxIssues={maxIssues}
        setMaxIssues={setMaxIssues}
        duplicateThreshold={duplicateThreshold}
        setDuplicateThreshold={setDuplicateThreshold}
        loading={loading}
        onSubmit={handleAnalyzeRepo}
      />

      {/* Loading State */}
      {loading && (
        <div className="space-y-4">
          <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/5 p-6">
            <div className="flex items-center gap-3">
              <Loader2 className="h-5 w-5 animate-spin text-indigo-400" />
              <div>
                <h2 className="text-sm font-semibold text-slate-100">
                  Running Fixora Triage Pipeline...
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Fetching public issues via GitHub REST API, filtering pull requests, running
                  Scikit-learn classification, and checking for potential duplicates.
                </p>
                {backendColdStart && (
                  <p className="mt-1.5 text-xs text-amber-300">
                    The Render backend appears to be waking up from an idle cold start—this can
                    take 30–60 seconds on the first request.
                  </p>
                )}
              </div>
            </div>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="h-64 animate-pulse rounded-xl border border-slate-800 bg-[#10161F]" />
            <div className="h-64 animate-pulse rounded-xl border border-slate-800 bg-[#10161F]" />
          </div>
        </div>
      )}

      {/* Error State */}
      {!loading && error && (
        <div
          role="alert"
          className="flex flex-col justify-between gap-3 rounded-xl border border-rose-500/35 bg-rose-500/10 p-4 text-sm text-rose-200 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
            <div>
              <div className="font-semibold text-rose-100">Unable to analyze repository</div>
              <p className="mt-0.5 text-xs text-rose-200/90">{error}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => handleAnalyzeRepo(repoUrl)}
              className="rounded-lg border border-rose-400/40 bg-rose-500/20 px-3 py-1.5 text-xs font-medium text-rose-100 hover:bg-rose-500/30"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={clearError}
              className="rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Onboarding / Idle State */}
      {!loading && !error && !triageData && (
        <div className="rounded-xl border border-dashed border-slate-800 bg-[#10161F]/70 p-8 text-center">
          <FolderGit2 className="mx-auto h-9 w-9 text-indigo-400/80" />
          <h2 className="mt-3 text-base font-semibold text-slate-100">
            Ready to triage any public GitHub repository
          </h2>
          <p className="mx-auto mt-1.5 max-w-xl text-xs leading-relaxed text-slate-400">
            Enter a public GitHub URL above (no token required) or pick one of the sample
            repositories. Fixora sorts issues into Bug, Feature Request, Documentation, and
            Question, explains every prediction, estimates heuristic priority, flags potential
            duplicates, and generates editable maintainer briefs.
          </p>
        </div>
      )}

      {/* Zero-Issues Empty State */}
      {!loading && triageData && triageData.issues.length === 0 && (
        <div className="rounded-xl border border-slate-800 bg-[#10161F] p-8 text-center">
          <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-400" />
          <h2 className="mt-2.5 text-base font-semibold text-slate-100">
            No {stateFilter} issues found in {triageData.repository.full_name}
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            {triageData.summary.pull_requests_filtered > 0
              ? `${triageData.summary.pull_requests_filtered} pull request(s) were returned by GitHub and filtered out.`
              : "This repository currently has no matching issues for the selected state filter."}
          </p>
          {stateFilter !== "all" && (
            <button
              type="button"
              onClick={() => {
                setStateFilter("all");
                handleAnalyzeRepo(repoUrl, "all");
              }}
              className="mt-4 rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
            >
              Try &quot;All Issues&quot;
            </button>
          )}
        </div>
      )}

      {/* Success State */}
      {!loading && triageData && triageData.issues.length > 0 && (
        <div className="space-y-5">
          <StatsOverview
            repository={triageData.repository}
            summary={triageData.summary}
            rateLimitRemaining={triageData.rate_limit_remaining}
            classFilter={classFilter}
            setClassFilter={setClassFilter}
            priorityFilter={priorityFilter}
            setPriorityFilter={setPriorityFilter}
            onOpenDuplicatesTab={() => switchTab("clusters")}
          />

          <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 pb-2">
            <button
              type="button"
              onClick={() => switchTab("queue")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                activeTab === "queue"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-200"
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Triage Queue ({triageData.summary.total_issues_analyzed})</span>
            </button>
            <button
              type="button"
              onClick={() => switchTab("clusters")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                activeTab === "clusters"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-200"
              }`}
            >
              <Copy className="h-3.5 w-3.5" />
              <span>
                Potential Duplicate Clusters ({triageData.summary.duplicate_clusters_count})
              </span>
            </button>
          </div>

          {activeTab === "clusters" ? (
            <DuplicateClusters
              clusters={triageData.duplicate_clusters}
              issuesByNumber={issuesByNumber}
              onSelectIssue={(num) => {
                setRecError("");
                setSelectedIssueNumber(num);
                switchTab("queue");
              }}
            />
          ) : (
            <div className="grid gap-4 lg:grid-cols-12 lg:items-start">
              <div className="min-w-0 lg:col-span-6">
                <IssueTable
                  issues={filteredIssues}
                  totalAnalyzed={triageData.summary.total_issues_analyzed}
                  selectedIssueNumber={selectedIssueNumber}
                  onSelectIssue={(num) => {
                    setRecError("");
                    setSelectedIssueNumber(num);
                  }}
                  searchQuery={searchQuery}
                  setSearchQuery={setSearchQuery}
                  classFilter={classFilter}
                  setClassFilter={setClassFilter}
                  priorityFilter={priorityFilter}
                  setPriorityFilter={setPriorityFilter}
                  onlyDuplicates={onlyDuplicates}
                  setOnlyDuplicates={setOnlyDuplicates}
                  sortBy={sortBy}
                  setSortBy={setSortBy}
                  onClearFilters={clearFilters}
                />
              </div>
              <div className="min-w-0 lg:col-span-6 lg:sticky lg:top-20">
                <IssueDetailPanel
                  key={selectedIssue?.issue_number ?? "none"}
                  issue={selectedIssue}
                  repositoryFullName={triageData.repository.full_name}
                  recommendation={selectedIssue ? recommendations[selectedIssue.issue_number] : null}
                  recLoading={recLoading}
                  recError={recError}
                  backendColdStart={backendColdStart}
                  onGenerateRecommendation={generateRecommendation}
                  onJumpToIssue={(num) => {
                    setRecError("");
                    setSelectedIssueNumber(num);
                  }}
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
