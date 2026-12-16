import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Brain,
  CheckCircle2,
  Clock,
  Copy,
  Cpu,
  FileSearch,
  Gauge,
  GitBranch,
  Github,
  Layers,
  ShieldCheck,
  Sparkles,
  Tag,
} from "lucide-react";

const PROBLEMS = [
  {
    icon: Layers,
    title: "Overflowing Issue Backlogs",
    desc: "Active open-source repositories receive dozens of reports, questions, and pull requests every week—making manual sorting slow.",
  },
  {
    icon: AlertTriangle,
    title: "Critical Bugs Buried in Noise",
    desc: "Crashes, regressions, and security reports can sit unseen behind minor typos or general usage questions.",
  },
  {
    icon: Tag,
    title: "Inconsistent Manual Labeling",
    desc: "Contributors often skip templates or apply ambiguous tags, forcing maintainers to read entire threads just to categorize them.",
  },
  {
    icon: Clock,
    title: "Time-Consuming Prioritization",
    desc: "Deciding what deserves immediate attention requires checking error keywords, community reactions, and discussion volume.",
  },
  {
    icon: Copy,
    title: "Hidden Duplicate Reports",
    desc: "Multiple users report the same problem using slightly different words, wasting engineering time investigating twice.",
  },
];

const FEATURES = [
  {
    icon: Brain,
    accent: "from-violet-500 to-indigo-500",
    name: "Automatic Issue Sorting",
    simple: "Automatically identifies what type of problem a GitHub issue describes.",
    usefulness:
      "Uses a trained Scikit-learn model to sort issues into Bug, Feature Request, Documentation, or Question with clear word-level explanations.",
    to: "/ml-insights",
    cta: "Explore ML Insights",
  },
  {
    icon: Gauge,
    accent: "from-orange-500 to-rose-500",
    name: "Priority Estimation",
    simple: "Helps identify which issues need attention first.",
    usefulness:
      "Scores urgency from Critical to Low using transparent impact signals, failure keywords, and discussion activity—never a black box.",
    to: "/analyze",
    cta: "Try Issue Analysis",
  },
  {
    icon: Copy,
    accent: "from-cyan-500 to-blue-500",
    name: "Potential Duplicate Detection",
    simple: "Spots similar issues written by different users.",
    usefulness:
      "Compares issue text across the repository using TF-IDF similarity, highlights shared terms, and groups potential duplicate clusters.",
    to: "/analyze?tab=clusters",
    cta: "View Duplicate Clusters",
  },
  {
    icon: Sparkles,
    accent: "from-fuchsia-500 to-violet-500",
    name: "Maintainer Briefs & Drafts",
    simple: "Suggests next steps and polite first responses on demand.",
    usefulness:
      "Uses Gemini API (with a reliable built-in fallback) to summarize context, recommend labels, and create an editable draft reply.",
    to: "/analyze",
    cta: "Open Triage Workbench",
  },
  {
    icon: Github,
    accent: "from-emerald-500 to-cyan-500",
    name: "Live Public GitHub Sync",
    simple: "Connects to any public GitHub repository with zero setup.",
    usefulness:
      "Fetches paginated issues directly from the GitHub REST API, automatically filters out pull requests, and respects rate limits.",
    to: "/github",
    cta: "Inspect GitHub Sync",
  },
  {
    icon: BarChart3,
    accent: "from-blue-500 to-indigo-500",
    name: "Interactive Triage Dashboard",
    simple: "Turns sorted issues into visual project health insights.",
    usefulness:
      "Displays real category breakdowns, priority distribution, duplicate counts, and high-attention issue activity in one place.",
    to: "/dashboard",
    cta: "Open Dashboard",
  },
];

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Paste Any Public GitHub URL",
    desc: "Enter a link like github.com/pallets/flask. Fixora fetches open or closed issues and automatically filters out pull requests.",
  },
  {
    step: "02",
    title: "ML Reads & Categorizes",
    desc: "Our Scikit-learn classifier predicts Bug, Feature Request, Documentation, or Question and highlights the exact words behind its decision.",
  },
  {
    step: "03",
    title: "Priority & Duplicates Surfaced",
    desc: "Transparent heuristic scoring estimates urgency while TF-IDF similarity flags potential duplicate reports across the repo.",
  },
  {
    step: "04",
    title: "Act With Maintainer Briefs",
    desc: "Generate an on-demand Gemini maintainer brief with suggested labels, next steps, and an editable draft response ready to copy.",
  },
];

const PREVIEW_TABS = {
  classification: {
    label: "Issue Sorting",
    badge: "Bug · 84% confidence",
    badgeClass: "border-rose-500/40 bg-rose-500/15 text-rose-200",
    title: "#4821 — App crashes with ValueError when exporting empty dataset",
    body: "Driven by title words ('crashes', 'empty') and body signals ('ValueError', 'traceback').",
    pills: ["title: crashes +0.55", "body: traceback +0.34", "title: empty +0.21"],
  },
  priority: {
    label: "Priority Signals",
    badge: "High Priority (Heuristic Score: 6)",
    badgeClass: "border-orange-500/40 bg-orange-500/15 text-orange-200",
    title: "Transparent Rule Breakdown — Not a Black Box",
    body: "Explains exactly why the issue moved up the triage queue so maintainers stay in control.",
    pills: ["Predicted Bug (+3)", "Failure keywords (+2)", "5 user comments (+1)"],
  },
  duplicates: {
    label: "Duplicate Check",
    badge: "Potential Match · 73% similarity",
    badgeClass: "border-cyan-500/40 bg-cyan-500/15 text-cyan-200",
    title: "Cluster #1 — Potential overlap with #4799",
    body: "Self-matches excluded. Shared terms help maintainers verify before merging or closing.",
    pills: ["exporting", "empty dataset", "valueerror"],
  },
};

export default function HomePage() {
  const [previewKey, setPreviewKey] = useState("classification");
  const activePreview = PREVIEW_TABS[previewKey];
  const { hash } = useLocation();

  useEffect(() => {
    if (!hash) return;
    const targetId = hash.replace(/^#/, "");
    const el = document.getElementById(targetId);
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  }, [hash]);

  return (
    <div className="overflow-hidden">
      {/* HERO SECTION */}
      <section className="relative bg-grid-pattern border-b border-slate-800/70">
        {/* Floating gradient orbs */}
        <motion.div
          aria-hidden="true"
          animate={{ y: [0, -14, 0], opacity: [0.35, 0.55, 0.35] }}
          transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
          className="pointer-events-none absolute -top-24 left-1/4 h-72 w-72 rounded-full bg-violet-600/25 blur-[110px]"
        />
        <motion.div
          aria-hidden="true"
          animate={{ y: [0, 16, 0], opacity: [0.25, 0.45, 0.25] }}
          transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
          className="pointer-events-none absolute top-24 right-1/5 h-72 w-72 rounded-full bg-cyan-500/20 blur-[120px]"
        />

        <div className="mx-auto grid max-w-[1380px] items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:py-24">
          <div className="space-y-6 lg:col-span-6">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="inline-flex items-center gap-2 rounded-full border border-violet-500/30 bg-violet-500/10 px-3.5 py-1 text-xs font-medium text-violet-200"
            >
              <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
              <span>Scikit-learn ML · TF-IDF Similarity · Gemini Briefs</span>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.05 }}
              className="text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-[54px] lg:leading-[1.08]"
            >
              Turn GitHub Issues Into{" "}
              <span className="bg-gradient-to-r from-violet-400 via-blue-400 to-cyan-300 bg-clip-text text-transparent">
                Actionable Insights.
              </span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.1 }}
              className="max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg"
            >
              Fixora helps development teams understand, organize and prioritize GitHub issues using
              machine learning. Spend less time sorting issues and more time building great software.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.15 }}
              className="flex flex-wrap items-center gap-3 pt-1"
            >
              <Link
                to="/analyze"
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 via-indigo-600 to-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-xl shadow-indigo-600/25 transition hover:-translate-y-0.5 hover:brightness-110"
              >
                <span>Get Started</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#features"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/80 px-5 py-3 text-sm font-medium text-slate-200 transition hover:border-slate-500 hover:bg-slate-800"
              >
                <span>Explore Features</span>
              </a>
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-cyan-300 transition hover:text-cyan-200"
              >
                <span>Open Dashboard</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </motion.div>

            <div className="flex flex-wrap items-center gap-5 pt-2 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                No GitHub token needed for public repos
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-cyan-400" />
                4 issue categories + explainable reasoning
              </span>
            </div>
          </div>

          {/* Interactive Animated Product Preview */}
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.15 }}
            className="lg:col-span-6"
          >
            <div className="gradient-border-card rounded-2xl p-4 shadow-2xl shadow-violet-950/30 sm:p-5">
              {/* Mock Window Bar */}
              <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-500/70" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-500/70" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/70" />
                  <span className="ml-2 font-mono text-[11px] text-slate-400">
                    fixora / workbench preview
                  </span>
                </div>
                <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                  Interactive Demo
                </span>
              </div>

              {/* Interactive Preview Tabs */}
              <div className="mt-3 flex flex-wrap gap-1.5">
                {Object.entries(PREVIEW_TABS).map(([key, item]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPreviewKey(key)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                      previewKey === key
                        ? "bg-violet-600 text-white shadow"
                        : "bg-slate-900/90 text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {/* Preview Card Body */}
              <motion.div
                key={previewKey}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22 }}
                className="mt-4 space-y-3 rounded-xl border border-slate-800 bg-[#080B12] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${activePreview.badgeClass}`}
                  >
                    {activePreview.badge}
                  </span>
                  <span className="font-mono text-[11px] text-slate-500">public/repo</span>
                </div>
                <h3 className="text-sm font-semibold text-white">{activePreview.title}</h3>
                <p className="text-xs leading-relaxed text-slate-400">{activePreview.body}</p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {activePreview.pills.map((pill) => (
                    <span
                      key={pill}
                      className="rounded-md border border-slate-700/80 bg-slate-900 px-2 py-1 font-mono text-[11px] text-cyan-200"
                    >
                      {pill}
                    </span>
                  ))}
                </div>
              </motion.div>

              <div className="mt-4 flex items-center justify-between rounded-xl border border-slate-800/80 bg-slate-900/60 px-3.5 py-2.5 text-xs">
                <span className="text-slate-400">
                  Ready to test on your own public repository?
                </span>
                <Link
                  to="/analyze"
                  className="inline-flex items-center gap-1 font-semibold text-violet-300 hover:text-violet-200"
                >
                  <span>Run Live Triage</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* TEAM CREDIT */}
      <div className="border-b border-slate-800/70 px-4 py-5 text-center">
        <p className="text-xs font-semibold text-slate-300">
          Built by{" "}
          <Link to="/about" className="text-violet-300 transition hover:text-violet-200">
            Team Toxic Legends
          </Link>
        </p>
        <p className="mt-1 text-[11px] text-slate-500">
          A collaborative project by students of Bankura Unnayani Institute of Engineering.
        </p>
      </div>

      {/* PROBLEM SECTION */}
      <section className="mx-auto max-w-[1380px] px-4 py-16 sm:px-6 lg:py-20">
        <div className="max-w-2xl">
          <span className="font-mono text-xs font-semibold tracking-wider text-violet-400 uppercase">
            The Triage Bottleneck
          </span>
          <h2 className="mt-2 text-2xl font-bold text-white sm:text-3xl">
            Why issue trackers slow engineering teams down
          </h2>
          <p className="mt-2 text-sm text-slate-400">
            Maintaining a growing repository means reading every incoming issue before knowing
            whether it is urgent, duplicated, or simply a usage question.
          </p>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {PROBLEMS.map((prob, idx) => {
            const Icon = prob.icon;
            return (
              <motion.div
                key={prob.title}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.35, delay: idx * 0.05 }}
                className="rounded-2xl border border-slate-800/90 bg-[#0D121C] p-5 transition hover:border-slate-700"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-rose-500/25 bg-rose-500/10 text-rose-300">
                  <Icon className="h-4 w-4" />
                </div>
                <h3 className="mt-3.5 text-sm font-semibold text-white">{prob.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{prob.desc}</p>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* FEATURES SECTION */}
      <section id="features" className="border-y border-slate-800/70 bg-[#090D16] py-16 lg:py-20">
        <div className="mx-auto max-w-[1380px] px-4 sm:px-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="max-w-2xl">
              <span className="font-mono text-xs font-semibold tracking-wider text-cyan-400 uppercase">
                Implemented Capabilities
              </span>
              <h2 className="mt-2 text-2xl font-bold text-white sm:text-3xl">
                Everything built into Fixora—explained clearly
              </h2>
              <p className="mt-2 text-sm text-slate-400">
                Every feature below connects directly to our live FastAPI backend, Scikit-learn
                model, and Gemini integration.
              </p>
            </div>
            <Link
              to="/analyze"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-300 hover:text-violet-200"
            >
              <span>Launch Full Workbench</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feat, idx) => {
              const Icon = feat.icon;
              return (
                <motion.div
                  key={feat.name}
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.15 }}
                  transition={{ duration: 0.35, delay: idx * 0.05 }}
                  whileHover={{ y: -4 }}
                  className="gradient-border-card flex flex-col justify-between rounded-2xl p-6 transition"
                >
                  <div>
                    <div
                      className={`inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${feat.accent} text-white shadow-lg`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="mt-4 text-base font-semibold text-white">{feat.name}</h3>
                    <p className="mt-1 text-xs font-medium text-cyan-300">{feat.simple}</p>
                    <p className="mt-2.5 text-xs leading-relaxed text-slate-400">
                      {feat.usefulness}
                    </p>
                  </div>

                  <div className="mt-5 border-t border-slate-800/80 pt-4">
                    <Link
                      to={feat.to}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-300 transition hover:text-white"
                    >
                      <span>{feat.cta}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how-it-works" className="mx-auto max-w-[1380px] px-4 py-16 sm:px-6 lg:py-20">
        <div className="text-center">
          <span className="font-mono text-xs font-semibold tracking-wider text-violet-400 uppercase">
            How It Works
          </span>
          <h2 className="mt-2 text-2xl font-bold text-white sm:text-3xl">
            From raw GitHub URL to triage plan in four steps
          </h2>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {WORKFLOW_STEPS.map((item, idx) => (
            <motion.div
              key={item.step}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.35, delay: idx * 0.06 }}
              className="relative rounded-2xl border border-slate-800 bg-[#0D121C] p-6"
            >
              <span className="font-mono text-2xl font-bold text-violet-400/80">{item.step}</span>
              <h3 className="mt-3 text-sm font-semibold text-white">{item.title}</h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">{item.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* WHY FIXORA */}
      <section className="border-t border-slate-800/70 bg-[#090D16] py-16 lg:py-20">
        <div className="mx-auto max-w-[1380px] px-4 sm:px-6">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
            <div className="space-y-4 lg:col-span-5">
              <span className="font-mono text-xs font-semibold tracking-wider text-emerald-400 uppercase">
                Why Fixora
              </span>
              <h2 className="text-2xl font-bold text-white sm:text-3xl">
                Built for honesty, clarity, and real developer workflows
              </h2>
              <p className="text-sm leading-relaxed text-slate-400">
                Instead of hiding everything behind a generic LLM prompt, Fixora pairs a fast
                Scikit-learn classifier with transparent heuristics and optional Gemini assistance.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
              <div className="rounded-2xl border border-slate-800 bg-[#0D121C] p-5">
                <ShieldCheck className="h-5 w-5 text-emerald-400" />
                <h3 className="mt-3 text-sm font-semibold text-white">No Black-Box Decisions</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  Every prediction displays class probabilities and the exact words that drove it.
                </p>
              </div>
              <div className="rounded-2xl border border-slate-800 bg-[#0D121C] p-5">
                <Cpu className="h-5 w-5 text-violet-400" />
                <h3 className="mt-3 text-sm font-semibold text-white">Real Measured Metrics</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  Model accuracy, precision, recall, F1, and cross-repository tests are published
                  openly inside ML Insights.
                </p>
              </div>
              <div className="rounded-2xl border border-slate-800 bg-[#0D121C] p-5">
                <GitBranch className="h-5 w-5 text-cyan-400" />
                <h3 className="mt-3 text-sm font-semibold text-white">Pull Requests Filtered</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  GitHub&apos;s issues endpoint returns pull requests too—Fixora excludes them
                  automatically so your queue stays clean.
                </p>
              </div>
              <div className="rounded-2xl border border-slate-800 bg-[#0D121C] p-5">
                <FileSearch className="h-5 w-5 text-fuchsia-400" />
                <h3 className="mt-3 text-sm font-semibold text-white">Graceful AI Fallback</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  If Gemini is unconfigured or rate-limited, core triage still runs and provides
                  deterministic maintainer guidance.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="mx-auto max-w-[1380px] px-4 py-16 sm:px-6 lg:py-20">
        <div className="gradient-border-card overflow-hidden rounded-3xl p-8 text-center sm:p-12">
          <h2 className="text-2xl font-bold text-white sm:text-3xl">
            Ready to analyze your first repository?
          </h2>
          <p className="mx-auto mt-2.5 max-w-xl text-sm text-slate-300">
            Test Fixora on any public GitHub repository right now—classify issues, inspect
            priority reasoning, and find potential duplicates in seconds.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/analyze"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 via-indigo-600 to-cyan-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition hover:brightness-110"
            >
              <span>Start Issue Analysis</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/ml-insights"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-5 py-3 text-sm font-medium text-slate-200 transition hover:border-slate-500"
            >
              <span>View ML Benchmarks</span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
