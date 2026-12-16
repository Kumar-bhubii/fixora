import { Link } from "react-router-dom";
import { GitPullRequestDraft } from "lucide-react";

export default function Footer() {
  return (
    <footer className="border-t border-slate-800/80 bg-[#06080D]">
      <div className="mx-auto max-w-[1380px] px-4 py-10 sm:px-6">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="space-y-3 md:col-span-2">
            <Link to="/" className="inline-flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-violet-500/40 bg-violet-500/15 text-violet-200">
                <GitPullRequestDraft className="h-4 w-4" />
              </div>
              <span className="text-base font-bold text-white">Fixora</span>
            </Link>
            <p className="max-w-md text-xs leading-relaxed text-slate-400">
              AI-Powered GitHub Issue Auto-Triage. Built with Scikit-learn supervised
              classification, TF-IDF cosine similarity for potential duplicate detection,
              explainable priority heuristics, and Gemini maintainer briefs.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold tracking-wider text-slate-300 uppercase">
              Product
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-slate-400">
              <li>
                <Link to="/dashboard" className="transition hover:text-white">
                  Dashboard
                </Link>
              </li>
              <li>
                <Link to="/analyze" className="transition hover:text-white">
                  Issue Analysis
                </Link>
              </li>
              <li>
                <Link to="/ml-insights" className="transition hover:text-white">
                  ML Insights
                </Link>
              </li>
              <li>
                <Link to="/github" className="transition hover:text-white">
                  GitHub Integration
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold tracking-wider text-slate-300 uppercase">
              Project
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-slate-400">
              <li>
                <Link to="/about" className="transition hover:text-white">
                  About Fixora
                </Link>
              </li>
              <li>
                <Link to="/settings" className="transition hover:text-white">
                  Preferences &amp; Status
                </Link>
              </li>
              <li>
                <Link to="/ml-insights" className="transition hover:text-white">
                  Evaluation &amp; Dataset Card
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-start justify-between gap-3 border-t border-slate-800/80 pt-6 text-[11px] text-slate-500 sm:flex-row sm:items-center">
          <span>Fixora — Turning GitHub Issues Into Actionable Insights.</span>
          <span>
            Public GitHub REST API · Scikit-learn · FastAPI · React + Tailwind CSS · Gemini API
          </span>
        </div>

        <p className="mt-4 text-center text-[11px] leading-relaxed text-slate-400">
          © 2026 Fixora | Developed by Team Toxic Legends | Bankura Unnayani Institute of Engineering
        </p>
      </div>
    </footer>
  );
}