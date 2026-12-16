import { useState } from "react";
import { Check, RefreshCw, RotateCcw, Sliders } from "lucide-react";
import { useTriage } from "../context/TriageContext";

export default function SettingsPage() {
  const {
    settings,
    updateSettings,
    resetSettings,
    health,
    healthLoading,
    healthError,
    healthErrorMessage,
    backendColdStart,
    refreshHealth,
  } = useTriage();
  const [savedNotice, setSavedNotice] = useState(false);

  const handleUpdate = (partial) => {
    updateSettings(partial);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1600);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="font-mono text-xs font-semibold tracking-wider text-cyan-400 uppercase">
            Preferences &amp; Diagnostics
          </span>
          <h1 className="mt-1 text-2xl font-bold text-white">Settings</h1>
          <p className="mt-1 text-xs text-slate-400">
            Customize default triage behavior in your browser and inspect live backend readiness.
          </p>
        </div>

        {savedNotice && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
            <Check className="h-3.5 w-3.5" /> Saved locally
          </span>
        )}
      </div>

      {/* Triage Defaults */}
      <section className="space-y-5 rounded-2xl border border-slate-800 bg-[#0D121C] p-6">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-violet-400" />
            <h2 className="text-sm font-semibold text-white">Default Triage Workbench Options</h2>
          </div>
          <button
            type="button"
            onClick={() => {
              resetSettings();
              setSavedNotice(true);
              setTimeout(() => setSavedNotice(false), 1600);
            }}
            className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset defaults</span>
          </button>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label
              htmlFor="default-state"
              className="block text-xs font-medium text-slate-300"
            >
              Default Issue State
            </label>
            <select
              id="default-state"
              value={settings.defaultStateFilter}
              onChange={(e) => handleUpdate({ defaultStateFilter: e.target.value })}
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#07090E] px-3 py-2 text-xs text-white outline-none focus:border-violet-500"
            >
              <option value="open">Open Issues</option>
              <option value="closed">Closed Issues</option>
              <option value="all">All Issues</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="default-limit"
              className="block text-xs font-medium text-slate-300"
            >
              Default Issues Per Fetch
            </label>
            <select
              id="default-limit"
              value={settings.defaultMaxIssues}
              onChange={(e) => handleUpdate({ defaultMaxIssues: Number(e.target.value) })}
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#07090E] px-3 py-2 text-xs text-white outline-none focus:border-violet-500"
            >
              <option value={15}>15 issues</option>
              <option value={30}>30 issues</option>
              <option value={50}>50 issues</option>
              <option value={100}>100 issues</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="default-threshold"
              className="block text-xs font-medium text-slate-300"
            >
              Default Potential Duplicate Similarity Threshold (
              {Math.round(settings.defaultDuplicateThreshold * 100)}%)
            </label>
            <input
              id="default-threshold"
              type="range"
              min="0.25"
              max="0.75"
              step="0.05"
              value={settings.defaultDuplicateThreshold}
              onChange={(e) =>
                handleUpdate({ defaultDuplicateThreshold: Number(e.target.value) })
              }
              className="mt-3 h-2 w-full accent-violet-500"
            />
          </div>

          <div>
            <label
              htmlFor="motion-pref"
              className="block text-xs font-medium text-slate-300"
            >
              Animation &amp; Motion Preference
            </label>
            <select
              id="motion-pref"
              value={settings.motionPreference}
              onChange={(e) => handleUpdate({ motionPreference: e.target.value })}
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#07090E] px-3 py-2 text-xs text-white outline-none focus:border-violet-500"
            >
              <option value="system">Respect System Preference</option>
              <option value="reduced">Reduce Animations</option>
            </select>
          </div>
        </div>
      </section>

      {/* Non-Secret Backend Diagnostics */}
      <section className="space-y-4 rounded-2xl border border-slate-800 bg-[#0D121C] p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div>
            <h2 className="text-sm font-semibold text-white">Live Backend Diagnostics</h2>
            <p className="text-[11px] text-slate-500">
              API keys remain strictly in your backend <code>.env</code> file and are never exposed.
            </p>
          </div>
          <button
            type="button"
            onClick={refreshHealth}
            disabled={healthLoading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${healthLoading ? "animate-spin" : ""}`} />
            <span>{healthLoading ? "Checking..." : "Check Status"}</span>
          </button>
        </div>

        <div className="grid gap-3 text-xs sm:grid-cols-2">
          <div className="rounded-xl border border-slate-800 bg-[#07090E] p-3.5">
            <span className="text-slate-400">API Status:</span>{" "}
            <strong className={health ? "text-emerald-300" : "text-rose-300"}>
              {health
                ? health.status.toUpperCase()
                : healthError
                  ? "OFFLINE"
                  : healthLoading && backendColdStart
                    ? "Waking Up..."
                    : "Checking..."}
            </strong>
            {healthError && healthErrorMessage && (
              <p className="mt-1 text-[11px] text-rose-300/90">{healthErrorMessage}</p>
            )}
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#07090E] p-3.5">
            <span className="text-slate-400">Scikit-learn Model:</span>{" "}
            <strong className={health?.model_loaded ? "text-emerald-300" : "text-amber-300"}>
              {health?.model_loaded ? "Loaded & Ready" : "Not Loaded"}
            </strong>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#07090E] p-3.5">
            <span className="text-slate-400">Gemini API Key:</span>{" "}
            <strong className="text-slate-200">
              {health?.config?.gemini_configured
                ? `Configured (${health.config.gemini_model})`
                : "Not Configured (Using Fallback)"}
            </strong>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#07090E] p-3.5">
            <span className="text-slate-400">GitHub Token:</span>{" "}
            <strong className="text-slate-200">
              {health?.config?.github_token_configured
                ? "Configured on Backend"
                : "Public Tokenless Mode"}
            </strong>
          </div>
        </div>
      </section>
    </div>
  );
}
