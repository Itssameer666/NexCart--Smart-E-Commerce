package com.web.ecom.controller;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.web.ecom.dto.AddToCartRequest;
import com.web.ecom.dto.CartResponse;
import com.web.ecom.dto.MergeCartRequest;
import com.web.ecom.service.CartService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/customer/cart")
public class CartController {

    private final CartService cartService;

    public CartController(CartService cartService) {
        this.cartService = cartService;
    }

    // Add product to cart
    @PostMapping("/items")
    public ResponseEntity<CartResponse> addProductToCart(@Valid @RequestBody AddToCartRequest request,
            Authentication authentication) {

        CartResponse response = cartService.addProductToCart(request, authentication);

        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    // View logged-in customer's cart
    @GetMapping
    public ResponseEntity<CartResponse> getCart(Authentication authentication) {

        CartResponse response = cartService.getCart(authentication);

        return ResponseEntity.ok(response);
    }

    @PutMapping("/items/{cartItemId}")
    public ResponseEntity<CartResponse> updateCartItemQuantity(@PathVariable Long cartItemId,
            @RequestParam Integer quantity, Authentication authentication) {

        CartResponse response = cartService.updateCartItemQuantity(cartItemId, quantity, authentication);

        return ResponseEntity.ok(response);
    }

    @DeleteMapping("/items/{cartItemId}")
    public ResponseEntity<CartResponse> removeCartItem(@PathVariable Long cartItemId, Authentication authentication) {

        CartResponse response = cartService.removeCartItem(cartItemId, authentication);

        return ResponseEntity.ok(response);
    }
   

    // Merge guest cart into logged-in customer's cart
    @PostMapping("/merge")
    public ResponseEntity<CartResponse> mergeGuestCart(
            @Valid @RequestBody MergeCartRequest request,
            Authentication authentication) {

        CartResponse response =
                cartService.mergeGuestCart(request.getItems(), authentication);

        return ResponseEntity.ok(response);
    }


}