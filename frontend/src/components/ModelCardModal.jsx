import { useEffect } from "react";
import { X } from "lucide-react";

function MetricPill({ label, value }) {
  return (
    <div className="rounded-lg border border-slate-800 bg-[#0B0F14] px-3 py-2">
      <div className="text-[11px] text-slate-400">{label}</div>
      <div className="mt-0.5 font-mono text-base font-semibold text-slate-100">
        {typeof value === "number" ? `${(value * 100).toFixed(1)}%` : "—"}
      </div>
    </div>
  );
}

export default function ModelCardModal({ isOpen, onClose, modelInfo, loading, error }) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const metrics = modelInfo?.metrics || {};
  const t1a = metrics.track_1a_stratified_split;
  const t1b = metrics.track_1b_cross_repository;
  const t2 = metrics.track_2_nlbse_benchmark;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Model and Dataset Card"
    >
      <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-slate-700/80 bg-[#10161F] p-5 shadow-2xl sm:p-6">
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-100">
              Model &amp; Dataset Transparency Card
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Genuine evaluation scores from Scikit-learn TF-IDF + Logistic Regression (no
              fabricated numbers)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 bg-slate-800/80 p-1.5 text-slate-300 hover:bg-slate-700"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-5 text-xs">
          {loading && <p className="text-slate-400">Loading model evaluation metrics...</p>}
          {error && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-rose-200">
              {error}
            </div>
          )}

          {modelInfo && (
            <>
              <div className="grid gap-3 rounded-xl border border-slate-800 bg-[#0B0F14] p-3.5 sm:grid-cols-2">
                <div>
                  <span className="text-slate-400">Training Corpus Size:</span>{" "}
                  <strong className="font-mono text-slate-100">
                    {modelInfo.dataset_rows} issues
                  </strong>
                </div>
                <div>
                  <span className="text-slate-400">Training Repositories:</span>{" "}
                  <span className="font-mono text-slate-200">
                    {(modelInfo.training_repositories || []).join(", ")}
                  </span>
                </div>
                <div className="sm:col-span-2 text-slate-400">
                  Features:{" "}
                  <code className="text-slate-200">title_clean, body_clean</code> (repository
                  names and IDs strictly excluded to prevent leakage).
                </div>
              </div>

              {t1a && (
                <section className="space-y-3">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-100">
                      Track 1A — 4-Class Stratified 80/20 Split ({t1a.train_samples} train /{" "}
                      {t1a.test_samples} test)
                    </h3>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    <MetricPill label="Accuracy" value={t1a.accuracy} />
                    <MetricPill label="Macro Precision" value={t1a.macro_precision} />
                    <MetricPill label="Macro Recall" value={t1a.macro_recall} />
                    <MetricPill label="Macro F1-Score" value={t1a.macro_f1} />
                  </div>

                  <div className="overflow-x-auto rounded-lg border border-slate-800">
                    <table className="w-full text-left">
                      <thead className="bg-[#0B0F14] text-slate-400">
                        <tr>
                          <th className="px-3 py-2">Class</th>
                          <th className="px-3 py-2 text-right">Precision</th>
                          <th className="px-3 py-2 text-right">Recall</th>
                          <th className="px-3 py-2 text-right">F1-Score</th>
                          <th className="px-3 py-2 text-right">Support</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800">
                        {Object.entries(t1a.per_class || {}).map(([cls, row]) => (
                          <tr key={cls} className="text-slate-200">
                            <td className="px-3 py-2 font-medium">{cls}</td>
                            <td className="px-3 py-2 text-right font-mono">
                              {(row.precision * 100).toFixed(1)}%
                            </td>
                            <td className="px-3 py-2 text-right font-mono">
                              {(row.recall * 100).toFixed(1)}%
                            </td>
                            <td className="px-3 py-2 text-right font-mono">
                              {(row.f1_score * 100).toFixed(1)}%
                            </td>
                            <td className="px-3 py-2 text-right font-mono text-slate-400">
                              {row.support}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              {t1b && (
                <section className="space-y-2.5">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-100">
                      Track 1B — 4-Class Cross-Repository Holdout (Leave-One-Repository-Out)
                    </h3>
                    <p className="mt-0.5 text-slate-400">
                      Each fold holds out one complete unseen repository across all 4 classes to
                      measure real cross-repo domain shift.
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    <MetricPill label="Mean Accuracy" value={t1b.mean_accuracy} />
                    <MetricPill label="Mean Macro Precision" value={t1b.mean_macro_precision} />
                    <MetricPill label="Mean Macro Recall" value={t1b.mean_macro_recall} />
                    <MetricPill label="Mean Macro F1" value={t1b.mean_macro_f1} />
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {Object.entries(t1b.per_repository || {}).map(([repo, rm]) => (
                      <div
                        key={repo}
                        className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#0B0F14] px-3 py-2"
                      >
                        <span className="font-mono text-slate-200">{repo}</span>
                        <span className="font-mono text-slate-300">
                          Acc {(rm.accuracy * 100).toFixed(1)}% · F1{" "}
                          {(rm.macro_f1 * 100).toFixed(1)}%
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {t2 && (
                <section className="space-y-2 rounded-xl border border-slate-800 bg-[#0B0F14] p-3.5">
                  <h3 className="text-sm font-semibold text-slate-100">
                    Track 2 — Separate NLBSE&apos;24 3-Class Benchmark ({t2.train_samples} train /{" "}
                    {t2.test_samples} test)
                  </h3>
                  <p className="text-slate-400">
                    Evaluated strictly on untouched <code>nlbse/issues_test.csv</code> (3 classes:
                    bug, feature, question): Accuracy{" "}
                    <strong className="font-mono text-slate-100">
                      {(t2.accuracy * 100).toFixed(1)}%
                    </strong>
                    , Macro F1{" "}
                    <strong className="font-mono text-slate-100">
                      {(t2.macro_f1 * 100).toFixed(1)}%
                    </strong>
                    .
                  </p>
                </section>
              )}

              <section className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3.5 text-amber-100/90">
                <strong className="block text-amber-200">Documented Limitations &amp; Ethics</strong>
                <ul className="mt-1 list-disc space-y-1 pl-4 text-[11px] text-amber-100/80">
                  <li>
                    GitHub labels are human-applied proxies with real label noise and cross-repo
                    conventions; priority levels are transparent heuristics, not verified severity.
                  </li>
                  <li>
                    NLBSE&apos;24&apos;s repository LICENSE file is empty (0 bytes) and public
                    GitHub issue texts carry contributor copyright/ToS terms—datasets are used for
                    educational/hackathon research only.
                  </li>
                </ul>
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
