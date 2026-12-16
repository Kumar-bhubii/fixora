import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import {
  fetchHealth,
  fetchModelInfo,
  requestMaintainerRecommendation,
  triageRepository,
  validateGithubRepoInput,
} from "../api/client";

const SETTINGS_STORAGE_KEY = "fixora_user_settings_v1";

export const DEFAULT_SETTINGS = {
  defaultMaxIssues: 30,
  defaultStateFilter: "open",
  defaultDuplicateThreshold: 0.45,
  motionPreference: "system",
};

function loadSavedSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      defaultMaxIssues: [15, 30, 50, 100].includes(Number(parsed.defaultMaxIssues))
        ? Number(parsed.defaultMaxIssues)
        : DEFAULT_SETTINGS.defaultMaxIssues,
      defaultStateFilter: ["open", "closed", "all"].includes(parsed.defaultStateFilter)
        ? parsed.defaultStateFilter
        : DEFAULT_SETTINGS.defaultStateFilter,
      defaultDuplicateThreshold:
        Number(parsed.defaultDuplicateThreshold) >= 0.25 &&
        Number(parsed.defaultDuplicateThreshold) <= 0.75
          ? Number(parsed.defaultDuplicateThreshold)
          : DEFAULT_SETTINGS.defaultDuplicateThreshold,
      motionPreference: ["system", "reduced"].includes(parsed.motionPreference)
        ? parsed.motionPreference
        : DEFAULT_SETTINGS.motionPreference,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

const TriageContext = createContext(null);

export function TriageProvider({ children }) {
  const [settings, setSettings] = useState(loadSavedSettings);

  const [health, setHealth] = useState(null);
  const [healthLoading, setHealthLoading] = useState(true);
  const [healthError, setHealthError] = useState(false);
  const [healthErrorMessage, setHealthErrorMessage] = useState("");
  const [backendColdStart, setBackendColdStart] = useState(false);

  const [modelInfo, setModelInfo] = useState(null);
  const [modelLoading, setModelLoading] = useState(false);
  const [modelError, setModelError] = useState("");

  const [repoUrl, setRepoUrl] = useState("pallets/flask");
  const [stateFilter, setStateFilter] = useState(settings.defaultStateFilter);
  const [maxIssues, setMaxIssues] = useState(settings.defaultMaxIssues);
  const [duplicateThreshold, setDuplicateThreshold] = useState(
    settings.defaultDuplicateThreshold
  );

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [triageData, setTriageData] = useState(null);
  const [selectedIssueNumber, setSelectedIssueNumber] = useState(null);

  const [recommendations, setRecommendations] = useState({});
  const [recLoading, setRecLoading] = useState(false);
  const [recError, setRecError] = useState("");

  const slowRequestsRef = useRef(0);

  const beginSlowTracking = useCallback(() => {
    let markedSlow = false;
    return {
      onSlowRequest: () => {
        if (!markedSlow) {
          markedSlow = true;
          slowRequestsRef.current += 1;
          setBackendColdStart(true);
        }
      },
      done: () => {
        if (markedSlow) {
          slowRequestsRef.current = Math.max(0, slowRequestsRef.current - 1);
          if (slowRequestsRef.current === 0) {
            setBackendColdStart(false);
          }
        }
      },
    };
  }, []);

  const refreshHealth = useCallback(async () => {
    setHealthLoading(true);
    const tracker = beginSlowTracking();
    try {
      const data = await fetchHealth({ onSlowRequest: tracker.onSlowRequest });
      setHealth(data);
      setHealthError(false);
      setHealthErrorMessage("");
      return data;
    } catch (err) {
      setHealth(null);
      setHealthError(true);
      setHealthErrorMessage(
        err.message || "Unable to reach the Fixora backend health endpoint."
      );
      return null;
    } finally {
      tracker.done();
      setHealthLoading(false);
    }
  }, [beginSlowTracking]);

  useEffect(() => {
    refreshHealth();
  }, [refreshHealth]);

  const loadModelInfo = useCallback(
    async ({ force = false } = {}) => {
      if (modelInfo && !force) return modelInfo;
      setModelLoading(true);
      setModelError("");
      const tracker = beginSlowTracking();
      try {
        const info = await fetchModelInfo({ onSlowRequest: tracker.onSlowRequest });
        setModelInfo(info);
        if (!health) {
          refreshHealth();
        }
        return info;
      } catch (err) {
        setModelError(err.message || "Could not load ML model evaluation details.");
        return null;
      } finally {
        tracker.done();
        setModelLoading(false);
      }
    },
    [modelInfo, beginSlowTracking, health, refreshHealth]
  );

  const updateSettings = useCallback((partial) => {
    setSettings((prev) => {
      const next = { ...prev, ...partial };
      try {
        localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      if (partial.defaultStateFilter !== undefined) setStateFilter(next.defaultStateFilter);
      if (partial.defaultMaxIssues !== undefined) setMaxIssues(next.defaultMaxIssues);
      if (partial.defaultDuplicateThreshold !== undefined) {
        setDuplicateThreshold(next.defaultDuplicateThreshold);
      }
      return next;
    });
  }, []);

  const resetSettings = useCallback(() => {
    updateSettings(DEFAULT_SETTINGS);
  }, [updateSettings]);

  const analyzeRepo = useCallback(
    async (targetUrl = repoUrl, overrideState = stateFilter, overrideMax = maxIssues) => {
      const validation = validateGithubRepoInput(targetUrl);
      if (!validation.valid) {
        setRepoUrl((targetUrl || "").trim());
        setError(validation.error);
        return null;
      }

      const trimmed = validation.normalized;
      setRepoUrl(trimmed);
      setLoading(true);
      setError("");
      setTriageData(null);
      setRecommendations({});
      setRecError("");

      const tracker = beginSlowTracking();
      try {
        const result = await triageRepository({
          repoUrl: trimmed,
          state: overrideState,
          maxIssues: overrideMax,
          duplicateThreshold,
          onSlowRequest: tracker.onSlowRequest,
        });
        setTriageData(result);
        setSelectedIssueNumber(result.issues[0]?.issue_number ?? null);
        if (!health) {
          refreshHealth();
        }
        return result;
      } catch (err) {
        setError(err.message || "Failed to analyze repository.");
        return null;
      } finally {
        tracker.done();
        setLoading(false);
      }
    },
    [repoUrl, stateFilter, maxIssues, duplicateThreshold, beginSlowTracking, health, refreshHealth]
  );

  const generateRecommendation = useCallback(
    async (issue, repoFullName) => {
      setRecLoading(true);
      setRecError("");
      const tracker = beginSlowTracking();
      try {
        const data = await requestMaintainerRecommendation(
          issue.issue_number,
          {
            repository: repoFullName,
            issue_number: issue.issue_number,
            title: issue.title,
            body: issue.body,
            predicted_class: issue.classification.predicted_label,
            confidence: issue.classification.confidence,
            priority_level: issue.priority_estimate.level,
            priority_explanation: issue.priority_estimate.explanation,
            potential_duplicates: issue.potential_duplicates,
          },
          { onSlowRequest: tracker.onSlowRequest }
        );
        setRecommendations((prev) => ({
          ...prev,
          [issue.issue_number]: data,
        }));
        return data;
      } catch (err) {
        setRecError(err.message || "Failed to generate maintainer brief.");
        return null;
      } finally {
        tracker.done();
        setRecLoading(false);
      }
    },
    [beginSlowTracking]
  );

  return (
    <TriageContext.Provider
      value={{
        settings,
        updateSettings,
        resetSettings,
        health,
        healthLoading,
        healthError,
        healthErrorMessage,
        backendColdStart,
        refreshHealth,
        modelInfo,
        modelLoading,
        modelError,
        loadModelInfo,
        repoUrl,
        setRepoUrl,
        stateFilter,
        setStateFilter,
        maxIssues,
        setMaxIssues,
        duplicateThreshold,
        setDuplicateThreshold,
        loading,
        error,
        clearError: () => setError(""),
        triageData,
        selectedIssueNumber,
        setSelectedIssueNumber,
        analyzeRepo,
        recommendations,
        recLoading,
        recError,
        setRecError,
        generateRecommendation,
      }}
    >
      {children}
    </TriageContext.Provider>
  );
}

export function useTriage() {
  const ctx = useContext(TriageContext);
  if (!ctx) {
    throw new Error("useTriage must be used inside a TriageProvider");
  }
  return ctx;
}
