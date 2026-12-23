import axios from "axios";

const api = axios.create({
  baseURL: 'http://localhost:8080/',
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
