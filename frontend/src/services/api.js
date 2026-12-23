const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

export function getToken() {
  return localStorage.getItem("smartCareToken");
}

export function saveSession(data) {
  localStorage.setItem("smartCareToken", data.token);
  localStorage.setItem("smartCareUser", JSON.stringify(data.user));
}

export function clearSession() {
  localStorage.removeItem("smartCareToken");
  localStorage.removeItem("smartCareUser");
}

export async function apiRequest(endpoint, options = {}) {
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${API_URL}${endpoint}`, { ...options, headers });
  } catch {
    throw new Error("Cannot connect to SmartCare API. Make sure the backend is running on port 5000.");
  }

  const data = await response.json().catch(() => ({}));
  if (response.status === 401) {
    clearSession();
    window.dispatchEvent(new Event("smartcare:session-expired"));
    throw new Error(data.message || "Session expired. Please log in again.");
  }
  if (!response.ok) throw new Error(data.message || `Request failed (${response.status}).`);
  return data;
}

export const apiGet = (path) => apiRequest(path);
export const apiPost = (path, body) => apiRequest(path, { method: "POST", body: JSON.stringify(body) });
export const apiPut = (path, body) => apiRequest(path, { method: "PUT", body: JSON.stringify(body) });
export const apiDelete = (path) => apiRequest(path, { method: "DELETE" });
