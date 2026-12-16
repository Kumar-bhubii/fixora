import { useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Filter,
  Github,
  KeyRound,
  Loader2,
  RefreshCw,
  Shield,
  Timer,
} from "lucide-react";
import { useTriage } from "../context/TriageContext";

export default function GitHubIntegrationPage() {
  const {
    health,
    healthLoading,
    healthError,
    healthErrorMessage,
    backendColdStart,
    refreshHealth,
    triageData,
    loading,
    error,
    clearError,
    analyzeRepo,
  } = useTriage();

  const [testUrl, setTestUrl] = useState(triageData?.repository?.full_name || "pallets/flask");

  const tokenConfigured = Boolean(health?.config?.github_token_configured);
  const timeoutSec = health?.config?.github_api_timeout_seconds ?? 15;

  const handleTestConnection = async (e) => {
    e.preventDefault();
    if (!testUrl.trim()) return;
    await analyzeRepo(testUrl, "open", 15);
  };

  return (
    <div className="mx-auto max-w-[1380px] space-y-8 px-4 py-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="max-w-2xl">
          <span className="font-mono text-xs font-semibold tracking-wider text-emerald-400 uppercase">
            GitHub REST API Integration
          </span>
          <h1 className="mt-1 text-2xl font-bold text-white sm:text-3xl">
            Public Repository Connection &amp; Issue Sync
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Fixora communicates directly with GitHub&apos;s official REST API from the FastAPI
            backend. Public repositories work immediately without requiring a personal access token.
          </p>
        </div>

        <button
          type="button"
          onClick={refreshHealth}
          disabled={healthLoading}
          className="inline-flex items-center gap-1.5 self-start rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${healthLoading ? "animate-spin" : ""}`} />
          <span>{healthLoading ? "Checking..." : "Refresh API Status"}</span>
        </button>
      </div>

      {/* Real Connection Status Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="gradient-border-card rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Backend GitHub Client</span>
            <Github className="h-4 w-4 text-slate-300" />
          </div>
          <div className="mt-2 text-lg font-bold text-white">
            {health
              ? "Ready (Public REST API)"
              : healthError
                ? "Backend Offline"
                : healthLoading && backendColdStart
                  ? "Waking Up..."
                  : "Checking..."}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            {healthError && healthErrorMessage
              ? healthErrorMessage
              : "Connects over HTTPS to api.github.com"}
          </p>
        </div>

        <div className="gradient-border-card rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Authentication Mode</span>
            <KeyRound className="h-4 w-4 text-cyan-300" />
          </div>
          <div className="mt-2 text-lg font-bold text-white">
            {tokenConfigured ? "Token Configured" : "Tokenless Public Mode"}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            {tokenConfigured
              ? "Higher 5,000 req/hr quota via root .env"
              : "60 req/hr unauthenticated public quota"}
          </p>
        </div>

        <div className="gradient-border-card rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Request Timeout</span>
            <Timer className="h-4 w-4 text-violet-300" />
          </div>
          <div className="mt-2 font-mono text-lg font-bold text-white">{timeoutSec}s</div>
          <p className="mt-1 text-[11px] text-slate-500">
            Protects backend from stalled upstream calls
          </p>
        </div>

        <div className="gradient-border-card rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Latest Rate-Limit Quota</span>
            <Shield className="h-4 w-4 text-emerald-300" />
          </div>
          <div className="mt-2 font-mono text-lg font-bold text-white">
            {triageData?.rate_limit_remaining !== null &&
            triageData?.rate_limit_remaining !== undefined
              ? `${triageData.rate_limit_remaining} left`
              : "Run sync to check"}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            Reported from GitHub response headers
          </p>
        </div>
      </div>

      {/* Live Repository Sync Tester */}
      <div className="rounded-2xl border border-slate-800 bg-[#0D121C] p-6">
        <h2 className="text-base font-semibold text-white">
          Test Live Public Repository Retrieval
        </h2>
        <p className="mt-1 text-xs text-slate-400">
          Retrieves real repository metadata, paginates up to 15 open issues, and counts excluded
          pull requests using <code className="text-slate-200">POST /api/triage</code>.
        </p>

        <form onSubmit={handleTestConnection} className="mt-4 flex flex-col gap-2.5 sm:flex-row">
          <input
            type="text"
            value={testUrl}
            onChange={(e) => setTestUrl(e.target.value)}
            placeholder="https://github.com/owner/repo or owner/repo"
            className="flex-1 rounded-xl border border-slate-700 bg-[#07090E] px-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-emerald-500"
          />
          <button
            type="submit"
            disabled={loading || !testUrl.trim()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-cyan-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Fetching from GitHub...</span>
              </>
            ) : (
              <span>Fetch Live Repository</span>
            )}
          </button>
        </form>

        {loading && backendColdStart && (
          <p className="mt-3 text-xs text-amber-300">
            Waiting for Render backend to wake up from an idle cold start (typically 30–60s)...
          </p>
        )}

        {error && (
          <div
            role="alert"
            className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 p-3.5 text-xs text-rose-200"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-rose-400" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={clearError}
              className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-200"
            >
              Dismiss
            </button>
          </div>
        )}

        {triageData && (
          <div className="mt-5 rounded-xl border border-emerald-500/25 bg-[#07090E] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                <span className="font-mono text-sm font-semibold text-white">
                  {triageData.repository.full_name}
                </span>
                <a
                  href={triageData.repository.html_url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs text-cyan-300 hover:underline"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1 text-xs text-slate-200 hover:bg-slate-800"
                >
                  <span>View in Dashboard</span>
                  <ArrowRight className="h-3 w-3" />
                </Link>
                <Link
                  to="/analyze"
                  className="inline-flex items-center gap-1 rounded-lg bg-violet-600 px-3 py-1 text-xs font-medium text-white hover:bg-violet-500"
                >
                  <span>Inspect Issues</span>
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
              <div>
                <span className="text-slate-500">Stars:</span>{" "}
                <strong className="font-mono text-slate-200">
                  {triageData.repository.stars.toLocaleString()}
                </strong>
              </div>
              <div>
                <span className="text-slate-500">Language:</span>{" "}
                <strong className="text-slate-200">
                  {triageData.repository.language || "Mixed"}
                </strong>
              </div>
              <div>
                <span className="text-slate-500">Issues Retrieved:</span>{" "}
                <strong className="font-mono text-emerald-300">
                  {triageData.summary.total_issues_analyzed}
                </strong>
              </div>
              <div>
                <span className="text-slate-500">PRs Filtered Out:</span>{" "}
                <strong className="font-mono text-cyan-300">
                  {triageData.summary.pull_requests_filtered}
                </strong>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Implemented Safeguards */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-800 bg-[#0D121C] p-5">
          <Filter className="h-5 w-5 text-cyan-400" />
          <h3 className="mt-3 text-sm font-semibold text-white">Automatic PR Exclusion</h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">
            GitHub&apos;s <code>/issues</code> endpoint returns pull requests alongside issues.
            Fixora strips every pull request item before running classification or duplicate checks.
          </p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-[#0D121C] p-5">
          <Shield className="h-5 w-5 text-violet-400" />
          <h3 className="mt-3 text-sm font-semibold text-white">Strict URL Validation</h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">
            Accepts <code>github.com/owner/repo</code> or shorthand <code>owner/repo</code>, while
            blocking non-GitHub hosts, embedded credentials, and invalid path segments.
          </p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-[#0D121C] p-5">
          <KeyRound className="h-5 w-5 text-emerald-400" />
          <h3 className="mt-3 text-sm font-semibold text-white">Zero Token Leakage</h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">
            Optional <code>GITHUB_TOKEN</code> stays strictly on the backend in your root{" "}
            <code>.env</code> file—never sent to the browser or exposed in error messages.
          </p>
        </div>
      </div>
    </div>
  );
}
