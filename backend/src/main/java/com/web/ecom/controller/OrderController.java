package com.web.ecom.controller;

import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.web.ecom.dto.OrderResponse;
import com.web.ecom.dto.PlaceOrderRequest;
import com.web.ecom.dto.RazorpayOrderResponse;
import com.web.ecom.dto.VerifyPaymentRequest;
import com.web.ecom.service.OrderService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/customer/orders")
public class OrderController {

    private final OrderService orderService;

    public OrderController(OrderService orderService) {
        this.orderService = orderService;
    }

    @PostMapping
    public ResponseEntity<OrderResponse> placeOrder(
            @Valid @RequestBody PlaceOrderRequest request,
            Authentication authentication) {

        OrderResponse response = orderService.placeOrder(
                request, authentication);

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(response);
    }
   
    @GetMapping
    public ResponseEntity<List<OrderResponse>> getOrderHistory(
            Authentication authentication) {

        List<OrderResponse> orders =
                orderService.getOrderHistory(authentication);

        return ResponseEntity.ok(orders);
    }
   
    @GetMapping("/{orderId}")
    public ResponseEntity<OrderResponse> getOrderDetails(
            @PathVariable Long orderId,
            Authentication authentication) {

        OrderResponse response = orderService.getOrderDetails(
                orderId, authentication);

        return ResponseEntity.ok(response);
    }
   
    @PatchMapping("/{orderId}/cancel")
    public ResponseEntity<OrderResponse> cancelOrder(
            @PathVariable Long orderId,
            Authentication authentication) {

        OrderResponse response = orderService.cancelOrder(
                orderId, authentication);

        return ResponseEntity.ok(response);
    }
   
    @PostMapping("/razorpay/create")
    public ResponseEntity<RazorpayOrderResponse> createRazorpayOrder(
            @RequestBody Map<String, Object> body,
            Authentication authentication) {

        if (authentication == null || !authentication.isAuthenticated()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Please login first to continue");
        }

        Object rawId = body != null ? body.get("addressId") : null;
        Long addressId = rawId instanceof Number ? ((Number) rawId).longValue() : null;
        if (addressId == null || addressId <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Valid addressId is required");
        }

        RazorpayOrderResponse response = orderService.createRazorpayOrder(addressId, authentication);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @PostMapping("/razorpay/verify")
    public ResponseEntity<OrderResponse> verifyRazorpayPayment(
            @RequestBody VerifyPaymentRequest request,
            Authentication authentication) {

        if (authentication == null || !authentication.isAuthenticated()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Please login first to verify payment");
        }

        OrderResponse response = orderService.verifyRazorpayPayment(request, authentication);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/admin")
    public ResponseEntity<List<OrderResponse>> getAllOrders(
            Authentication authentication) {

        List<OrderResponse> orders = orderService.getAllOrders();

        return ResponseEntity.ok(orders);
    }
}