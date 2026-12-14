import { Copy } from "lucide-react";

export default function DuplicateClusters({ clusters, issuesByNumber, onSelectIssue }) {
  if (!clusters || clusters.length === 0) {
    return (
      <div className="rounded-xl border border-slate-800 bg-[#10161F] px-6 py-14 text-center">
        <Copy className="mx-auto h-7 w-7 text-slate-600" />
        <p className="mt-2 text-sm font-medium text-slate-300">
          No potential duplicate clusters detected at this threshold
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Try lowering the duplicate similarity threshold slider or increasing the number of issues
          analyzed.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-slate-800 bg-[#10161F] px-4 py-2.5 text-xs text-slate-400">
        Clusters group issues whose pairwise TF-IDF cosine similarity exceeded your threshold
        (self-matches excluded). Every group is a <strong className="text-slate-200">potential</strong>{" "}
        duplicate set requiring maintainer confirmation.
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {clusters.map((cluster) => (
          <div
            key={cluster.cluster_id}
            className="min-w-0 space-y-3 rounded-xl border border-slate-800 bg-[#10161F] p-4"
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-semibold text-slate-200">
                Cluster #{cluster.cluster_id} ({cluster.issue_numbers.length} issues)
              </span>
              <span className="rounded bg-indigo-500/15 px-2 py-0.5 font-mono text-xs text-indigo-200">
                Max {Math.round(cluster.max_similarity * 100)}% similarity
              </span>
            </div>

            {cluster.shared_terms.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-slate-500">Shared terms:</span>
                {cluster.shared_terms.map((term) => (
                  <span
                    key={term}
                    className="rounded border border-slate-700/80 bg-[#0B0F14] px-1.5 py-0.5 font-mono text-[11px] text-slate-300"
                  >
                    {term}
                  </span>
                ))}
              </div>
            )}

            <div className="space-y-1.5">
              {cluster.issue_numbers.map((num) => {
                const item = issuesByNumber[num];
                return (
                  <button
                    key={num}
                    type="button"
                    onClick={() => onSelectIssue(num)}
                    className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#0B0F14] px-3 py-2 text-left text-xs transition hover:border-indigo-500/40"
                  >
                    <div className="min-w-0 flex-1 truncate">
                      <span className="mr-2 font-mono text-indigo-300">#{num}</span>
                      <span className="text-slate-200">{item ? item.title : "Issue"}</span>
                    </div>
                    {item && (
                      <span className="shrink-0 font-mono text-[10px] text-slate-400">
                        {item.classification.predicted_label}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
