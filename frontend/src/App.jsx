import { lazy, Suspense, useEffect } from "react";
import { BrowserRouter, Link, Route, Routes, useLocation } from "react-router-dom";
import { MotionConfig } from "framer-motion";
import Layout from "./components/Layout";
import { TriageProvider, useTriage } from "./context/TriageContext";
import HomePage from "./pages/HomePage";

const AboutPage = lazy(() => import("./pages/AboutPage"));
const AnalyzePage = lazy(() => import("./pages/AnalyzePage"));
const DashboardPage = lazy(() => import("./pages/DashboardPage"));
const GitHubIntegrationPage = lazy(() => import("./pages/GitHubIntegrationPage"));
const MlInsightsPage = lazy(() => import("./pages/MlInsightsPage"));
const SettingsPage = lazy(() => import("./pages/SettingsPage"));

function PageFallback() {
  return (
    <div className="mx-auto max-w-[1380px] px-4 py-12 sm:px-6">
      <div className="h-40 animate-pulse rounded-2xl border border-slate-800 bg-[#0D121C]" />
    </div>
  );
}

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) {
      window.scrollTo({ top: 0, behavior: "auto" });
    }
  }, [pathname, hash]);
  return null;
}

function NotFoundPage() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <div className="font-mono text-sm font-semibold text-violet-400">404</div>
      <h1 className="mt-2 text-2xl font-bold text-white">Page not found</h1>
      <p className="mt-2 text-sm text-slate-400">
        The route you visited does not exist. Return to the Fixora landing page or open the issue
        analysis workbench.
      </p>
      <div className="mt-6 flex justify-center gap-3">
        <Link
          to="/"
          className="rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white"
        >
          Back Home
        </Link>
        <Link
          to="/analyze"
          className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-medium text-slate-200"
        >
          Issue Analysis
        </Link>
      </div>
    </div>
  );
}

function AppRoutes() {
  const { settings } = useTriage();
  const reducedMotionMode = settings.motionPreference === "reduced" ? "always" : "user";

  return (
    <MotionConfig reducedMotion={reducedMotionMode}>
      <BrowserRouter>
        <ScrollToTop />
        <Layout>
          <Suspense fallback={<PageFallback />}>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/analyze" element={<AnalyzePage />} />
              <Route path="/ml-insights" element={<MlInsightsPage />} />
              <Route path="/github" element={<GitHubIntegrationPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
        </Layout>
      </BrowserRouter>
    </MotionConfig>
  );
}

export default function App() {
  return (
    <TriageProvider>
      <AppRoutes />
    </TriageProvider>
  );
}
