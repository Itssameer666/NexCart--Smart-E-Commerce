import api from "./api.js";

export function loginUser(credentials) {
  return api.post('/api/auth/login', credentials);
}

export function registerCustomer(credentials) {
  return api.post('/api/auth/register', credentials);
}

export async function checkBackendSession() {
  try {
    const res = await api.get('/api/auth/me');
    if (res?.data && res.data.authenticated !== false && res.data.email) {
      return res.data;
    }
    return null;
  } catch (err) {
    const status = err?.response?.status;
    // If running a backend build without /api/auth/me, verify HttpSession via /api/customer/profile (without ?email= param)
    if (status === 404) {
      try {
        const profRes = await api.get('/api/customer/profile');
        if (profRes?.data?.email) {
          return profRes.data;
        }
      } catch {
        return null;
      }
    }
    return null;
  }
}

export function getCustomerProfile() {
  const user = getUserSession();
  const emailParam = user?.email ? `?email=${encodeURIComponent(user.email)}` : '';
  return api.get(`/api/customer/profile${emailParam}`);
}

export function updateCustomerProfile(profile) {
  const user = getUserSession();
  const currentEmailParam = user?.email ? `?currentEmail=${encodeURIComponent(user.email)}` : '';
  return api.put(`/api/customer/profile${currentEmailParam}`, {
    name: profile.name,
    email: profile.email,
    phone: profile.phone || '',
    password: profile.password || undefined,
  });
}

export function getAdminProfile() {
  const user = getUserSession();
  const emailParam = user?.email ? `?email=${encodeURIComponent(user.email)}` : '';
  return api.get(`/api/admin/profile${emailParam}`);
}

export function updateAdminProfile(profile) {
  const user = getUserSession();
  const currentEmailParam = user?.email ? `?currentEmail=${encodeURIComponent(user.email)}` : '';
  return api.put(`/api/admin/profile${currentEmailParam}`, {
    name: profile.name,
    email: profile.email,
    phone: profile.phone || '',
    password: profile.password || undefined,
  });
}

export function getAllAdminUsers() {
  return api.get('/api/admin/users');
}

export function saveUserSession(user) {
  sessionStorage.setItem('shopeaseUser', JSON.stringify(user));
}

export function getUserSession() {
  try {
    const user = sessionStorage.getItem('shopeaseUser');
    return user ? JSON.parse(user) : null;
  } catch {
    return null;
  }
}

export function clearUserSession() {
  try {
    sessionStorage.removeItem('shopeaseUser');
    localStorage.removeItem('aurelia_user_v1');
  } catch {
    // ignore
  }
}

export function logout() {
  return api.post('/api/auth/logout');
}
