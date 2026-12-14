const API_BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");

async function handleResponse(response) {
  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const message =
      (data && (data.detail || data.message)) ||
      `Request failed with HTTP ${response.status}`;
    const err = new Error(typeof message === "string" ? message : JSON.stringify(message));
    err.status = response.status;
    throw err;
  }
  return data;
}

export async function fetchHealth() {
  const res = await fetch(`${API_BASE}/api/health`);
  return handleResponse(res);
}

export async function fetchModelInfo() {
  const res = await fetch(`${API_BASE}/api/model-info`);
  return handleResponse(res);
}

export async function triageRepository({
  repoUrl,
  state = "open",
  maxIssues = 30,
  duplicateThreshold = 0.45,
}) {
  const res = await fetch(`${API_BASE}/api/triage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      repo_url: repoUrl,
      state,
      max_issues: maxIssues,
      duplicate_threshold: duplicateThreshold,
    }),
  });
  return handleResponse(res);
}

export async function requestMaintainerRecommendation(issueNumber, payload) {
  const res = await fetch(`${API_BASE}/api/issues/${issueNumber}/recommend`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return handleResponse(res);
}
