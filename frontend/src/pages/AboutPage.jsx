import { Link } from "react-router-dom";
import { ArrowRight, Code2, Cpu, GitBranch, Layers, Sparkles, Target, Users } from "lucide-react";

const TEAM = [
  { name: "Ananda Sen", initials: "AS", role: "Team Member" },
  { name: "Ayan Karmakar", initials: "AK", role: "Team Member" },
  { name: "Bhuban Kumar", initials: "BK", role: "Team Member" },
];

const TECH_STACK = [
  {
    name: "React 19 + Vite + Tailwind CSS",
    role: "Responsive multi-page dark SaaS workbench with smooth animations.",
  },
  {
    name: "Python 3.12 + FastAPI + Uvicorn",
    role: "Typed REST API layer handling validation, async GitHub requests, and ML orchestration.",
  },
  {
    name: "Scikit-learn + Pandas + SciPy",
    role: "TF-IDF + Logistic Regression classification, word-weight explanations, and cosine similarity.",
  },
  {
    name: "Gemini API (google-genai)",
    role: "On-demand maintainer summaries, action items, label suggestions, and editable draft replies.",
  },
  {
    name: "GitHub REST API",
    role: "Live public issue pagination, repository metadata, and automatic pull request filtering.",
  },
  {
    name: "Pytest + HTTPX",
    role: "Automated unit and API integration suite verifying ML, duplicates, security, and endpoints.",
  },
];

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-[1380px] space-y-10 px-4 py-8 sm:px-6">
      <div className="max-w-3xl space-y-3">
        <span className="font-mono text-xs font-semibold tracking-wider text-violet-400 uppercase">
          About Fixora
        </span>
        <h1 className="text-3xl font-bold text-white sm:text-4xl">
          Turning GitHub Issues Into Actionable Insights.
        </h1>
        <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
          Fixora is an AI-powered issue triage assistant built to help open-source maintainers and
          software teams spend less time manually sorting issue trackers and more time shipping fixes.
        </p>
      </div>

      {/* Problem & Approach */}
      <div className="grid gap-5 md:grid-cols-2">
        <div className="gradient-border-card rounded-2xl p-6">
          <Target className="h-5 w-5 text-rose-400" />
          <h2 className="mt-3 text-base font-semibold text-white">The Problem We Solve</h2>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            In active repositories, bug reports, feature requests, documentation edits, and user
            questions arrive mixed together alongside pull requests. Manually reading every ticket to
            tag it, estimate urgency, and spot duplicates drains hours every week.
          </p>
        </div>

        <div className="gradient-border-card rounded-2xl p-6">
          <Cpu className="h-5 w-5 text-cyan-400" />
          <h2 className="mt-3 text-base font-semibold text-white">Our Engineering Approach</h2>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            Fixora uses the right tool for each job: a real supervised Scikit-learn model for fast,
            explainable issue sorting; pairwise TF-IDF cosine similarity for potential duplicates;
            transparent rule-based priority estimates; and Gemini solely for maintainer guidance.
          </p>
        </div>
      </div>

      {/* Technology Stack */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Code2 className="h-5 w-5 text-violet-400" />
          <h2 className="text-lg font-semibold text-white">Core Technologies Used</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {TECH_STACK.map((item) => (
            <div key={item.name} className="rounded-2xl border border-slate-800 bg-[#0D121C] p-5">
              <h3 className="text-sm font-semibold text-cyan-300">{item.name}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{item.role}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Practical Applications & Future Roadmap */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-800 bg-[#0D121C] p-6">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-emerald-400" />
            <h2 className="text-base font-semibold text-white">Practical Applications</h2>
          </div>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-xs leading-relaxed text-slate-300">
            <li>Morning triage sweeps for open-source maintainers handling public repositories.</li>
            <li>Identifying potential duplicate bug reports before engineers start debugging twice.</li>
            <li>Drafting polite, consistent first responses for new contributors and users.</li>
            <li>Evaluating ML issue classification performance honestly across different projects.</li>
          </ul>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-[#0D121C] p-6">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-violet-400" />
            <h2 className="text-base font-semibold text-white">
              Development Vision (Future Ideas)
            </h2>
          </div>
          <p className="mt-1 text-[11px] text-amber-300/90">
            Note: Items below are planned future enhancements, not yet implemented in this release.
          </p>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-xs leading-relaxed text-slate-400">
            <li>Optional GitHub OAuth sign-in to support private repositories and apply labels directly.</li>
            <li>Scheduled webhook auto-triage when new issues are opened in real time.</li>
            <li>Expanded training data across JavaScript, Rust, Go, and mobile ecosystems.</li>
          </ul>
        </section>
      </div>

      {/* Our Team */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-violet-400" />
          <h2 className="text-lg font-semibold text-white">Meet Our Team</h2>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {TEAM.map((member) => (
            <div
              key={member.name}
              className="gradient-border-card rounded-2xl p-6 text-center"
            >
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-cyan-600 text-lg font-semibold text-white">
                {member.initials}
              </div>
              <h3 className="mt-4 text-sm font-semibold text-white">{member.name}</h3>
              <p className="mt-1 text-xs text-cyan-300">{member.role}</p>
            </div>
          ))}
        </div>
        <p className="text-center text-xs text-slate-400">
          Bankura Unnayani Institute of Engineering
        </p>
      </section>

      {/* Bottom Navigation CTA */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-[#0D121C] p-6">
        <div className="flex items-center gap-3">
          <GitBranch className="h-5 w-5 text-violet-400" />
          <div>
            <h3 className="text-sm font-semibold text-white">See Fixora in action</h3>
            <p className="text-xs text-slate-400">
              Try live repository triage or inspect our measured Scikit-learn benchmarks.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/analyze"
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-4 py-2 text-xs font-semibold text-white"
          >
            <span>Issue Analysis</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <Link
            to="/ml-insights"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
          >
            <span>ML Insights</span>
          </Link>
        </div>
      </div>
    </div>
  );
}