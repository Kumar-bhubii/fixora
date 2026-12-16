import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Info,
  Loader2,
  RotateCcw,
  Sparkles,
  Tag,
} from "lucide-react";
import { CLASS_ORDER, CLASS_STYLES, PRIORITY_STYLES } from "../utils/styles";

export default function IssueDetailPanel({
  issue,
  repositoryFullName,
  recommendation,
  recLoading,
  recError,
  backendColdStart = false,
  onGenerateRecommendation,
  onJumpToIssue,
}) {
  const [showFullBody, setShowFullBody] = useState(false);
  const [copiedDraft, setCopiedDraft] = useState(false);
  const [draftText, setDraftText] = useState(recommendation?.draft_response || "");

  useEffect(() => {
    setDraftText(recommendation?.draft_response || "");
    setCopiedDraft(false);
  }, [recommendation]);

  if (!issue) {
    return (
      <div className="flex h-full min-h-[340px] flex-col items-center justify-center rounded-xl border border-slate-800 bg-[#10161F] p-6 text-center">
        <Info className="h-7 w-7 text-slate-600" />
        <p className="mt-2 text-sm font-medium text-slate-300">Select an issue to inspect</p>
        <p className="mt-1 max-w-xs text-xs text-slate-500">
          View Scikit-learn term explanations, heuristic priority reasoning, potential duplicates,
          and Gemini maintainer recommendations.
        </p>
      </div>
    );
  }

  const clsStyle = CLASS_STYLES[issue.classification.predicted_label] || CLASS_STYLES.Bug;
  const priStyle = PRIORITY_STYLES[issue.priority_estimate.level] || PRIORITY_STYLES.Low;

  const handleCopyDraft = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedDraft(true);
      setTimeout(() => setCopiedDraft(false), 1800);
    } catch {
      setCopiedDraft(false);
    }
  };

  return (
    <div className="min-w-0 space-y-4 overflow-hidden rounded-xl border border-slate-800 bg-[#10161F] p-4 sm:p-5">
      {/* Header */}
      <div className="border-b border-slate-800 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs text-slate-400">#{issue.issue_number}</span>
            <span
              className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium ${clsStyle.badge}`}
            >
              {issue.classification.predicted_label} (
              {Math.round(issue.classification.confidence * 100)}%)
            </span>
            <span
              className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium ${priStyle.badge}`}
            >
              {issue.priority_estimate.level} (Heuristic)
            </span>
          </div>
          <a
            href={issue.html_url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs font-medium text-indigo-300 hover:underline"
          >
            <span>Open on GitHub</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>

        <h2 className="mt-2 break-words text-base font-semibold leading-snug text-slate-100">
          {issue.title}
        </h2>

        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-400">
          <span>
            Author: <code className="text-slate-300">@{issue.author}</code>
          </span>
          <span>•</span>
          <span>State: {issue.state}</span>
          <span>•</span>
          <span>{issue.comments_count} comments</span>
          <span>•</span>
          <span>{issue.reactions_count} reactions</span>
        </div>

        {issue.existing_labels.length > 0 && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <Tag className="h-3 w-3 text-slate-500" />
            {issue.existing_labels.map((lbl) => (
              <span
                key={lbl}
                className="rounded border border-slate-700 bg-slate-800/70 px-1.5 py-0.5 font-mono text-[10px] text-slate-300"
              >
                {lbl}
              </span>
            ))}
          </div>
        )}

        {issue.body && (
          <div className="mt-3">
            <button
              type="button"
              onClick={() => setShowFullBody((v) => !v)}
              className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-slate-200"
            >
              {showFullBody ? (
                <>
                  <ChevronUp className="h-3.5 w-3.5" /> Hide issue body
                </>
              ) : (
                <>
                  <ChevronDown className="h-3.5 w-3.5" /> Show issue body
                </>
              )}
            </button>
            {showFullBody && (
              <pre className="mt-2 max-h-56 overflow-auto rounded-lg border border-slate-800 bg-[#0B0F14] p-3 text-xs break-words whitespace-pre-wrap text-slate-300">
                {issue.body}
              </pre>
            )}
          </div>
        )}
      </div>

      {/* Scikit-learn Classification Explanation */}
      <section className="space-y-2.5">
        <h3 className="text-xs font-semibold tracking-wider text-slate-300 uppercase">
          ML Classification Explanation (Scikit-learn)
        </h3>
        <p className="text-xs text-slate-300">{issue.classification.explanation}</p>

        {/* Class Probability Bars */}
        <div className="grid grid-cols-2 gap-2 rounded-lg border border-slate-800 bg-[#0B0F14] p-2.5">
          {CLASS_ORDER.map((cls) => {
            const prob = issue.classification.probabilities[cls] || 0;
            const pct = Math.round(prob * 100);
            const bar = CLASS_STYLES[cls].bar;
            return (
              <div key={cls} className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-300">{cls}</span>
                  <span className="font-mono text-slate-400">{pct}%</span>
                </div>
                <div className="h-1 w-full rounded-full bg-slate-800">
                  <div className={`h-full rounded-full ${bar}`} style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>

        {/* Top TF-IDF Contributing Terms */}
        {issue.classification.top_terms.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {issue.classification.top_terms.map((item, idx) => (
              <span
                key={`${item.source}-${item.term}-${idx}`}
                className="inline-flex items-center gap-1 rounded border border-slate-700/80 bg-slate-800/70 px-2 py-0.5 font-mono text-[11px] text-slate-200"
              >
                <span className="text-slate-400">{item.source}:</span>
                <span>{item.term}</span>
                <span className="text-emerald-300">+{item.weight.toFixed(2)}</span>
              </span>
            ))}
          </div>
        )}
      </section>

      {/* Explainable Heuristic Priority */}
      <section className="space-y-2 border-t border-slate-800 pt-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold tracking-wider text-slate-300 uppercase">
            Heuristic Priority Estimate
          </h3>
          <span className="font-mono text-xs text-slate-400">
            Score: {issue.priority_estimate.score}
          </span>
        </div>
        <p className="flex items-start gap-1.5 rounded-md border border-amber-500/20 bg-amber-500/5 px-2.5 py-1.5 text-[11px] text-amber-200/90">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
          <span>{issue.priority_estimate.disclaimer}</span>
        </p>
        <ul className="space-y-1.5">
          {issue.priority_estimate.signals.map((sig, idx) => (
            <li
              key={`${sig.factor}-${idx}`}
              className="flex items-start justify-between gap-2 rounded-md border border-slate-800/80 bg-[#0B0F14] px-2.5 py-1.5 text-xs"
            >
              <div>
                <span className="font-medium text-slate-200">{sig.factor}: </span>
                <span className="text-slate-400">{sig.detail}</span>
              </div>
              <span
                className={`shrink-0 font-mono text-xs ${
                  sig.points > 0
                    ? "text-orange-300"
                    : sig.points < 0
                      ? "text-sky-300"
                      : "text-slate-500"
                }`}
              >
                {sig.points > 0 ? `+${sig.points}` : sig.points}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* Potential Duplicates */}
      <section className="space-y-2 border-t border-slate-800 pt-4">
        <h3 className="text-xs font-semibold tracking-wider text-slate-300 uppercase">
          Potential Duplicates (TF-IDF Cosine Similarity)
        </h3>
        {issue.potential_duplicates.length === 0 ? (
          <p className="text-xs text-slate-500">
            No potential duplicate candidates exceeded the similarity threshold within the analyzed
            issues.
          </p>
        ) : (
          <div className="space-y-2">
            <p className="text-[11px] text-slate-400">
              Flagged as <em>potential</em> duplicates (self-matches excluded). Verify before
              closing.
            </p>
            {issue.potential_duplicates.map((dup) => (
              <div
                key={dup.issue_number}
                className="rounded-lg border border-slate-800 bg-[#0B0F14] p-2.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onJumpToIssue(dup.issue_number)}
                    className="inline-flex items-center gap-1.5 text-left font-medium text-indigo-300 hover:underline"
                  >
                    <Copy className="h-3 w-3 shrink-0" />
                    <span className="font-mono">#{dup.issue_number}</span>
                    <span className="line-clamp-1 text-slate-200">{dup.title}</span>
                  </button>
                  <span className="shrink-0 rounded bg-indigo-500/15 px-1.5 py-0.5 font-mono text-[11px] text-indigo-200">
                    {Math.round(dup.similarity * 100)}% sim
                  </span>
                </div>
                {dup.shared_terms.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {dup.shared_terms.map((term) => (
                      <span
                        key={term}
                        className="rounded bg-slate-800/90 px-1.5 py-0.5 font-mono text-[10px] text-slate-400"
                      >
                        {term}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Gemini Maintainer Brief */}
      <section className="space-y-3 border-t border-slate-800 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold tracking-wider text-slate-300 uppercase">
              Maintainer Recommendations
            </h3>
            <p className="text-[11px] text-slate-500">
              Powered by Gemini API using ML &amp; similarity context
            </p>
          </div>
          <button
            type="button"
            disabled={recLoading}
            onClick={() => onGenerateRecommendation(issue, repositoryFullName)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50"
          >
            {recLoading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Generating...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" />
                <span>{recommendation ? "Refresh Brief" : "Generate Maintainer Brief"}</span>
              </>
            )}
          </button>
        </div>

        {recLoading && backendColdStart && (
          <p className="text-[11px] text-amber-300">
            Waiting for Render backend to wake up from an idle cold start...
          </p>
        )}

        {recError && (
          <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
            {recError}
          </div>
        )}

        {recommendation && (
          <div className="space-y-3 rounded-lg border border-indigo-500/25 bg-[#0B0F14] p-3.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className={`rounded border px-2 py-0.5 font-mono text-[10px] ${
                  recommendation.generated_by === "gemini"
                    ? "border-indigo-500/40 bg-indigo-500/15 text-indigo-200"
                    : "border-amber-500/30 bg-amber-500/10 text-amber-200"
                }`}
              >
                {recommendation.generated_by === "gemini"
                  ? `Gemini (${recommendation.model})`
                  : "Deterministic Fallback"}
              </span>
              <span className="text-[11px] text-slate-500">{recommendation.note}</span>
            </div>

            <p className="text-slate-200">{recommendation.summary}</p>

            <div>
              <div className="mb-1 font-medium text-slate-300">Recommended Actions</div>
              <ul className="list-disc space-y-1 pl-4 text-slate-300">
                {recommendation.recommended_actions.map((action, idx) => (
                  <li key={idx}>{action}</li>
                ))}
              </ul>
            </div>

            {recommendation.suggested_labels.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-slate-400">Suggested labels:</span>
                {recommendation.suggested_labels.map((lbl) => (
                  <span
                    key={lbl}
                    className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-200"
                  >
                    {lbl}
                  </span>
                ))}
              </div>
            )}

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-slate-300">Editable Draft Reply</span>
                <div className="flex items-center gap-3">
                  {draftText !== recommendation.draft_response && (
                    <button
                      type="button"
                      onClick={() => setDraftText(recommendation.draft_response)}
                      className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-200"
                    >
                      <RotateCcw className="h-3 w-3" /> Reset
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleCopyDraft(draftText)}
                    className="inline-flex items-center gap-1 text-[11px] text-indigo-300 hover:underline"
                  >
                    {copiedDraft ? (
                      <>
                        <Check className="h-3 w-3" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" /> Copy reply
                      </>
                    )}
                  </button>
                </div>
              </div>
              <textarea
                rows={4}
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
                aria-label="Editable maintainer draft reply"
                className="w-full rounded border border-slate-800 bg-[#10161F] p-2.5 text-xs leading-relaxed text-slate-200 outline-none transition focus:border-indigo-500"
              />
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
