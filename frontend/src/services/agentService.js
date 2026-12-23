import api from './api';

const AI_TIMEOUT_MS = 45000;
const CUSTOMER_SESSION_KEY_STORAGE = 'nexcart_ai_customer_session_key';
const ADMIN_SESSION_KEY_STORAGE = 'nexcart_ai_admin_session_key';

export function getStoredSessionKey(assistantType = 'CUSTOMER') {
  try {
    const key = assistantType === 'ADMIN' ? ADMIN_SESSION_KEY_STORAGE : CUSTOMER_SESSION_KEY_STORAGE;
    return localStorage.getItem(key) || '';
  } catch {
    return '';
  }
}

export function setStoredSessionKey(sessionKey, assistantType = 'CUSTOMER') {
  try {
    const key = assistantType === 'ADMIN' ? ADMIN_SESSION_KEY_STORAGE : CUSTOMER_SESSION_KEY_STORAGE;
    if (sessionKey) {
      localStorage.setItem(key, sessionKey);
    } else {
      localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage quota / private mode issues
  }
}

export async function getAgentStatus() {
  const response = await api.get('/api/agent/status');
  return response.data;
}

export async function sendCustomerMessage({
  message,
  sessionKey,
  confirmAction = null,
  confirmOrderId = null,
}) {
  const payload = {
    message,
    sessionKey: sessionKey || getStoredSessionKey('CUSTOMER') || null,
  };
  if (confirmAction !== null) {
    payload.confirmAction = confirmAction;
  }
  if (confirmOrderId !== null) {
    payload.confirmOrderId = confirmOrderId;
  }

  const response = await api.post('/api/agent/chat', payload, {
    timeout: AI_TIMEOUT_MS,
  });
  if (response.data?.sessionKey) {
    setStoredSessionKey(response.data.sessionKey, 'CUSTOMER');
  }
  return response.data;
}

export async function getCustomerHistory(sessionKey = null) {
  const resolvedKey = sessionKey || getStoredSessionKey('CUSTOMER');
  const params = resolvedKey ? { sessionKey: resolvedKey } : undefined;
  const response = await api.get('/api/agent/history', { params });
  if (response.data?.sessionKey) {
    setStoredSessionKey(response.data.sessionKey, 'CUSTOMER');
  }
  return response.data;
}

export async function clearCustomerHistory(sessionKey = null) {
  const resolvedKey = sessionKey || getStoredSessionKey('CUSTOMER');
  setStoredSessionKey('', 'CUSTOMER');
  if (!resolvedKey) {
    return { cleared: true };
  }
  const response = await api.delete(`/api/agent/history/${encodeURIComponent(resolvedKey)}`);
  return response.data;
}

export async function sendAdminMessage({ message, sessionKey }) {
  const payload = {
    message,
    sessionKey: sessionKey || getStoredSessionKey('ADMIN') || null,
  };
  const response = await api.post('/api/admin/agent/chat', payload, {
    timeout: AI_TIMEOUT_MS,
  });
  if (response.data?.sessionKey) {
    setStoredSessionKey(response.data.sessionKey, 'ADMIN');
  }
  return response.data;
}

export async function getAdminHistory(sessionKey = null) {
  const resolvedKey = sessionKey || getStoredSessionKey('ADMIN');
  const params = resolvedKey ? { sessionKey: resolvedKey } : undefined;
  const response = await api.get('/api/admin/agent/history', { params });
  if (response.data?.sessionKey) {
    setStoredSessionKey(response.data.sessionKey, 'ADMIN');
  }
  return response.data;
}

export async function clearAdminHistory(sessionKey = null) {
  const resolvedKey = sessionKey || getStoredSessionKey('ADMIN');
  setStoredSessionKey('', 'ADMIN');
  if (!resolvedKey) {
    return { cleared: true };
  }
  const response = await api.delete(`/api/admin/agent/history/${encodeURIComponent(resolvedKey)}`);
  return response.data;
}
