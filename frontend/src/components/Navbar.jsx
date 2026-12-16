import { useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Cpu,
  GitPullRequestDraft,
  Menu,
  Settings,
  Sparkles,
  X,
} from "lucide-react";
import { useTriage } from "../context/TriageContext";

const PRIMARY_NAV = [
  { to: "/", label: "Home" },
  { to: "/dashboard", label: "Dashboard" },
  { to: "/analyze", label: "Issue Analysis" },
  { to: "/ml-insights", label: "ML Insights" },
  { to: "/github", label: "GitHub" },
  { to: "/about", label: "About" },
];

export default function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { health, healthLoading, healthError, backendColdStart, refreshHealth } = useTriage();
  const location = useLocation();
  const navigate = useNavigate();

  const modelReady = health?.model_loaded;
  const geminiReady = health?.config?.gemini_configured;
  const statusText = modelReady
    ? "ML Ready"
    : health
      ? "ML Degraded"
      : healthError
        ? "Backend Offline"
        : healthLoading && backendColdStart
          ? "Waking Backend..."
          : "Connecting...";

  const handleAnchorScroll = (id) => {
    setMobileOpen(false);
    if (location.pathname !== "/") {
      navigate(`/#${id}`);
      return;
    }
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#07090E]/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1380px] items-center justify-between gap-4 px-4 py-3 sm:px-6">
        {/* Brand */}
        <Link to="/" className="group flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-violet-500/40 bg-gradient-to-br from-violet-500/25 via-indigo-500/20 to-cyan-500/20 text-violet-200 shadow-lg shadow-violet-500/10 transition group-hover:scale-105">
            <GitPullRequestDraft className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="bg-gradient-to-r from-white via-slate-100 to-cyan-200 bg-clip-text text-base font-bold tracking-tight text-transparent">
                Fixora
              </span>
              <span className="hidden rounded-full border border-violet-500/30 bg-violet-500/10 px-2 py-0.5 font-mono text-[10px] text-violet-200 sm:inline-block">
                Auto-Triage
              </span>
            </div>
          </div>
        </Link>

        {/* Desktop Links */}
        <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary navigation">
          {PRIMARY_NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) =>
                `rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  isActive
                    ? "bg-slate-800/90 text-white shadow-inner"
                    : "text-slate-400 hover:bg-slate-800/40 hover:text-slate-100"
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
          <button
            type="button"
            onClick={() => handleAnchorScroll("features")}
            className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-400 transition hover:bg-slate-800/40 hover:text-slate-100"
          >
            Features
          </button>
          <button
            type="button"
            onClick={() => handleAnchorScroll("how-it-works")}
            className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-400 transition hover:bg-slate-800/40 hover:text-slate-100"
          >
            How It Works
          </button>
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={refreshHealth}
            className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition xl:inline-flex ${
              modelReady
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                : healthError
                  ? "border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20"
                  : "border-slate-700 bg-slate-800/60 text-slate-400"
            }`}
            title={
              healthError
                ? "Backend unreachable — click to retry health check"
                : "Live backend ML status"
            }
          >
            <Cpu className="h-3 w-3" />
            <span>{statusText}</span>
          </button>

          <div
            className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium xl:inline-flex ${
              geminiReady
                ? "border-cyan-500/30 bg-cyan-500/10 text-cyan-200"
                : "border-slate-700 bg-slate-800/60 text-slate-400"
            }`}
            title="Gemini maintainer assistant status"
          >
            <Sparkles className="h-3 w-3" />
            <span>{geminiReady ? "Gemini Active" : "Gemini Fallback"}</span>
          </div>

          <NavLink
            to="/settings"
            aria-label="Settings"
            className={({ isActive }) =>
              `hidden rounded-lg border p-2 transition sm:inline-flex ${
                isActive
                  ? "border-violet-500/50 bg-violet-500/15 text-violet-200"
                  : "border-slate-800 bg-slate-900/70 text-slate-400 hover:border-slate-700 hover:text-slate-100"
              }`
            }
          >
            <Settings className="h-4 w-4" />
          </NavLink>

          <Link
            to="/analyze"
            className="hidden items-center gap-1.5 rounded-lg bg-gradient-to-r from-violet-600 via-indigo-600 to-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-lg shadow-indigo-500/20 transition hover:brightness-110 sm:inline-flex"
          >
            <span>Get Started</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="inline-flex rounded-lg border border-slate-800 bg-slate-900 p-2 text-slate-300 hover:bg-slate-800 lg:hidden"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden border-t border-slate-800 bg-[#0A0E17] lg:hidden"
          >
            <div className="space-y-1 px-4 py-3">
              {PRIMARY_NAV.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === "/"}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `block rounded-lg px-3 py-2 text-sm font-medium transition ${
                      isActive
                        ? "bg-violet-500/15 text-white"
                        : "text-slate-300 hover:bg-slate-800/60"
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              <button
                type="button"
                onClick={() => handleAnchorScroll("features")}
                className="block w-full rounded-lg px-3 py-2 text-left text-sm font-medium text-slate-300 hover:bg-slate-800/60"
              >
                Features
              </button>
              <button
                type="button"
                onClick={() => handleAnchorScroll("how-it-works")}
                className="block w-full rounded-lg px-3 py-2 text-left text-sm font-medium text-slate-300 hover:bg-slate-800/60"
              >
                How It Works
              </button>
              <NavLink
                to="/settings"
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `block rounded-lg px-3 py-2 text-sm font-medium transition ${
                    isActive
                      ? "bg-violet-500/15 text-white"
                      : "text-slate-300 hover:bg-slate-800/60"
                  }`
                }
              >
                Settings
              </NavLink>
              <div className="pt-2">
                <Link
                  to="/analyze"
                  onClick={() => setMobileOpen(false)}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-violet-600 to-indigo-600 px-4 py-2 text-sm font-semibold text-white"
                >
                  <span>Get Started</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
