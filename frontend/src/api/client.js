const PRODUCTION_API_BASE_URL = "https://fixora-wx6x.onrender.com";
const OWNER_REPO_SEGMENT_RE = /^[A-Za-z0-9_.-]+$/;
const COLD_START_HINT_MS = 4000;

function isLocalhostUrl(url) {
  return /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?(\/|$)/i.test(url);
}

/**
 * Resolve the backend API base URL.
 * Production builds never allow localhost/relative fallback and default to the Render backend.
 * Local development leaves VITE_API_BASE_URL empty unless overridden so Vite's /api proxy works.
 */
export function resolveApiBaseUrl() {
  const envUrl = (import.meta.env.VITE_API_BASE_URL || "").trim().replace(/\/+$/, "");
  if (import.meta.env.PROD) {
    if (!envUrl || isLocalhostUrl(envUrl)) {
      return PRODUCTION_API_BASE_URL;
    }
    return envUrl;
  }
  return envUrl;
}

export const API_BASE_URL = resolveApiBaseUrl();

export class ApiError extends Error {
  constructor(message, { status = null, code = "API_ERROR", isColdStartLikely = false } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.isColdStartLikely = isColdStartLikely;
  }
}

/**
 * Validate a public GitHub repository URL or owner/repo shorthand before calling the API.
 * Mirrors the backend's parse_github_repo_url rules so valid inputs always pass through.
 */
export function validateGithubRepoInput(rawInput) {
  const cleaned = (rawInput || "").trim();
  if (!cleaned) {
    return {
      valid: false,
      error: "Please enter a public GitHub repository URL or owner/repo (e.g. pallets/flask).",
    };
  }

  if (
    !cleaned.includes("://") &&
    !cleaned.toLowerCase().startsWith("github.com/") &&
    !cleaned.toLowerCase().startsWith("www.github.com/")
  ) {
    const parts = cleaned.replace(/^\/+|\/+$/g, "").split("/").filter(Boolean);
    if (
      parts.length === 2 &&
      parts.every((part) => OWNER_REPO_SEGMENT_RE.test(part) && part !== "." && part !== "..")
    ) {
      const repo = parts[1].replace(/\.git$/i, "");
      if (repo && repo !== "." && repo !== "..") {
        return { valid: true, normalized: cleaned };
      }
    }
    return {
      valid: false,
      error: "Invalid repository format. Use 'https://github.com/owner/repo' or 'owner/repo'.",
    };
  }

  const candidate = cleaned.includes("://") ? cleaned : `https://${cleaned}`;
  let parsed;
  try {
    parsed = new URL(candidate);
  } catch {
    return {
      valid: false,
      error: "Invalid repository URL. Use 'https://github.com/owner/repo' or 'owner/repo'.",
    };
  }

  if (parsed.username || parsed.password) {
    return {
      valid: false,
      error: "Repository URLs with embedded credentials are not allowed.",
    };
  }

  const host = (parsed.hostname || "").toLowerCase();
  if (host !== "github.com" && host !== "www.github.com") {
    return {
      valid: false,
      error: "Only public github.com repository URLs are supported.",
    };
  }

  const pathParts = parsed.pathname.replace(/^\/+|\/+$/g, "").split("/").filter(Boolean);
  if (pathParts.length < 2) {
    return {
      valid: false,
      error:
        "Repository URL must include both owner and repository name (e.g. https://github.com/pallets/flask).",
    };
  }

  const owner = pathParts[0];
  const repo = pathParts[1].replace(/\.git$/i, "");
  if (
    !repo ||
    owner === "." ||
    owner === ".." ||
    repo === "." ||
    repo === ".." ||
    !OWNER_REPO_SEGMENT_RE.test(owner) ||
    !OWNER_REPO_SEGMENT_RE.test(repo)
  ) {
    return {
      valid: false,
      error: "Repository owner or name contains invalid characters.",
    };
  }

  return { valid: true, normalized: cleaned };
}

function extractErrorMessage(data, status) {
  if (data && typeof data === "object") {
    if (typeof data.detail === "string" && data.detail.trim()) {
      return data.detail.trim();
    }
    if (Array.isArray(data.detail) && data.detail.length > 0) {
      const messages = data.detail
        .map((item) => (item && typeof item.msg === "string" ? item.msg : null))
        .filter(Boolean);
      if (messages.length > 0) {
        return messages.join("; ");
      }
    }
    if (typeof data.message === "string" && data.message.trim()) {
      return data.message.trim();
    }
  }

  if (status === 502 || status === 503 || status === 504) {
    return `The backend service is waking up or temporarily unavailable (HTTP ${status}). Please wait a moment and try again.`;
  }
  return `Request failed with HTTP ${status}.`;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function requestJson(
  path,
  {
    method = "GET",
    body,
    timeoutMs = 65000,
    retries = 0,
    onSlowRequest,
  } = {}
) {
  let attempt = 0;

  while (true) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    const slowId = onSlowRequest ? setTimeout(() => onSlowRequest(), COLD_START_HINT_MS) : null;

    try {
      const headers = { Accept: "application/json" };
      if (body !== undefined) {
        headers["Content-Type"] = "application/json";
      }

      const response = await fetch(`${API_BASE_URL}${path}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });

      let data = null;
      try {
        data = await response.json();
      } catch {
        data = null;
      }

      if (!response.ok) {
        const isTransient = [502, 503, 504].includes(response.status);
        if (isTransient && attempt < retries) {
          attempt += 1;
          await sleep(2000);
          continue;
        }
        throw new ApiError(extractErrorMessage(data, response.status), {
          status: response.status,
          code: "HTTP_ERROR",
          isColdStartLikely: isTransient,
        });
      }

      if (data === null) {
        throw new ApiError(
          "Received an unexpected non-JSON response from the backend API.",
          { status: response.status, code: "INVALID_RESPONSE" }
        );
      }

      return data;
    } catch (err) {
      if (err instanceof ApiError) {
        throw err;
      }

      if (err?.name === "AbortError") {
        throw new ApiError(
          "Request timed out while waiting for the backend. If the Render service was sleeping, wait a few seconds and retry.",
          { code: "TIMEOUT", isColdStartLikely: true }
        );
      }

      if (attempt < retries) {
        attempt += 1;
        await sleep(2000);
        continue;
      }

      throw new ApiError(
        "Network error: unable to reach the Fixora backend. Check your internet connection or wait a few seconds if the Render server is waking up.",
        { code: "NETWORK_ERROR", isColdStartLikely: true }
      );
    } finally {
      clearTimeout(timeoutId);
      if (slowId) clearTimeout(slowId);
    }
  }
}

export async function fetchHealth({ onSlowRequest } = {}) {
  return requestJson("/api/health", {
    method: "GET",
    timeoutMs: 65000,
    retries: 1,
    onSlowRequest,
  });
}

export async function fetchModelInfo({ onSlowRequest } = {}) {
  return requestJson("/api/model-info", {
    method: "GET",
    timeoutMs: 65000,
    retries: 1,
    onSlowRequest,
  });
}

export async function triageRepository({
  repoUrl,
  state = "open",
  maxIssues = 30,
  duplicateThreshold = 0.45,
  onSlowRequest,
}) {
  return requestJson("/api/triage", {
    method: "POST",
    timeoutMs: 90000,
    retries: 0,
    onSlowRequest,
    body: {
      repo_url: repoUrl,
      state,
      max_issues: maxIssues,
      duplicate_threshold: duplicateThreshold,
    },
  });
}

export async function requestMaintainerRecommendation(
  issueNumber,
  payload,
  { onSlowRequest } = {}
) {
  return requestJson(`/api/issues/${issueNumber}/recommend`, {
    method: "POST",
    timeoutMs: 65000,
    retries: 0,
    onSlowRequest,
    body: payload,
  });
}
