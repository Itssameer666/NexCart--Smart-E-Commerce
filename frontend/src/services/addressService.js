import api from './api';
import { getUserSession } from './auth';

function withEmail(url) {
  const user = getUserSession();
  if (!user?.email) return url;
  const param = `email=${encodeURIComponent(user.email)}`;
  return url.includes('?') ? `${url}&${param}` : `${url}?${param}`;
}

export function getMyAddresses() {
  return api.get(withEmail('/api/customer/addresses'));
}

export function addAddress(addressData) {
  return api.post(withEmail('/api/customer/addresses'), addressData);
}

export function updateAddress(addressId, addressData) {
  return api.put(withEmail(`/api/customer/addresses/${addressId}`), addressData);
}

export function setDefaultAddress(addressId) {
  return api.patch(withEmail(`/api/customer/addresses/${addressId}/default`));
}

export function deleteAddress(addressId) {
  return api.delete(withEmail(`/api/customer/addresses/${addressId}`));
}
