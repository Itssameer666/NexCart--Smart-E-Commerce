import axios from "axios";

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8080"
).replace(/\/+$/, "");

export function resolveBackendImageUrl(rawPath, fallback = "") {
  if (!rawPath || typeof rawPath !== "string") return fallback;
  const trimmed = rawPath.trim();
  if (!trimmed) return fallback;
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("data:") ||
    trimmed.startsWith("blob:") ||
    trimmed.startsWith("/")
  ) {
    return trimmed;
  }
  return `${API_BASE_URL}/uploads/products/${trimmed}`;
}

const api = axios.create({
  baseURL: `${API_BASE_URL}/`,
  withCredentials: true,
  timeout: 10000,
  headers: {
    "Content-Type": "application/json"
  }
});

// Automatically handle multipart/form-data for FormData payloads
api.interceptors.request.use((config) => {
  if (config.data instanceof FormData) {
    if (typeof config.headers?.delete === 'function') {
      config.headers.delete('Content-Type');
    } else if (config.headers) {
      delete config.headers['Content-Type'];
    }
  }
  return config;
});

// Broadcast session-expired event whenever backend rejects with 401
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const reqUrl = String(error?.config?.url || '');
    const isAuthAttempt =
      reqUrl.includes('/api/auth/login') || reqUrl.includes('/api/auth/register');

    if (status === 401 && !isAuthAttempt && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('nexcart:session-expired'));
    }
    return Promise.reject(error);
  }
);

export default api;
