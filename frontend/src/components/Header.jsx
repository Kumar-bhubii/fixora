import { Activity, BarChart3, Cpu, GitPullRequestDraft, Sparkles } from "lucide-react";

export default function Header({ health, healthError, onOpenModelCard }) {
  const modelReady = health?.model_loaded;
  const geminiReady = health?.config?.gemini_configured;
  const statusLabel = modelReady
    ? "ML Ready"
    : health
      ? "ML Degraded"
      : healthError
        ? "Backend Offline"
        : "Connecting...";

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#0B0F14]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-indigo-500/30 bg-indigo-500/15 text-indigo-300">
            <GitPullRequestDraft className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-semibold tracking-tight text-slate-100">Fixora</h1>
              <span className="rounded border border-slate-700/80 bg-slate-800/70 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                ML + TF-IDF + Gemini
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Turning GitHub Issues into Actionable Insights
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs ${
              modelReady
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                : healthError
                  ? "border-rose-500/30 bg-rose-500/10 text-rose-300"
                  : "border-slate-700 bg-slate-800/60 text-slate-400"
            }`}
            title="Scikit-learn classifier status"
          >
            <Cpu className="h-3.5 w-3.5" />
            <span>{statusLabel}</span>
          </div>

          <div
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs ${
              geminiReady
                ? "border-indigo-500/30 bg-indigo-500/10 text-indigo-300"
                : "border-slate-700 bg-slate-800/60 text-slate-400"
            }`}
            title="Gemini recommendation engine status (API key never leaves backend)"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{geminiReady ? "Gemini Active" : "Gemini Fallback"}</span>
          </div>

          <button
            type="button"
            onClick={onOpenModelCard}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800/80 px-3 py-1 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-800"
          >
            <BarChart3 className="h-3.5 w-3.5 text-sky-400" />
            <span>Model &amp; Dataset Card</span>
          </button>

          {health?.status === "ok" && (
            <span className="hidden items-center gap-1 font-mono text-[11px] text-slate-500 md:inline-flex">
              <Activity className="h-3 w-3 text-emerald-400" />
              API OK
            </span>
          )}
        </div>
      </div>
    </header>
  );
}
