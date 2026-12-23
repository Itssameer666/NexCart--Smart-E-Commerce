package com.web.ecom.controller;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.razorpay.RazorpayException;
import com.web.ecom.dto.CustomerResponse;
import com.web.ecom.dto.OrderResponse;
import com.web.ecom.dto.UpdateOrderStatusRequest;
import com.web.ecom.service.OrderService;
import com.web.ecom.service.UserService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/admin")
public class AdminOrderController {

	private final OrderService orderService;
	private final UserService userService;

	public AdminOrderController(OrderService orderService, UserService userService) {

		this.orderService = orderService;
		this.userService = userService;
	}

// View all customer orders (Admin only)
	@GetMapping("/orders")
	public ResponseEntity<List<OrderResponse>> getAllOrders(Authentication authentication) {

		List<OrderResponse> orders = orderService.getAllOrders();

		return ResponseEntity.ok(orders);
	}

// Update order status (Admin only)
	@PatchMapping("/orders/{orderId}/status")
	public ResponseEntity<OrderResponse> updateOrderStatus(@PathVariable Long orderId,
			@Valid @RequestBody UpdateOrderStatusRequest request) {

		OrderResponse response = orderService.updateOrderStatus(orderId, request);

		return ResponseEntity.status(HttpStatus.OK).body(response);
	}

// View all registered customers (Admin only)
	@GetMapping("/customers")
	public ResponseEntity<List<CustomerResponse>> getAllCustomers() {

		List<CustomerResponse> customers = userService.getAllCustomers();

		return ResponseEntity.ok(customers);
	}

// Request full Razorpay refund and cancel order (Admin only)
	@PatchMapping("/orders/{orderId}/refund-cancel")
	public ResponseEntity<OrderResponse> refundAndCancelOrder(@PathVariable Long orderId) throws RazorpayException {

		OrderResponse response = orderService.requestRefundAndCancelOrder(orderId);

		return ResponseEntity.ok(response);
	}

// Reconcile Razorpay refund status (Admin only)
	@PatchMapping("/orders/{orderId}/refund/reconcile")
	public ResponseEntity<OrderResponse> reconcileRefund(@PathVariable Long orderId) throws RazorpayException {

		OrderResponse response = orderService.reconcileRefundStatus(orderId);

		return ResponseEntity.ok(response);
	}
}