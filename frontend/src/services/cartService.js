import api from "./api";
import { getUserSession } from "./auth";

function getEmailParam() {
  const user = getUserSession();
  return user?.email ? `email=${encodeURIComponent(user.email)}` : '';
}

function withEmail(url) {
  const param = getEmailParam();
  if (!param) return url;
  return url.includes('?') ? `${url}&${param}` : `${url}?${param}`;
}

// Get logged-in user's cart
export function getCart() {
  return api.get(withEmail("/api/customer/cart"));
}

// Add product to cart
export function addToCart(productId, quantity = 1) {
  return api.post(
    withEmail("/api/customer/cart/items"),
    {
      productId: Number(productId),
      quantity: Math.max(1, Number(quantity) || 1),
    }
  );
}

// Update a cart line item's quantity
export function updateCartItem(cartItemId, quantity) {
  return api.put(
    withEmail(`/api/customer/cart/items/${cartItemId}`),
    { quantity: Number(quantity) },
    {
      params: { quantity: Number(quantity) },
    }
  );
}

// Remove cart item
export function removeCartItem(cartItemId) {
  return api.delete(withEmail(`/api/customer/cart/items/${cartItemId}`));
}

// Clear whole cart
export function clearCart() {
  return api.delete(withEmail("/api/customer/cart/clear"));
}
