import { useEffect, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, Copy, FolderGit2, Layers, Loader2 } from "lucide-react";
import {
  fetchHealth,
  fetchModelInfo,
  requestMaintainerRecommendation,
  triageRepository,
} from "./api/client";
import DuplicateClusters from "./components/DuplicateClusters";
import Header from "./components/Header";
import IssueDetailPanel from "./components/IssueDetailPanel";
import IssueTable from "./components/IssueTable";
import ModelCardModal from "./components/ModelCardModal";
import RepoInputBar from "./components/RepoInputBar";
import StatsOverview from "./components/StatsOverview";

export default function App() {
  const [health, setHealth] = useState(null);
  const [healthError, setHealthError] = useState(false);
  const [repoUrl, setRepoUrl] = useState("pallets/flask");
  const [stateFilter, setStateFilter] = useState("open");
  const [maxIssues, setMaxIssues] = useState(30);
  const [duplicateThreshold, setDuplicateThreshold] = useState(0.45);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [triageData, setTriageData] = useState(null);

  // Workbench UI state
  const [activeTab, setActiveTab] = useState("queue");
  const [selectedIssueNumber, setSelectedIssueNumber] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [classFilter, setClassFilter] = useState("ALL");
  const [priorityFilter, setPriorityFilter] = useState("ALL");
  const [onlyDuplicates, setOnlyDuplicates] = useState(false);
  const [sortBy, setSortBy] = useState("priority");

  // Gemini recommendations cached by issue_number for the current triage run
  const [recommendations, setRecommendations] = useState({});
  const [recLoading, setRecLoading] = useState(false);
  const [recError, setRecError] = useState("");

  // Model & Dataset Card modal
  const [modelModalOpen, setModelModalOpen] = useState(false);
  const [modelInfo, setModelInfo] = useState(null);
  const [modelLoading, setModelLoading] = useState(false);
  const [modelError, setModelError] = useState("");

  useEffect(() => {
    fetchHealth()
      .then((data) => {
        setHealth(data);
        setHealthError(false);
      })
      .catch(() => {
        setHealth(null);
        setHealthError(true);
      });
  }, []);

  const handleOpenModelCard = async () => {
    setModelModalOpen(true);
    if (modelInfo) return;
    setModelLoading(true);
    setModelError("");
    try {
      const info = await fetchModelInfo();
      setModelInfo(info);
    } catch (err) {
      setModelError(err.message || "Could not load model evaluation card.");
    } finally {
      setModelLoading(false);
    }
  };

  const handleAnalyzeRepo = async (targetUrl = repoUrl, overrideState = stateFilter) => {
    const trimmed = (targetUrl || "").trim();
    if (!trimmed) return;

    setLoading(true);
    setError("");
    setTriageData(null);
    setRecommendations({});
    setRecError("");
    setActiveTab("queue");
    setClassFilter("ALL");
    setPriorityFilter("ALL");
    setOnlyDuplicates(false);
    setSearchQuery("");

    try {
      const result = await triageRepository({
        repoUrl: trimmed,
        state: overrideState,
        maxIssues,
        duplicateThreshold,
      });
      setTriageData(result);
      setSelectedIssueNumber(result.issues[0]?.issue_number ?? null);
    } catch (err) {
      setError(err.message || "Failed to analyze repository.");
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateRecommendation = async (issue, repoFullName) => {
    setRecLoading(true);
    setRecError("");
    try {
      const data = await requestMaintainerRecommendation(issue.issue_number, {
        repository: repoFullName,
        issue_number: issue.issue_number,
        title: issue.title,
        body: issue.body,
        predicted_class: issue.classification.predicted_label,
        confidence: issue.classification.confidence,
        priority_level: issue.priority_estimate.level,
        priority_explanation: issue.priority_estimate.explanation,
        potential_duplicates: issue.potential_duplicates,
      });
      setRecommendations((prev) => ({
        ...prev,
        [issue.issue_number]: data,
      }));
    } catch (err) {
      setRecError(err.message || "Failed to generate maintainer brief.");
    } finally {
      setRecLoading(false);
    }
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

  return (
    <div className="min-h-screen bg-[#0B0F14] text-slate-100">
      <Header health={health} healthError={healthError} onOpenModelCard={handleOpenModelCard} />

      <main className="mx-auto max-w-[1440px] space-y-5 px-4 py-5 sm:px-6">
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
          <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/5 p-6">
            <div className="flex items-center gap-3">
              <Loader2 className="h-5 w-5 animate-spin text-indigo-400" />
              <div>
                <h2 className="text-sm font-semibold text-slate-100">
                  Running Fixora Triage Pipeline...
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Fetching public issues via GitHub REST API, filtering pull requests, running
                  Scikit-learn TF-IDF classification, and computing pairwise cosine similarity.
                </p>
              </div>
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
                onClick={() => setError("")}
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
              repositories. Fixora classifies issues into Bug, Feature Request, Documentation, and
              Question with Scikit-learn, explains predictions, estimates heuristic priority, flags
              potential duplicates, and drafts maintainer briefs with Gemini.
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

        {/* Success State: Full Workbench */}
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
              onOpenDuplicatesTab={() => setActiveTab("clusters")}
            />

            {/* View Tabs */}
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 pb-2">
              <button
                type="button"
                onClick={() => setActiveTab("queue")}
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
                onClick={() => setActiveTab("clusters")}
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
                  setSelectedIssueNumber(num);
                  setActiveTab("queue");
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
                <div className="min-w-0 lg:col-span-6 lg:sticky lg:top-16">
                  <IssueDetailPanel
                    key={selectedIssue?.issue_number ?? "none"}
                    issue={selectedIssue}
                    repositoryFullName={triageData.repository.full_name}
                    recommendation={selectedIssue ? recommendations[selectedIssue.issue_number] : null}
                    recLoading={recLoading}
                    recError={recError}
                    onGenerateRecommendation={handleGenerateRecommendation}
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
      </main>

      <ModelCardModal
        isOpen={modelModalOpen}
        onClose={() => setModelModalOpen(false)}
        modelInfo={modelInfo}
        loading={modelLoading}
        error={modelError}
      />
    </div>
  );
}
