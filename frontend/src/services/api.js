import axios from "axios";

const API_BASE = "http://localhost:8000";

const api = axios.create({
  baseURL: API_BASE,
  headers: {
    "Content-Type": "application/json",
  },
});

// Attach Authorization header if JWT token exists
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("ph_token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Session expired or account removed: clear the login and send the user to the login page.
// Login/register calls are excluded so a wrong password shows its own message instead.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url || "";
    if (error.response?.status === 401 && !url.includes("/auth/login") && !url.includes("/auth/register")) {
      logoutUser();
      if (!window.location.pathname.startsWith("/login")) {
        window.location.assign("/login?expired=1");
      }
    }
    return Promise.reject(error);
  }
);

// A readable message from any API error (FastAPI returns a string, or a list for validation errors)
export function errorMessage(err, fallback = "Something went wrong. Please try again.") {
  const detail = err?.response?.data?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail) && detail.length) {
    return detail.map((d) => String(d?.msg || d).replace(/^Value error, /, "")).join(" ");
  }
  if (!err?.response) return "Cannot reach the server. Is the backend running?";
  return fallback;
}

export function isAdminUser(user) {
  const role = String(user?.role || "").toLowerCase();
  return role === "admin" || role === "system administrator";
}

export async function checkHealth() {
  const resp = await api.get("/health");
  return resp.data;
}

export async function loginUser(usernameOrEmail, password) {
  const resp = await api.post("/api/v1/auth/login", {
    username_or_email: usernameOrEmail,
    password,
  });
  if (resp.data?.access_token) {
    localStorage.setItem("ph_token", resp.data.access_token);
    localStorage.setItem("ph_user", JSON.stringify(resp.data.user));
  }
  return resp.data;
}

export async function registerUser(userData) {
  const resp = await api.post("/api/v1/auth/register", userData);
  if (resp.data?.access_token) {
    localStorage.setItem("ph_token", resp.data.access_token);
    localStorage.setItem("ph_user", JSON.stringify(resp.data.user));
  }
  return resp.data;
}

export async function getMe() {
  const resp = await api.get("/api/v1/auth/me");
  return resp.data;
}

export function logoutUser() {
  localStorage.removeItem("ph_token");
  localStorage.removeItem("ph_user");
  localStorage.removeItem("ph_view_as_user"); // the next login starts in its own role's view
}

export function getCurrentUser() {
  const userStr = localStorage.getItem("ph_user");
  if (!userStr) return null;
  try {
    return JSON.parse(userStr);
  } catch {
    return null;
  }
}

export async function getDocuments() {
  const resp = await api.get("/api/v1/knowledge/documents");
  return resp.data;
}

export async function uploadDocument(file, metadata = {}) {
  const formData = new FormData();
  formData.append("file", file);
  if (metadata.title) formData.append("title", metadata.title);
  if (metadata.source) formData.append("source", metadata.source);
  if (metadata.topic) formData.append("topic", metadata.topic);
  if (metadata.year) formData.append("year", metadata.year);

  const resp = await api.post("/api/v1/knowledge/upload", formData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  });
  return resp.data;
}

export async function updateDocument(docId, fields) {
  const resp = await api.patch(`/api/v1/knowledge/documents/${docId}`, fields);
  return resp.data;
}

export async function deleteDocument(docId) {
  const resp = await api.delete(`/api/v1/knowledge/documents/${docId}`);
  return resp.data;
}

export async function processQuery(queryText) {
  const resp = await api.post("/api/v1/chat/query", { query: queryText });
  return resp.data;
}



export async function getHistory(limit = 50) {
  const resp = await api.get("/api/v1/chat/history", { params: { limit } });
  return resp.data;
}

export async function deleteHistoryItem(historyId) {
  const resp = await api.delete(`/api/v1/chat/history/${historyId}`);
  return resp.data;
}

export async function clearHistory() {
  const resp = await api.delete("/api/v1/chat/history");
  return resp.data;
}

export async function getEvaluationSummary() {
  const resp = await api.get("/api/v1/evaluation/summary");
  return resp.data;
}

export async function getAnalyticsSummary() {
  const resp = await api.get("/api/v1/analytics/summary");
  return resp.data;
}

export async function getSystemHealth() {
  const resp = await api.get("/api/v1/status/health");
  return resp.data;
}

export async function browseEvidence({ q = "", docId = "", source = "", limit = 20, offset = 0 } = {}) {
  const resp = await api.get("/api/v1/evidence/browse", { params: { q, doc_id: docId, source, limit, offset } });
  return resp.data;
}

export async function searchEvidence(query, topK = 10) {
  const resp = await api.get("/api/v1/evidence/search", { params: { query, top_k: topK } });
  return resp.data;
}

// Admin Panel
export async function getAdminOverview() {
  return (await api.get("/api/v1/admin/overview")).data;
}

export async function getAdminUsers() {
  return (await api.get("/api/v1/admin/users")).data;
}

export async function setUserRole(username, role) {
  return (await api.patch(`/api/v1/admin/users/${encodeURIComponent(username)}`, { role })).data;
}

export async function deleteUserAccount(username) {
  return (await api.delete(`/api/v1/admin/users/${encodeURIComponent(username)}`)).data;
}

export async function getAdminActivity(limit = 30) {
  return (await api.get("/api/v1/admin/activity", { params: { limit } })).data;
}

// "View as user": an admin can preview the normal-user interface. Only the screens change;
// the server still knows the account is an admin.
const VIEW_KEY = "ph_view_as_user";

export function isViewingAsUser() {
  try {
    return isAdminUser(getCurrentUser()) && localStorage.getItem(VIEW_KEY) === "1";
  } catch {
    return false;
  }
}

export function setViewAsUser(on) {
  try {
    if (on) localStorage.setItem(VIEW_KEY, "1");
    else localStorage.removeItem(VIEW_KEY);
  } catch {
    /* storage blocked */
  }
}

// Which interface to show: admins get the console unless they switched to the user view
export function showsAdminUI(user = getCurrentUser()) {
  return isAdminUser(user) && !isViewingAsUser();
}

// Keep the cached user (name, email) in step with the server after a profile change
function storeUser(fields) {
  const current = getCurrentUser() || {};
  localStorage.setItem("ph_user", JSON.stringify({ ...current, ...fields }));
}

export async function updateProfile(fields) {
  const resp = await api.patch("/api/v1/auth/me", fields);
  storeUser({ full_name: resp.data.full_name, email: resp.data.email });
  return resp.data;
}

export async function changePassword(currentPassword, newPassword) {
  const resp = await api.post("/api/v1/auth/change-password", { current_password: currentPassword, new_password: newPassword });
  return resp.data;
}

export async function deleteAccount(password) {
  const resp = await api.post("/api/v1/auth/delete-account", { password });
  logoutUser();
  return resp.data;
}

export async function getMyStats() {
  const resp = await api.get("/api/v1/chat/stats");
  return resp.data;
}

export async function getPublicHighlights() {
  const resp = await api.get("/api/v1/evaluation/public");
  return resp.data;
}

export async function getPricing() {
  const resp = await api.get("/api/v1/commercial/pricing");
  return resp.data;
}

// Where each role lands after login (and when opening /app)
export function homePathFor(user) {
  return showsAdminUI(user) ? "/app/overview" : "/app/home";
}

export async function getCommercialPlan() {
  const resp = await api.get("/api/v1/commercial/plan");
  return resp.data;
}

export default api;
