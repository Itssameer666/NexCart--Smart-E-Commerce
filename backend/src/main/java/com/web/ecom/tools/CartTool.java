package com.web.ecom.tools;

import java.util.LinkedHashMap;
import java.util.Map;

import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import com.web.ecom.dto.AddToCartRequest;
import com.web.ecom.dto.CartItemResponse;
import com.web.ecom.dto.CartResponse;
import com.web.ecom.service.CartService;

@Component
public class CartTool {

    private final CartService cartService;

    public CartTool(CartService cartService) {
        this.cartService = cartService;
    }

    public Map<String, Object> viewCart(Authentication authentication) {
        if (!isAuthenticated(authentication)) {
            return authRequiredResponse("Please sign in first to view your shopping bag.");
        }
        try {
            CartResponse cart = cartService.getCart(authentication);
            return buildCartResult(true, "Cart retrieved successfully.", cart);
        } catch (ResponseStatusException ex) {
            return errorResponse(ex.getReason() != null ? ex.getReason() : ex.getMessage());
        }
    }

    public Map<String, Object> addToCart(Long productId, Integer quantity, Authentication authentication) {
        if (!isAuthenticated(authentication)) {
            return authRequiredResponse("Please sign in to add products to your shopping bag.");
        }
        if (productId == null || productId <= 0) {
            return errorResponse("A valid productId is required to add to cart.");
        }
        int safeQty = (quantity == null || quantity <= 0) ? 1 : quantity;

        try {
            AddToCartRequest request = new AddToCartRequest();
            request.setProductId(productId);
            request.setQuantity(safeQty);
            CartResponse cart = cartService.addProductToCart(request, authentication);
            return buildCartResult(true, "Product added to your shopping bag.", cart);
        } catch (ResponseStatusException ex) {
            return errorResponse(ex.getReason() != null ? ex.getReason() : ex.getMessage());
        }
    }

    public Map<String, Object> updateCart(
            Long cartItemId,
            Long productId,
            Integer quantity,
            Authentication authentication) {

        if (!isAuthenticated(authentication)) {
            return authRequiredResponse("Please sign in first to update your shopping bag.");
        }
        if (quantity == null || quantity < 0) {
            return errorResponse("Quantity must be 0 or greater.");
        }

        try {
            Long resolvedCartItemId = resolveCartItemId(cartItemId, productId, authentication);
            if (resolvedCartItemId == null) {
                return errorResponse("Item not found in your shopping bag.");
            }

            CartResponse cart = (quantity == 0)
                    ? cartService.removeCartItem(resolvedCartItemId, authentication)
                    : cartService.updateCartItemQuantity(resolvedCartItemId, quantity, authentication);

            String msg = (quantity == 0)
                    ? "Item removed from your shopping bag."
                    : "Shopping bag quantity updated.";
            return buildCartResult(true, msg, cart);
        } catch (ResponseStatusException ex) {
            return errorResponse(ex.getReason() != null ? ex.getReason() : ex.getMessage());
        }
    }

    public Map<String, Object> removeFromCart(
            Long cartItemId,
            Long productId,
            Authentication authentication) {

        if (!isAuthenticated(authentication)) {
            return authRequiredResponse("Please sign in first to remove items from your shopping bag.");
        }

        try {
            Long resolvedCartItemId = resolveCartItemId(cartItemId, productId, authentication);
            if (resolvedCartItemId == null) {
                return errorResponse("Item not found in your shopping bag.");
            }
            CartResponse cart = cartService.removeCartItem(resolvedCartItemId, authentication);
            return buildCartResult(true, "Item removed from your shopping bag.", cart);
        } catch (ResponseStatusException ex) {
            return errorResponse(ex.getReason() != null ? ex.getReason() : ex.getMessage());
        }
    }

    private Long resolveCartItemId(Long cartItemId, Long productId, Authentication authentication) {
        CartResponse currentCart = cartService.getCart(authentication);
        if (currentCart == null || currentCart.getItems() == null) {
            return null;
        }
        if (cartItemId != null && cartItemId > 0) {
            for (CartItemResponse item : currentCart.getItems()) {
                if (cartItemId.equals(item.getCartItemId())) {
                    return item.getCartItemId();
                }
            }
        }
        if (productId != null && productId > 0) {
            for (CartItemResponse item : currentCart.getItems()) {
                if (productId.equals(item.getProductId())) {
                    return item.getCartItemId();
                }
            }
        }
        return null;
    }

    private boolean isAuthenticated(Authentication authentication) {
        return authentication != null
                && authentication.isAuthenticated()
                && authentication.getName() != null
                && !"anonymousUser".equalsIgnoreCase(authentication.getName());
    }

    private Map<String, Object> buildCartResult(boolean success, String message, CartResponse cart) {
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("success", success);
        result.put("message", message);
        result.put("cart", cart);
        result.put("totalQuantity", cart != null ? cart.getTotalQuantity() : 0);
        result.put("subtotal", cart != null ? cart.getSubtotal() : 0);
        return result;
    }

    private Map<String, Object> authRequiredResponse(String message) {
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("success", false);
        result.put("requiresAuth", true);
        result.put("error", message);
        return result;
    }

    private Map<String, Object> errorResponse(String message) {
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("success", false);
        result.put("error", message);
        return result;
    }
}
