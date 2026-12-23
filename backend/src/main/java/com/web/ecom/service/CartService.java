package com.web.ecom.service;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.web.ecom.dto.CartItemResponse;
import com.web.ecom.dto.CartResponse;
import com.web.ecom.dto.AddToCartRequest;
import com.web.ecom.model.Cart;
import com.web.ecom.model.CartItem;
import com.web.ecom.model.Product;
import com.web.ecom.model.User;
import com.web.ecom.repository.CartItemRepository;
import com.web.ecom.repository.CartRepository;
import com.web.ecom.repository.ProductRepository;
import com.web.ecom.repository.UserRepository;

@Service
public class CartService {

    private final CartRepository cartRepository;
    private final CartItemRepository cartItemRepository;
    private final ProductRepository productRepository;
    private final UserRepository userRepository;

    public CartService(CartRepository cartRepository, CartItemRepository cartItemRepository,
            ProductRepository productRepository, UserRepository userRepository) {

        this.cartRepository = cartRepository;
        this.cartItemRepository = cartItemRepository;
        this.productRepository = productRepository;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public CartResponse getCart(Authentication authentication) {

        User user = getLoggedInUser(authentication);

        Cart cart = cartRepository.findByUser_Id(user.getId()).orElse(null);

        if (cart == null) {
            CartResponse response = new CartResponse();
            response.setCartId(null);
            response.setItems(new ArrayList<>());
            response.setTotalQuantity(0);
            response.setSubtotal(BigDecimal.ZERO);

            return response;
        }

        return buildCartResponse(cart);
    }

    // Add product to the logged-in customer's cart
    @Transactional
    public CartResponse addProductToCart(AddToCartRequest request, Authentication authentication) {

        User user = getLoggedInUser(authentication);

        Cart cart = getOrCreateCart(user);

        addProductToExistingCart(cart, request);

        return buildCartResponse(cart);
    }

    // Add product to the logged-in customer's cart
//    @Transactional
//    public CartResponse addProductToCart(AddToCartRequest request, Authentication authentication) {
//
//        // Find logged-in customer using email
//        User user = getLoggedInUser(authentication);
//
//        // Find or create customer's cart
//        Cart cart = getOrCreateCart(user);
//
//        // Find requested product
//        Product product = productRepository.findById(request.getProductId())
//                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Product not found"));
//
//        // Check whether product has stock
//        if (product.getStockQuantity() == null || product.getStockQuantity() < 1) {
//
//            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Product is currently out of stock");
//        }
//
//        // Check whether product already exists in cart
//        CartItem cartItem = cartItemRepository.findByCart_IdAndProduct_Id(cart.getId(), product.getId()).orElse(null);
//
//        int newQuantity;
//
//        if (cartItem != null) {
//
//            // Increase existing product quantity
//            newQuantity = cartItem.getQuantity() + request.getQuantity();
//
//        } else {
//
//            // First time adding this product
//            newQuantity = request.getQuantity();
//
//            cartItem = new CartItem();
//            cartItem.setCart(cart);
//            cartItem.setProduct(product);
//        }
//
//        // Validate requested quantity against available stock
//        if (newQuantity > product.getStockQuantity()) {
//
//            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
//                    "Only " + product.getStockQuantity() + " units are available in stock");
//        }
//
//        cartItem.setQuantity(newQuantity);
//
//        // Save cart item
//        cartItemRepository.save(cartItem);
//
//        // Keep the in-memory cart list updated
//        if (!cart.getItems().contains(cartItem)) {
//            cart.getItems().add(cartItem);
//        }
//
//        // Return updated cart details
//        return buildCartResponse(cart);
//    }

    // Find the currently logged-in customer
    private User getLoggedInUser(Authentication authentication) {

        if (authentication == null || !authentication.isAuthenticated()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Please login first");
        }

        String email = authentication.getName();

        return userRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Customer account not found"));
    }

    // Find existing cart or create a new one
    private Cart getOrCreateCart(User user) {

        return cartRepository.findByUser_Id(user.getId()).orElseGet(() -> {

            Cart newCart = new Cart();
            newCart.setUser(user);

            newCart.setItems(new ArrayList<>());

            return cartRepository.save(newCart);
        });
    }

    // Convert cart entity into response DTO
    private CartResponse buildCartResponse(Cart cart) {

        List<CartItemResponse> itemResponses = new ArrayList<>();

        BigDecimal subtotal = BigDecimal.ZERO;
        int totalQuantity = 0;

        for (CartItem item : cart.getItems()) {

            Product product = item.getProduct();

            BigDecimal lineTotal = product.getPrice().multiply(BigDecimal.valueOf(item.getQuantity()));

            CartItemResponse response = new CartItemResponse();

            response.setCartItemId(item.getId());
            response.setProductId(product.getId());
            response.setProductName(product.getProductName());
            response.setImagePath(product.getImagePath());
            response.setPrice(product.getPrice());
            response.setQuantity(item.getQuantity());
            response.setAvailablesStock(product.getStockQuantity());
            response.setLineTotal(lineTotal);

            itemResponses.add(response);

            subtotal = subtotal.add(lineTotal);
            totalQuantity += item.getQuantity();
        }

        CartResponse cartResponse = new CartResponse();

        cartResponse.setCartId(cart.getId());
        cartResponse.setItems(itemResponses);
        cartResponse.setTotalQuantity(totalQuantity);
        cartResponse.setSubtotal(subtotal);

        return cartResponse;
    }

    @Transactional
    public CartResponse updateCartItemQuantity(Long cartItemId, Integer quantity, Authentication authentication) {

        // Validate quantity
        if (quantity == null || quantity <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Quantity must be greater than zero");
        }

        // Get logged-in customer
        User user = getLoggedInUser(authentication);

        // Find customer's cart
        Cart cart = cartRepository.findByUser_Id(user.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Cart not found"));

        // Find cart item
        CartItem cartItem = cart.getItems().stream().filter(item -> item.getId().equals(cartItemId)).findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Cart item not found"));

        // Check product stock
        Product product = cartItem.getProduct();

        if (product.getStockQuantity() == null || quantity > product.getStockQuantity()) {

            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Available stock is only " + product.getStockQuantity());
        }

        // Update quantity
        cartItem.setQuantity(quantity);

        cartItemRepository.save(cartItem);

        // Return updated cart
        return buildCartResponse(cart);
    }

    @Transactional
    public CartResponse removeCartItem(Long cartItemId, Authentication authentication) {

        // Get logged-in customer
        User user = getLoggedInUser(authentication);

        // Find customer's cart
        Cart cart = cartRepository.findByUser_Id(user.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Cart not found"));

        // Find cart item belonging to this customer's cart
        CartItem cartItem = cart.getItems().stream().filter(item -> item.getId().equals(cartItemId)).findFirst()
                .orElseThrow(
                        () -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Cart item not found in your cart"));

        // Remove item from cart
        cart.getItems().remove(cartItem);

        // Return updated cart
        return buildCartResponse(cart);
    }
   

    // Common logic for adding or increasing a cart item
    private void addProductToExistingCart(
            Cart cart,
            AddToCartRequest request) {
       
        if (request == null
                || request.getProductId() == null
                || request.getProductId() <= 0
                || request.getQuantity() == null
                || request.getQuantity() <= 0) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid product ID or quantity");
        }

        Product product = productRepository.findById(request.getProductId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Product not found: " + request.getProductId()));

        if (product.getStockQuantity() == null
                || product.getStockQuantity() < 1) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    product.getProductName() + " is currently out of stock");
        }

        CartItem cartItem = cartItemRepository
                .findByCart_IdAndProduct_Id(cart.getId(), product.getId())
                .orElse(null);

        int newQuantity;

        if (cartItem != null) {

            newQuantity = cartItem.getQuantity() + request.getQuantity();

        } else {

            newQuantity = request.getQuantity();

            cartItem = new CartItem();
            cartItem.setCart(cart);
            cartItem.setProduct(product);
        }

        if (newQuantity > product.getStockQuantity()) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Only " + product.getStockQuantity()
                            + " units of " + product.getProductName()
                            + " are available in stock");
        }

        cartItem.setQuantity(newQuantity);

        cartItemRepository.save(cartItem);

        if (!cart.getItems().contains(cartItem)) {
            cart.getItems().add(cartItem);
        }
    }


// Merge guest cart into the logged-in customer's database cart
    @Transactional
    public CartResponse mergeGuestCart(List<AddToCartRequest> guestItems, Authentication authentication) {

        User user = getLoggedInUser(authentication);

        Cart cart = getOrCreateCart(user);

        for (AddToCartRequest request : guestItems) {

            addProductToExistingCart(cart, request);
        }

        return buildCartResponse(cart);
    }

}