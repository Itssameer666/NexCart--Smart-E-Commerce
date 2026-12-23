import api from './api';
import { getUserSession } from './auth';

function withEmail(url) {
  const user = getUserSession();
  if (!user?.email) return url;
  const param = `email=${encodeURIComponent(user.email)}`;
  return url.includes('?') ? `${url}&${param}` : `${url}?${param}`;
}

export function placeOrder(orderPayload) {
  return api.post(withEmail('/api/customer/orders'), orderPayload);
}

export function createRazorpayOrder(addressId) {
  return api.post(withEmail('/api/customer/orders/razorpay/create'), {
    addressId: Number(addressId),
  });
}

export function verifyRazorpayPayment(verificationPayload) {
  return api.post(withEmail('/api/customer/orders/razorpay/verify'), verificationPayload);
}

export function getOrderHistory() {
  return api.get(withEmail('/api/customer/orders'));
}

export function getOrderDetails(orderId) {
  return api.get(withEmail(`/api/customer/orders/${orderId}`));
}

export function cancelOrder(orderId) {
  return api.patch(withEmail(`/api/customer/orders/${orderId}/cancel`));
}

export async function getAllAdminOrders() {
  try {
    const res = await api.get('/api/admin/orders');
    if (res && Array.isArray(res.data)) return res;
  } catch {
    // fallback to /api/customer/orders/admin
  }
  return api.get('/api/customer/orders/admin');
}

export function updateAdminOrderStatus(orderId, orderStatus) {
  return api.patch(`/api/admin/orders/${orderId}/status`, {
    orderStatus: String(orderStatus).trim().toUpperCase(),
  });
}

export function refundAndCancelAdminOrder(orderId) {
  return api.patch(`/api/admin/orders/${orderId}/refund-cancel`);
}

export function reconcileAdminRefund(orderId) {
  return api.patch(`/api/admin/orders/${orderId}/refund/reconcile`);
}
