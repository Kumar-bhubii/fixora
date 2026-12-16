import { useEffect } from "react";
import { motion } from "framer-motion";
import { AlertCircle, BookOpen, Brain, Cpu, Database, Layers, Loader2 } from "lucide-react";
import AnimatedCounter from "../components/AnimatedCounter";
import { useTriage } from "../context/TriageContext";

const GLOSSARY = [
  {
    term: "TF-IDF Vectorizer",
    meaning:
      "Turns issue titles and descriptions into numbers by giving higher weight to meaningful words (like 'traceback' or 'typo') and lower weight to common filler words.",
  },
  {
    term: "Logistic Regression",
    meaning:
      "A fast, explainable Scikit-learn classifier that learns how strongly each word points toward Bug, Feature Request, Documentation, or Question.",
  },
  {
    term: "Precision vs. Recall",
    meaning:
      "Precision asks: when Fixora predicts Bug, how often is it right? Recall asks: out of all real Bugs, how many did Fixora catch?",
  },
  {
    term: "Cross-Repository Testing",
    meaning:
      "Holds out one entire GitHub project during training and tests on it unseen—measuring how well the model adapts to new writing styles.",
  },
];

export default function MlInsightsPage() {
  const { modelInfo, modelLoading, modelError, backendColdStart, loadModelInfo } = useTriage();

  useEffect(() => {
    loadModelInfo();
  }, [loadModelInfo]);

  const metrics = modelInfo?.metrics || {};
  const t1a = metrics.track_1a_stratified_split;
  const t1b = metrics.track_1b_cross_repository;
  const t2 = metrics.track_2_nlbse_benchmark;

  return (
    <div className="mx-auto max-w-[1380px] space-y-8 px-4 py-8 sm:px-6">
      <div className="max-w-3xl">
        <span className="font-mono text-xs font-semibold tracking-wider text-cyan-400 uppercase">
          ML Transparency &amp; Benchmarks
        </span>
        <h1 className="mt-1 text-2xl font-bold text-white sm:text-3xl">
          How Fixora&apos;s Machine Learning Works
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-400">
          Fixora uses a real, locally trained <strong className="text-slate-200">Scikit-learn</strong>{" "}
          model—never an LLM pretending to be a classifier. Below are the exact libraries, training
          data details, and genuine test scores returned by the backend.
        </p>
      </div>

      {/* What & Why Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="gradient-border-card rounded-2xl p-5">
          <Brain className="h-5 w-5 text-violet-400" />
          <h2 className="mt-3 text-sm font-semibold text-white">Issue Classification</h2>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
            <strong className="text-slate-200">What it does:</strong> Reads the issue title and
            body and predicts whether it is a Bug, Feature Request, Documentation update, or
            Question.
          </p>
          <p className="mt-2 font-mono text-[11px] text-cyan-300">
            Scikit-learn · TF-IDF + LogisticRegression
          </p>
        </div>

        <div className="gradient-border-card rounded-2xl p-5">
          <Layers className="h-5 w-5 text-cyan-400" />
          <h2 className="mt-3 text-sm font-semibold text-white">Duplicate Similarity</h2>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
            <strong className="text-slate-200">Why we use TF-IDF cosine similarity:</strong> Compares
            all fetched issues inside a repository instantaneously without external API calls and
            excludes self-matches.
          </p>
          <p className="mt-2 font-mono text-[11px] text-cyan-300">
            Scikit-learn · SciPy · NumPy
          </p>
        </div>

        <div className="gradient-border-card rounded-2xl p-5">
          <Cpu className="h-5 w-5 text-emerald-400" />
          <h2 className="mt-3 text-sm font-semibold text-white">Word-Level Explanations</h2>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
            <strong className="text-slate-200">Why it matters:</strong> Linear model weights let
            Fixora show the exact title and body words that pushed a prediction up—building trust
            with maintainers.
          </p>
          <p className="mt-2 font-mono text-[11px] text-cyan-300">
            Pandas · Joblib · Linear feature weights
          </p>
        </div>
      </div>

      {modelLoading && (
        <div className="space-y-1.5 rounded-2xl border border-slate-800 bg-[#0D121C] p-6 text-sm text-slate-300">
          <div className="flex items-center gap-3">
            <Loader2 className="h-5 w-5 animate-spin text-violet-400" />
            <span>Loading live evaluation metrics from /api/model-info...</span>
          </div>
          {backendColdStart && (
            <p className="pl-8 text-xs text-amber-300">
              The Render backend is waking up from an idle cold start (typically 30–60 seconds)...
            </p>
          )}
        </div>
      )}

      {modelError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/35 bg-rose-500/10 p-4 text-xs text-rose-200"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
            <span>{modelError}</span>
          </div>
          <button
            type="button"
            onClick={() => loadModelInfo({ force: true })}
            className="rounded-lg border border-rose-400/40 bg-rose-500/20 px-3 py-1.5 font-medium text-rose-100 hover:bg-rose-500/30"
          >
            Retry
          </button>
        </div>
      )}

      {modelInfo && (
        <>
          {/* Dataset Overview */}
          <div className="rounded-2xl border border-slate-800 bg-[#0D121C] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Database className="h-4 w-4 text-violet-400" />
                <h2 className="text-sm font-semibold text-white">Training Dataset Provenance</h2>
              </div>
              <span className="rounded-full border border-slate-700 bg-slate-900 px-3 py-0.5 font-mono text-xs text-cyan-300">
                {modelInfo.dataset_rows} cleaned issues
              </span>
            </div>
            <p className="mt-2 text-xs text-slate-400">
              Trained strictly on issue <code className="text-slate-200">title_clean</code> and{" "}
              <code className="text-slate-200">body_clean</code> from 4 open-source repositories (
              <span className="font-mono text-slate-300">
                {(modelInfo.training_repositories || []).join(", ")}
              </span>
              ). Repository names and issue IDs are never passed to the classifier so it cannot
              cheat.
            </p>
          </div>

          {/* Track 1A */}
          {t1a && (
            <section className="space-y-4 rounded-2xl border border-slate-800 bg-[#0D121C] p-5 sm:p-6">
              <div>
                <h2 className="text-base font-semibold text-white">
                  Track 1A — Standard 80/20 Train/Test Split ({t1a.train_samples} train /{" "}
                  {t1a.test_samples} test issues)
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Balanced across all 4 categories (`Bug`, `Feature Request`, `Documentation`,
                  `Question`).
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  ["Accuracy", t1a.accuracy * 100],
                  ["Macro Precision", t1a.macro_precision * 100],
                  ["Macro Recall", t1a.macro_recall * 100],
                  ["Macro F1-Score", t1a.macro_f1 * 100],
                ].map(([label, pct]) => (
                  <div
                    key={label}
                    className="rounded-xl border border-slate-800 bg-[#07090E] p-3.5"
                  >
                    <div className="text-[11px] text-slate-400">{label}</div>
                    <div className="mt-1 font-mono text-2xl font-bold text-white">
                      <AnimatedCounter value={pct} decimals={1} suffix="%" />
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid gap-5 lg:grid-cols-12">
                {/* Per-Class Performance Bars */}
                <div className="space-y-3 lg:col-span-7">
                  <h3 className="text-xs font-semibold tracking-wider text-slate-300 uppercase">
                    Per-Class Precision / Recall / F1
                  </h3>
                  {Object.entries(t1a.per_class || {}).map(([cls, row]) => (
                    <div
                      key={cls}
                      className="rounded-xl border border-slate-800 bg-[#07090E] p-3 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-white">{cls}</span>
                        <span className="font-mono text-[11px] text-slate-400">
                          Support: {row.support}
                        </span>
                      </div>
                      <div className="mt-2 grid grid-cols-3 gap-3">
                        {[
                          ["Precision", row.precision],
                          ["Recall", row.recall],
                          ["F1", row.f1_score],
                        ].map(([metricName, val]) => (
                          <div key={metricName}>
                            <div className="flex justify-between text-[11px] text-slate-400">
                              <span>{metricName}</span>
                              <span className="font-mono text-slate-200">
                                {(val * 100).toFixed(1)}%
                              </span>
                            </div>
                            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${Math.round(val * 100)}%` }}
                                transition={{ duration: 0.6 }}
                                className="h-full rounded-full bg-gradient-to-r from-violet-500 to-cyan-400"
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Confusion Matrix */}
                {t1a.confusion_matrix && (
                  <div className="lg:col-span-5">
                    <h3 className="text-xs font-semibold tracking-wider text-slate-300 uppercase">
                      4×4 Confusion Matrix (Test Split)
                    </h3>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Rows = Actual Label · Columns = Predicted Label
                    </p>
                    <div className="mt-3 overflow-x-auto rounded-xl border border-slate-800 bg-[#07090E] p-3">
                      <table className="w-full text-center font-mono text-[11px]">
                        <thead>
                          <tr className="text-slate-400">
                            <th className="p-1.5 text-left">Actual \ Pred</th>
                            {t1a.confusion_matrix.labels.map((lbl) => (
                              <th key={lbl} className="p-1.5">
                                {lbl.split(" ")[0]}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {t1a.confusion_matrix.matrix.map((row, rIdx) => (
                            <tr key={rIdx} className="border-t border-slate-800/80">
                              <td className="p-1.5 text-left font-medium text-slate-300">
                                {t1a.confusion_matrix.labels[rIdx].split(" ")[0]}
                              </td>
                              {row.map((val, cIdx) => (
                                <td
                                  key={cIdx}
                                  className={`p-1.5 ${
                                    rIdx === cIdx
                                      ? "rounded bg-violet-500/20 font-bold text-violet-200"
                                      : "text-slate-400"
                                  }`}
                                >
                                  {val}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Track 1B & Track 2 */}
          <div className="grid gap-5 lg:grid-cols-2">
            {t1b && (
              <section className="rounded-2xl border border-slate-800 bg-[#0D121C] p-5">
                <h2 className="text-base font-semibold text-white">
                  Track 1B — Unseen Repository Test (Cross-Repo)
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  Each fold holds out one full repository unseen during training. Mean Accuracy:{" "}
                  <strong className="font-mono text-white">
                    {(t1b.mean_accuracy * 100).toFixed(1)}%
                  </strong>{" "}
                  · Mean Macro F1:{" "}
                  <strong className="font-mono text-cyan-300">
                    {(t1b.mean_macro_f1 * 100).toFixed(1)}%
                  </strong>
                  . Lower scores here reflect natural wording differences across projects.
                </p>
                <div className="mt-4 space-y-2.5">
                  {Object.entries(t1b.per_repository || {}).map(([repo, rm]) => (
                    <div
                      key={repo}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#07090E] px-3.5 py-2.5 text-xs"
                    >
                      <span className="font-mono text-slate-200">{repo}</span>
                      <span className="font-mono text-slate-300">
                        Acc {(rm.accuracy * 100).toFixed(1)}% · F1 {(rm.macro_f1 * 100).toFixed(1)}%
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {t2 && (
              <section className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-[#0D121C] p-5">
                <div>
                  <h2 className="text-base font-semibold text-white">
                    Track 2 — Separate NLBSE&apos;24 3-Class Benchmark
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">
                    Evaluated strictly on the untouched NLBSE&apos;24 test set ({t2.train_samples}{" "}
                    train / {t2.test_samples} test issues across bug, feature, and question).
                  </p>
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <div className="rounded-xl border border-slate-800 bg-[#07090E] p-3.5">
                      <div className="text-[11px] text-slate-400">Accuracy</div>
                      <div className="mt-1 font-mono text-2xl font-bold text-white">
                        {(t2.accuracy * 100).toFixed(1)}%
                      </div>
                    </div>
                    <div className="rounded-xl border border-slate-800 bg-[#07090E] p-3.5">
                      <div className="text-[11px] text-slate-400">Macro F1</div>
                      <div className="mt-1 font-mono text-2xl font-bold text-emerald-300">
                        {(t2.macro_f1 * 100).toFixed(1)}%
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-4 rounded-xl border border-amber-500/20 bg-amber-500/5 p-3 text-[11px] text-amber-100/85">
                  <strong>Dataset Caveat:</strong> NLBSE&apos;24&apos;s GitHub LICENSE file is empty
                  (0 bytes) and public GitHub issue texts carry contributor ToS terms—used strictly
                  for educational and research prototyping.
                </div>
              </section>
            )}
          </div>
        </>
      )}

      {/* Plain-English Glossary */}
      <section className="rounded-2xl border border-slate-800 bg-[#0D121C] p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-violet-400" />
          <h2 className="text-sm font-semibold text-white">ML Concepts in Plain English</h2>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {GLOSSARY.map((item) => (
            <div key={item.term} className="rounded-xl border border-slate-800 bg-[#07090E] p-4">
              <h3 className="text-xs font-semibold text-cyan-300">{item.term}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{item.meaning}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
