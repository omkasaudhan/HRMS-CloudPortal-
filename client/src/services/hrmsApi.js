/**
 * HTTP API client for communicating with the ExpressJS HRMS backend.
 */

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";
const AUTH_TOKEN_KEY = "hrms_auth_token";
const AUTH_USER_KEY = "hrms_auth_user";

export class ApiError extends Error {
  constructor(message, { status = 0, isNetworkError = false } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.isNetworkError = isNetworkError;
  }
}

export function getAuthToken() {
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY) || "";
  } catch {
    return "";
  }
}

export function setAuthSession(token, user) {
  try {
    if (token) localStorage.setItem(AUTH_TOKEN_KEY, token);
    if (user) localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function clearAuthSession() {
  try {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem(AUTH_USER_KEY);
  } catch {
    // Ignore storage errors
  }
}

function buildQuery(params = {}) {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      searchParams.set(key, String(value));
    }
  });
  const qs = searchParams.toString();
  return qs ? `?${qs}` : "";
}

async function request(path, options = {}) {
  const token = getAuthToken();
  const headers = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
      signal: options.signal || AbortSignal.timeout(4000),
    });
  } catch (err) {
    throw new ApiError(err.message || "Unable to reach HRMS server.", {
      isNetworkError: true,
    });
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new ApiError(
      data?.message || `Request failed with status ${response.status}`,
      { status: response.status, isNetworkError: false },
    );
  }

  return data;
}

export const authApi = {
  login: (credentials) =>
    request("/auth/login", {
      method: "POST",
      body: JSON.stringify(credentials),
    }),
  signup: (payload) =>
    request("/auth/signup", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  me: () => request("/auth/me"),
  changePassword: (payload) =>
    request("/auth/change-password", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};

export const employeesApi = {
  list: (params) => request(`/employees${buildQuery(params)}`),
  create: (payload) =>
    request("/employees", { method: "POST", body: JSON.stringify(payload) }),
  update: (id, payload) =>
    request(`/employees/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  toggleStatus: (id, status) =>
    request(`/employees/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify(status ? { status } : {}),
    }),
  remove: (id) => request(`/employees/${id}`, { method: "DELETE" }),
};

export const attendanceApi = {
  list: (params) => request(`/attendance${buildQuery(params)}`),
  mark: (payload) =>
    request("/attendance", { method: "POST", body: JSON.stringify(payload) }),
  initialize: (date) =>
    request("/attendance/initialize", {
      method: "POST",
      body: JSON.stringify({ date }),
    }),
  update: (id, payload) =>
    request(`/attendance/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  updateStatus: (id, status) =>
    request(`/attendance/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),
  remove: (id) => request(`/attendance/${id}`, { method: "DELETE" }),
};

export const projectsApi = {
  list: (params) => request(`/projects${buildQuery(params)}`),
  create: (payload) =>
    request("/projects", { method: "POST", body: JSON.stringify(payload) }),
  update: (id, payload) =>
    request(`/projects/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  adjustProgress: (id, payload) =>
    request(`/projects/${id}/progress`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  remove: (id) => request(`/projects/${id}`, { method: "DELETE" }),
};

export const reportsApi = {
  summary: (params) => request(`/reports/summary${buildQuery(params)}`),
};

export const settingsApi = {
  get: () => request("/settings"),
  update: (payload) =>
    request("/settings", { method: "PUT", body: JSON.stringify(payload) }),
  reset: () => request("/settings/reset", { method: "POST" }),
};
