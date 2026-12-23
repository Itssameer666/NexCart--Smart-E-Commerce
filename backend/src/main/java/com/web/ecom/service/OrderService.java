package com.web.ecom.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

import org.json.JSONObject;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.server.ResponseStatusException;
import java.util.stream.Collectors;

import com.razorpay.RazorpayClient;
import com.razorpay.RazorpayException;
import com.razorpay.Refund;
import com.razorpay.Utils;
import com.web.ecom.dto.OrderItemResponse;
import com.web.ecom.dto.OrderResponse;
import com.web.ecom.dto.PlaceOrderRequest;
import com.web.ecom.dto.RazorpayOrderResponse;
import com.web.ecom.dto.UpdateOrderStatusRequest;
import com.web.ecom.dto.VerifyPaymentRequest;
import com.web.ecom.model.Address;
import com.web.ecom.model.Cart;
import com.web.ecom.model.CartItem;
import com.web.ecom.model.Order;
import com.web.ecom.model.OrderItem;
import com.web.ecom.model.Payment;
import com.web.ecom.model.Product;
import com.web.ecom.model.User;
import com.web.ecom.repository.AddressRepository;
import com.web.ecom.repository.CartRepository;
import com.web.ecom.repository.OrderRepository;
import com.web.ecom.repository.PaymentRepository;
import com.web.ecom.repository.ProductRepository;
import com.web.ecom.repository.UserRepository;

@Service
public class OrderService {

	private final OrderRepository orderRepository;
	private final CartRepository cartRepository;
	private final UserRepository userRepository;
	private final AddressRepository addressRepository;
	private final PaymentRepository paymentRepository;
	private final EmailService emailService;
	private final RazorpayClient razorpayClient;
	private final ProductRepository productRepository;

	@Value("${razorpay.key.id}")
	private String razorpayKeyId;

	@Value("${razorpay.key.secret}")
	private String razorpayKeySecret;

	@Value("${razorpay.webhook.secret}")
	private String razorpayWebhookSecret;

	public OrderService(OrderRepository orderRepository, CartRepository cartRepository, UserRepository userRepository,
			AddressRepository addressRepository, PaymentRepository paymentRepository, EmailService emailService,
			RazorpayClient razorpayClient, ProductRepository productRepository) {

		this.orderRepository = orderRepository;
		this.cartRepository = cartRepository;
		this.userRepository = userRepository;
		this.addressRepository = addressRepository;
		this.paymentRepository = paymentRepository;
		this.emailService = emailService;
		this.razorpayClient = razorpayClient;
		this.productRepository = productRepository;
	}

	@Transactional
	public OrderResponse placeOrder(PlaceOrderRequest request, Authentication authentication) {

		// 1. Find logged-in customer
		User user = userRepository.findByEmail(authentication.getName())
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

		// Find selected address belonging to logged-in customer
		Address selectedAddress = addressRepository.findByIdAndUser_Id(request.getAddressId(), user.getId())
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Delivery address not found"));

		// 2. Find customer's cart
		Cart cart = cartRepository.findByUser_Id(user.getId())
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Cart not found"));

		// 3. Check whether cart is empty
		if (cart.getItems().isEmpty()) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Your cart is empty");
		}

		// 4. Validate payment method
		if (!"COD".equalsIgnoreCase(request.getPaymentMethod())) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Only Cash on Delivery is supported currently");
		}

		// 5. Create order
		Order order = new Order();
		order.setUser(user);
		order.setPaymentMethod("COD");
		order.setOrderStatus("PENDING");
		order.setDeliveryFullName(selectedAddress.getFullName());
		order.setDeliveryPhone(selectedAddress.getPhone());
		order.setDeliveryAddressLine(selectedAddress.getAddressLine());
		order.setDeliveryCity(selectedAddress.getCity());
		order.setDeliveryState(selectedAddress.getState());
		order.setDeliveryPincode(selectedAddress.getPincode());

		BigDecimal totalAmount = BigDecimal.ZERO;
		List<OrderItemResponse> responseItems = new ArrayList<>();

		// 6. Process each cart item
		for (CartItem cartItem : cart.getItems()) {

			Product product = cartItem.getProduct();
			Integer quantity = cartItem.getQuantity();

			// Check stock availability
			if (product.getStockQuantity() < quantity) {
				throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
						"Insufficient stock for: " + product.getProductName());
			}

			// Calculate item total
			BigDecimal purchasePrice = product.getPrice();

			BigDecimal lineTotal = purchasePrice.multiply(BigDecimal.valueOf(quantity));

			totalAmount = totalAmount.add(lineTotal);

			// Create order item
			OrderItem orderItem = new OrderItem();
			orderItem.setProduct(product);
			orderItem.setQuantity(quantity);
			orderItem.setPurchasePrice(purchasePrice);
			orderItem.setOrder(order);

			order.getItems().add(orderItem);

			// Reduce product stock
			product.setStockQuantity(product.getStockQuantity() - quantity);

			// Prepare item response
			OrderItemResponse itemResponse = new OrderItemResponse();
			itemResponse.setProductId(product.getId());
			itemResponse.setProductName(product.getProductName());
			itemResponse.setQuantity(quantity);
			itemResponse.setPurchasePrice(purchasePrice);
			itemResponse.setLineTotal(lineTotal);

			responseItems.add(itemResponse);
		}

		// 7. Set total amount
		order.setTotalAmount(totalAmount);

		// Create payment record for this order
		Payment payment = new Payment();

		payment.setPaymentMethod("COD");
		payment.setAmount(totalAmount);
		payment.setPaymentStatus("PENDING");

		// Set both sides of the relationship
		payment.setOrder(order);
		order.setPayment(payment);

		// Make the selected address the customer's default
		List<Address> customerAddresses = addressRepository.findByUser_IdOrderByDefaultAddressDescIdDesc(user.getId());

		for (Address address : customerAddresses) {
			address.setDefaultAddress(false);
		}

		selectedAddress.setDefaultAddress(true);

		addressRepository.saveAll(customerAddresses);

		// 8. Save order and its items
		Order savedOrder = orderRepository.save(order);

		// 9. Clear cart after successful order placement
		cart.getItems().clear();

		// 10. Prepare final response
		OrderResponse response = new OrderResponse();
		response.setOrderId(savedOrder.getId());
		response.setOrderDate(savedOrder.getOrderDate());
		response.setTotalAmount(savedOrder.getTotalAmount());
		response.setPaymentMethod(savedOrder.getPaymentMethod());
		response.setOrderStatus(savedOrder.getOrderStatus());
		response.setItems(responseItems);
		response.setDeliveryFullName(savedOrder.getDeliveryFullName());
		response.setDeliveryPhone(savedOrder.getDeliveryPhone());
		response.setDeliveryAddressLine(savedOrder.getDeliveryAddressLine());
		response.setDeliveryCity(savedOrder.getDeliveryCity());
		response.setDeliveryState(savedOrder.getDeliveryState());
		response.setDeliveryPincode(savedOrder.getDeliveryPincode());

		// Prepare order confirmation email
		String customerEmail = user.getEmail();

		String subject = "ShopEase Order Confirmation - Order #" + savedOrder.getId();

		String emailContent = buildOrderConfirmationEmail(savedOrder, responseItems);

		// Send email only after the database transaction commits
		TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {

			@Override
			public void afterCommit() {

				emailService.sendHtmlEmail(customerEmail, subject, emailContent);
			}
		});

		return response;

	}

	@Transactional(readOnly = true)
	public List<OrderResponse> getOrderHistory(Authentication authentication) {

		// Find logged-in customer
		User user = userRepository.findByEmail(authentication.getName())
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

		// Find all orders of this customer
		List<Order> orders = orderRepository.findByUser_IdOrderByOrderDateDesc(user.getId());

		// Convert Order entities into OrderResponse DTOs
		return orders.stream().map(this::buildOrderResponse).collect(Collectors.toList());
	}

	private OrderResponse buildOrderResponse(Order order) {

		OrderResponse response = new OrderResponse();

		response.setOrderId(order.getId());
		response.setOrderDate(order.getOrderDate());
		response.setTotalAmount(order.getTotalAmount());
		response.setPaymentMethod(order.getPaymentMethod());
		response.setOrderStatus(order.getOrderStatus());
		response.setDeliveryFullName(order.getDeliveryFullName());
		response.setDeliveryPhone(order.getDeliveryPhone());
		response.setDeliveryAddressLine(order.getDeliveryAddressLine());
		response.setDeliveryCity(order.getDeliveryCity());
		response.setDeliveryState(order.getDeliveryState());
		response.setDeliveryPincode(order.getDeliveryPincode());

		List<OrderItemResponse> items = new ArrayList<>();

		for (OrderItem orderItem : order.getItems()) {

			OrderItemResponse itemResponse = new OrderItemResponse();

			itemResponse.setProductId(orderItem.getProduct().getId());
			itemResponse.setProductName(orderItem.getProduct().getProductName());
			itemResponse.setQuantity(orderItem.getQuantity());
			itemResponse.setPurchasePrice(orderItem.getPurchasePrice());

			BigDecimal lineTotal = orderItem.getPurchasePrice().multiply(BigDecimal.valueOf(orderItem.getQuantity()));

			itemResponse.setLineTotal(lineTotal);

			items.add(itemResponse);
		}

		response.setItems(items);

		return response;
	}

	@Transactional(readOnly = true)
	public OrderResponse getOrderDetails(Long orderId, Authentication authentication) {

		User user = userRepository.findByEmail(authentication.getName())
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

		Order order = orderRepository.findByIdAndUser_Id(orderId, user.getId())
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found"));

		return buildOrderResponse(order);
	}

	@Transactional
	public OrderResponse cancelOrder(Long orderId, Authentication authentication) {

		User user = userRepository.findByEmail(authentication.getName())
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

		// Lock the customer's order
		Order order = orderRepository.findByIdAndUser_IdForUpdate(orderId, user.getId())
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found"));

		if (!"PENDING".equalsIgnoreCase(order.getOrderStatus())) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
					"You can cancel an order only while it is pending admin confirmation.");
		}

		Payment payment = paymentRepository.findByOrder_Id(order.getId())
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment record not found"));

		if ("RAZORPAY".equalsIgnoreCase(payment.getPaymentMethod())
				&& "PAID".equalsIgnoreCase(payment.getPaymentStatus())) {

			throw new ResponseStatusException(HttpStatus.CONFLICT,
					"This order has already been paid online. Refund processing is required before cancellation.");
		}

		// Restore stock exactly once
		restoreProductStock(order);

		order.setOrderStatus("CANCELLED");

		Order cancelledOrder = orderRepository.save(order);

		return buildOrderResponse(cancelledOrder);
	}

	@Transactional(readOnly = true)
	public List<OrderResponse> getAllOrders() {

		List<Order> orders = orderRepository.findAll();

		return orders.stream().map(this::buildOrderResponse).collect(Collectors.toList());
	}

	@Transactional
	public OrderResponse updateOrderStatus(Long orderId, UpdateOrderStatusRequest request) {

		// 1. Find order
		Order order = orderRepository.findById(orderId)
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found"));

		// 2. Get current and requested status
		String currentStatus = order.getOrderStatus().trim().toUpperCase();
		String newStatus = request.getOrderStatus().trim().toUpperCase();

		// 3. Validate allowed status values
		List<String> allowedStatuses = List.of("PENDING", "CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED",
				"CANCELLED", "REJECTED");

		if (!allowedStatuses.contains(newStatus)) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid order status");
		}

		// 4. Validate status transitions
		boolean validTransition = false;

		switch (currentStatus) {

		case "PENDING":
			validTransition = newStatus.equals("CONFIRMED") || newStatus.equals("REJECTED")
					|| newStatus.equals("CANCELLED");
			break;

		case "CONFIRMED":
			validTransition = newStatus.equals("PROCESSING") || newStatus.equals("REJECTED")
					|| newStatus.equals("CANCELLED");
			break;

		case "PROCESSING":
			validTransition = newStatus.equals("SHIPPED") || newStatus.equals("CANCELLED");
			break;

		case "SHIPPED":
			validTransition = newStatus.equals("DELIVERED");
			break;

		default:
			validTransition = false;
		}

		if (!validTransition) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
					"Cannot change order status from " + currentStatus + " to " + newStatus);
		}

		// 5. Find payment record
		Payment payment = paymentRepository.findByOrder_Id(order.getId())
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment record not found"));

		// 6. Prevent cancellation or rejection of already-paid online orders
		if (("CANCELLED".equals(newStatus) || "REJECTED".equals(newStatus))
				&& "RAZORPAY".equalsIgnoreCase(payment.getPaymentMethod())
				&& "PAID".equalsIgnoreCase(payment.getPaymentStatus())) {

			throw new ResponseStatusException(HttpStatus.CONFLICT,
					"This order has already been paid. Process a refund before cancelling or rejecting it.");
		}

		// 7. Validate online payment before delivery
		if ("DELIVERED".equals(newStatus) && "RAZORPAY".equalsIgnoreCase(payment.getPaymentMethod())
				&& !"PAID".equalsIgnoreCase(payment.getPaymentStatus())) {

			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Online payment has not been verified");
		}

		// 8. Restore product stock when admin rejects or cancels an order
		if ("CANCELLED".equals(newStatus) || "REJECTED".equals(newStatus)) {
			restoreProductStock(order);
		}

		// 9. Update payment status
		if ("DELIVERED".equals(newStatus)) {

			// COD payment is collected on delivery
			if ("COD".equalsIgnoreCase(payment.getPaymentMethod())) {

				payment.setPaymentStatus("PAID");
				payment.setPaymentDate(LocalDateTime.now());
			}

			paymentRepository.save(payment);

		} else if ("CANCELLED".equals(newStatus) || "REJECTED".equals(newStatus)) {

			// Mark only unpaid payments as cancelled.
			// Never overwrite a successful payment.
			if (!"PAID".equalsIgnoreCase(payment.getPaymentStatus())) {

				payment.setPaymentStatus("CANCELLED");
				paymentRepository.save(payment);
			}
		}

		// 10. Update order status
		order.setOrderStatus(newStatus);

		Order updatedOrder = orderRepository.save(order);

		// 11. Send delivery confirmation email after transaction commits
		if ("DELIVERED".equals(newStatus)) {

			String customerEmail = updatedOrder.getUser().getEmail();

			String subject = "ShopEase - Your Order #" + updatedOrder.getId() + " Has Been Delivered";

			String emailContent = buildDeliveryConfirmationEmail(updatedOrder);

			TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {

				@Override
				public void afterCommit() {

					emailService.sendHtmlEmail(customerEmail, subject, emailContent);
				}
			});
		}

		// 12. Return updated order response
		return buildOrderResponse(updatedOrder);
	}

	private String buildOrderConfirmationEmail(Order order, List<OrderItemResponse> items) {

		StringBuilder productRows = new StringBuilder();

		for (OrderItemResponse item : items) {

			productRows.append("<tr>").append("<td style='padding:10px;border:1px solid #ddd;'>")
					.append(escapeHtml(item.getProductName())).append("</td>")

					.append("<td style='padding:10px;border:1px solid #ddd;'>").append(item.getQuantity())
					.append("</td>")

					.append("<td style='padding:10px;border:1px solid #ddd;'>").append(item.getPurchasePrice())
					.append("</td>")

					.append("<td style='padding:10px;border:1px solid #ddd;'>").append(item.getLineTotal())
					.append("</td>").append("</tr>");
		}

		return """
				<!DOCTYPE html>
				<html>
				<body style="font-family:Arial,sans-serif;color:#333;">

				    <div style="max-width:650px;margin:auto;padding:20px;">

				        <h2 style="color:#2563eb;">ShopEase</h2>

				        <h3>Thank you for your order!</h3>

				        <p>Dear %s,</p>

				        <p>
				            Your order has been placed successfully.
				            Thank you for shopping with ShopEase.
				        </p>

				        <hr>

				        <h3>Order Information</h3>

				        <p><b>Order ID:</b> #%s</p>
				        <p><b>Order Date:</b> %s</p>
				        <p><b>Order Status:</b> %s</p>
				        <p><b>Payment Method:</b> %s</p>

				        <h3>Ordered Products</h3>

				        <table style="width:100%%;border-collapse:collapse;">
				            <thead>
				                <tr style="background-color:#f1f5f9;">
				                    <th style="padding:10px;border:1px solid #ddd;">Product</th>
				                    <th style="padding:10px;border:1px solid #ddd;">Quantity</th>
				                    <th style="padding:10px;border:1px solid #ddd;">Price</th>
				                    <th style="padding:10px;border:1px solid #ddd;">Total</th>
				                </tr>
				            </thead>

				            <tbody>
				                %s
				            </tbody>
				        </table>

				        <h3 style="text-align:right;">
				            Total Amount: ₹%s
				        </h3>

				        <hr>

				        <h3>Delivery Address</h3>

				        <p><b>Name:</b> %s</p>
				        <p><b>Phone:</b> %s</p>
				        <p>
				            <b>Address:</b> %s, %s, %s - %s
				        </p>

				        <hr>

				        <p>
				            We will notify you when your order is delivered.
				        </p>

				        <p>
				            Regards,<br>
				            <b>ShopEase Team</b>
				        </p>

				    </div>

				</body>
				</html>
				""".formatted(escapeHtml(order.getDeliveryFullName()), order.getId(), order.getOrderDate(),
				escapeHtml(order.getOrderStatus()), escapeHtml(order.getPaymentMethod()), productRows.toString(),
				order.getTotalAmount(), escapeHtml(order.getDeliveryFullName()), escapeHtml(order.getDeliveryPhone()),
				escapeHtml(order.getDeliveryAddressLine()), escapeHtml(order.getDeliveryCity()),
				escapeHtml(order.getDeliveryState()), escapeHtml(order.getDeliveryPincode()));
	}

	private String escapeHtml(String value) {

		if (value == null) {
			return "";
		}

		return value.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\"", "&quot;")
				.replace("'", "&#39;");
	}

	private String buildDeliveryConfirmationEmail(Order order) {

		return """
				<!DOCTYPE html>
				<html>
				<body style="font-family: Arial, sans-serif; color: #333;">

				    <div style="max-width: 650px; margin: auto; padding: 20px;">

				        <h2 style="color: #2563eb;">ShopEase</h2>

				        <h3>Your Order Has Been Delivered!</h3>

				        <p>Dear %s,</p>

				        <p>
				            We're happy to inform you that your order has been
				            successfully delivered.
				        </p>

				        <hr>

				        <h3>Order Details</h3>

				        <p><b>Order ID:</b> #%s</p>
				        <p><b>Order Date:</b> %s</p>
				        <p><b>Order Status:</b> %s</p>
				        <p><b>Payment Method:</b> %s</p>

				        <h3>Total Amount: ₹%s</h3>

				        <hr>

				        <h3>Delivery Address</h3>

				        <p><b>Name:</b> %s</p>
				        <p><b>Phone:</b> %s</p>
				        <p><b>Address:</b> %s, %s, %s - %s</p>

				        <hr>

				        <p>Thank you for shopping with ShopEase!</p>

				        <p>
				            Regards,<br>
				            <b>ShopEase Team</b>
				        </p>

				    </div>

				</body>
				</html>
				""".formatted(escapeHtml(order.getDeliveryFullName()), order.getId(), order.getOrderDate(),
				escapeHtml(order.getOrderStatus()), escapeHtml(order.getPaymentMethod()), order.getTotalAmount(),
				escapeHtml(order.getDeliveryFullName()), escapeHtml(order.getDeliveryPhone()),
				escapeHtml(order.getDeliveryAddressLine()), escapeHtml(order.getDeliveryCity()),
				escapeHtml(order.getDeliveryState()), escapeHtml(order.getDeliveryPincode()));
	}

	private void restoreProductStock(Order order) {

		// Prevent duplicate stock restoration
		if (order.isStockReleased()) {
			return;
		}

		// Group quantities by product ID.
		// TreeMap keeps product IDs sorted to reduce deadlock risk.
		Map<Long, Integer> productQuantities = new TreeMap<>();

		for (OrderItem orderItem : order.getItems()) {

			Long productId = orderItem.getProduct().getId();

			productQuantities.merge(productId, orderItem.getQuantity(), Integer::sum);
		}

		// Lock products in sorted order and restore stock
		for (Map.Entry<Long, Integer> entry : productQuantities.entrySet()) {

			Product product = productRepository.findByIdForUpdate(entry.getKey()).orElseThrow(
					() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Product not found while restoring stock"));

			product.setStockQuantity(product.getStockQuantity() + entry.getValue());
		}

		// Mark stock as restored
		order.setStockReleased(true);
	}

	@Transactional
	public RazorpayOrderResponse createRazorpayOrder(Long addressId, Authentication authentication) {

		// 1. Find logged-in customer
		User user = userRepository.findByEmail(authentication.getName())
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

		// 2. Find customer's delivery address
		Address address = addressRepository.findById(addressId)
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Address not found"));

		if (!address.getUser().getId().equals(user.getId())) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Invalid delivery address");
		}

		// 3. Find customer's cart
		Cart cart = cartRepository.findByUser_Id(user.getId())
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Cart not found"));

		if (cart.getItems().isEmpty()) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Your cart is empty");
		}

		// Create a stable snapshot of cart items
		List<CartItem> cartItems = new ArrayList<>(cart.getItems());

		// 4. Sort products by ID to reduce database deadlock risk
		cartItems.sort(Comparator.comparing(item -> item.getProduct().getId()));

		// 5. Lock products and validate stock
		BigDecimal totalAmount = BigDecimal.ZERO;

		List<Product> lockedProducts = new ArrayList<>();

		for (CartItem cartItem : cartItems) {

			if (cartItem.getQuantity() == null || cartItem.getQuantity() <= 0) {
				throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid product quantity");
			}

			Product product = productRepository.findByIdForUpdate(cartItem.getProduct().getId())
					.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Product not found"));

			if (product.getStockQuantity() == null || product.getStockQuantity() < cartItem.getQuantity()) {

				throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
						product.getProductName() + " is out of stock");
			}

			// Calculate price using the latest database price
			BigDecimal itemTotal = product.getPrice().multiply(BigDecimal.valueOf(cartItem.getQuantity()));

			totalAmount = totalAmount.add(itemTotal);

			lockedProducts.add(product);
		}

		totalAmount = totalAmount.setScale(2, RoundingMode.HALF_UP);

		// 6. Create local order
		Order order = new Order();

		order.setUser(user);
		order.setOrderDate(LocalDateTime.now());
		order.setTotalAmount(totalAmount);
		order.setPaymentMethod("RAZORPAY");
		order.setOrderStatus("PAYMENT_PENDING");

		// Save delivery address snapshot
		order.setDeliveryFullName(address.getFullName());
		order.setDeliveryPhone(address.getPhone());
		order.setDeliveryAddressLine(address.getAddressLine());
		order.setDeliveryCity(address.getCity());
		order.setDeliveryState(address.getState());
		order.setDeliveryPincode(address.getPincode());

		// 7. Create order items and reserve stock
		List<OrderItem> orderItems = new ArrayList<>();

		for (int i = 0; i < cartItems.size(); i++) {

			CartItem cartItem = cartItems.get(i);
			Product product = lockedProducts.get(i);

			OrderItem orderItem = new OrderItem();

			orderItem.setOrder(order);
			orderItem.setProduct(product);
			orderItem.setQuantity(cartItem.getQuantity());
			orderItem.setPurchasePrice(product.getPrice());

			orderItems.add(orderItem);

			// Reserve stock for this pending order
			product.setStockQuantity(product.getStockQuantity() - cartItem.getQuantity());
		}

		order.setItems(orderItems);

		// Save local order and generate its ID
		orderRepository.save(order);

		// 8. Create pending payment record
		Payment payment = new Payment();

		payment.setOrder(order);
		payment.setPaymentMethod("RAZORPAY");
		payment.setAmount(totalAmount);
		payment.setPaymentStatus("PENDING");

		// 9. Convert rupees into paise
		int amountInPaise = totalAmount.movePointRight(2).intValueExact();

		try {

			// 10. Create Razorpay order
			JSONObject options = new JSONObject();

			options.put("amount", amountInPaise);
			options.put("currency", "INR");
			options.put("receipt", "order_" + order.getId());

			com.razorpay.Order razorpayOrder = razorpayClient.orders.create(options);

			String razorpayOrderId = razorpayOrder.get("id");

			// 11. Save Razorpay order ID
			payment.setRazorpayOrderId(razorpayOrderId);

			paymentRepository.save(payment);

			// 12. Clear cart after creating payment order
			cart.getItems().clear();

			// 13. Prepare response for React
			RazorpayOrderResponse response = new RazorpayOrderResponse();

			response.setOrderId(order.getId());
			response.setRazorpayOrderId(razorpayOrderId);
			response.setKeyId(razorpayKeyId);
			response.setAmount(amountInPaise);
			response.setCurrency("INR");

			return response;

		} catch (RazorpayException e) {

			// Throwing this unchecked exception causes transaction rollback
			throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Unable to create Razorpay order");
		}
	}

	@Transactional
	public OrderResponse verifyRazorpayPayment(VerifyPaymentRequest request, Authentication authentication) {

		User user = userRepository.findByEmail(authentication.getName())
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

		Order order = orderRepository.findByIdAndUser_Id(request.getOrderId(), user.getId())
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found"));

		Payment payment = paymentRepository.findByOrder_Id(order.getId())
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment record not found"));

		if (request.getRazorpayOrderId() == null || request.getRazorpayPaymentId() == null
				|| request.getRazorpaySignature() == null) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Payment details are incomplete");
		}

		if (!request.getRazorpayOrderId().equals(payment.getRazorpayOrderId())) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid Razorpay order ID");
		}

		try {
			// 1. Verify payment signature
			String payload = request.getRazorpayOrderId() + "|" + request.getRazorpayPaymentId();

			boolean validSignature = Utils.verifySignature(payload, request.getRazorpaySignature(), razorpayKeySecret);

			if (!validSignature) {
				throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid payment signature");
			}

			// 2. Fetch actual payment from Razorpay
			com.razorpay.Payment gatewayPayment = razorpayClient.payments.fetch(request.getRazorpayPaymentId());

			// 3. Verify payment belongs to this Razorpay order
			String gatewayOrderId = gatewayPayment.get("order_id");

			if (!payment.getRazorpayOrderId().equals(gatewayOrderId)) {
				throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Payment order mismatch");
			}

			// 4. Verify amount and currency
			int gatewayAmount = gatewayPayment.get("amount");

			int expectedAmount = payment.getAmount().movePointRight(2).intValueExact();

			String currency = gatewayPayment.get("currency");

			if (gatewayAmount != expectedAmount || !"INR".equalsIgnoreCase(currency)) {
				throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Payment amount or currency mismatch");
			}

			// 5. Only captured payments are accepted
			String gatewayStatus = gatewayPayment.get("status");

			if (!"captured".equalsIgnoreCase(gatewayStatus)) {
				throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Payment is not captured yet");
			}

			// 6. Handle webhook-first or duplicate verification
			if ("PAID".equalsIgnoreCase(payment.getPaymentStatus())) {

				if (request.getRazorpayPaymentId().equals(payment.getPaymentReference())) {

					// Ensure the order is confirmed
					if ("PAYMENT_PENDING".equalsIgnoreCase(order.getOrderStatus())) {
						order.setOrderStatus("PENDING");
						orderRepository.save(order);
					}

					return buildOrderResponse(order);
				}

				throw new ResponseStatusException(HttpStatus.CONFLICT,
						"Another successful payment exists for this order");
			}
			if (!"PENDING".equalsIgnoreCase(payment.getPaymentStatus())
					|| !"PAYMENT_PENDING".equalsIgnoreCase(order.getOrderStatus())) {
				throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Payment is not pending");
			}

			// 7. Update payment
			payment.setPaymentReference(request.getRazorpayPaymentId());
			payment.setPaymentStatus("PAID");
			payment.setPaymentDate(LocalDateTime.now());

			// 8. Confirm order
			order.setOrderStatus("PENDING");

			paymentRepository.save(payment);
			orderRepository.save(order);

			// 9. Send confirmation email after database commit
			OrderResponse response = buildOrderResponse(order);

			String emailBody = buildOrderConfirmationEmail(order, response.getItems());

			String customerEmail = user.getEmail();

			TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
				@Override
				public void afterCommit() {
					emailService.sendHtmlEmail(customerEmail, "ShopEase - Online Payment Successful", emailBody);
				}
			});

			return response;

		} catch (RazorpayException e) {
			throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Unable to verify payment with Razorpay");
		}
	}

	@Transactional
	public boolean reconcileRazorpayPayment(Long localOrderId) throws RazorpayException {

		// 1. Find the local order
		Order order = orderRepository.findById(localOrderId)
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found"));

		// 2. Find its payment record
		Payment payment = paymentRepository.findByOrder_Id(order.getId())
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment record not found"));

		// 3. Process only pending Razorpay payments
		if (!"RAZORPAY".equalsIgnoreCase(payment.getPaymentMethod())
				|| !"PENDING".equalsIgnoreCase(payment.getPaymentStatus())
				|| !"PAYMENT_PENDING".equalsIgnoreCase(order.getOrderStatus())
				|| payment.getRazorpayOrderId() == null) {
			return false;
		}

		// 4. Fetch payment attempts from Razorpay
		List<com.razorpay.Payment> gatewayPayments = razorpayClient.orders.fetchPayments(payment.getRazorpayOrderId());

		com.razorpay.Payment capturedPayment = null;

		for (com.razorpay.Payment gatewayPayment : gatewayPayments) {

			String status = gatewayPayment.get("status");

			if ("captured".equalsIgnoreCase(status)) {

				// More than one captured payment needs manual investigation
				if (capturedPayment != null) {
					throw new ResponseStatusException(HttpStatus.CONFLICT,
							"Multiple captured payments found. Manual review required.");
				}

				capturedPayment = gatewayPayment;
			}
		}

		// 5. No successful payment found
		if (capturedPayment == null) {
			return false;
		}

		// 6. Validate Razorpay order ID
		String gatewayOrderId = capturedPayment.get("order_id");

		if (!payment.getRazorpayOrderId().equals(gatewayOrderId)) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Razorpay order ID mismatch");
		}

		// 7. Validate amount and currency
		int gatewayAmount = capturedPayment.get("amount");

		int expectedAmount = payment.getAmount().movePointRight(2).intValueExact();

		String currency = capturedPayment.get("currency");

		if (gatewayAmount != expectedAmount || !"INR".equalsIgnoreCase(currency)) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Payment amount or currency mismatch");
		}

		// 8. Update local payment
		String paymentId = capturedPayment.get("id");

		payment.setPaymentReference(paymentId);
		payment.setPaymentStatus("PAID");
		payment.setPaymentDate(LocalDateTime.now());

		// 9. Confirm the order
		order.setOrderStatus("PENDING");

		paymentRepository.save(payment);
		orderRepository.save(order);

		// 10. Send confirmation email after transaction commits
		OrderResponse response = buildOrderResponse(order);

		String emailBody = buildOrderConfirmationEmail(order, response.getItems());

		String customerEmail = order.getUser().getEmail();

		TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {

			@Override
			public void afterCommit() {
				emailService.sendHtmlEmail(customerEmail, "ShopEase - Online Payment Successful", emailBody);
			}
		});

		return true;
	}

	@Transactional
	public void handleRazorpayWebhook(String payload, String signature) {

		try {
			// 1. Verify Razorpay webhook signature
			boolean isValid = Utils.verifyWebhookSignature(payload, signature, razorpayWebhookSecret);

			if (!isValid) {
				throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid Razorpay webhook signature");
			}

			// 2. Read the verified webhook payload
			JSONObject webhook = new JSONObject(payload);

			String event = webhook.getString("event");

			// 3. Process successful payment
			if ("payment.captured".equals(event)) {

				JSONObject paymentEntity = webhook.getJSONObject("payload").getJSONObject("payment")
						.getJSONObject("entity");

				String razorpayPaymentId = paymentEntity.getString("id");
				String razorpayOrderId = paymentEntity.getString("order_id");
				int amountInPaise = paymentEntity.getInt("amount");
				String currency = paymentEntity.getString("currency");

				Payment payment = paymentRepository.findByRazorpayOrderId(razorpayOrderId).orElseThrow(
						() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment record not found"));

				Order order = payment.getOrder();

				// 4. Validate amount and currency
				BigDecimal amountInRupees = BigDecimal.valueOf(amountInPaise).divide(new BigDecimal("100"));

				if (!"INR".equalsIgnoreCase(currency) || payment.getAmount().compareTo(amountInRupees) != 0) {

					throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Payment amount or currency mismatch");
				}

				// 5. Prevent duplicate processing
				if ("PAID".equalsIgnoreCase(payment.getPaymentStatus())) {

					// Same payment event received again
					if (razorpayPaymentId.equals(payment.getPaymentReference())) {

						// Repair order status if payment was already marked PAID
						if ("PAYMENT_PENDING".equalsIgnoreCase(order.getOrderStatus())) {
							order.setOrderStatus("PENDING");
							orderRepository.save(order);
						}

						return;
					}

					// A different successful payment for an already-paid order
					throw new ResponseStatusException(HttpStatus.CONFLICT,
							"Another successful payment already exists for this order");
				}
				// 6. Update payment
				payment.setPaymentReference(razorpayPaymentId);
				payment.setPaymentStatus("PAID");
				
				if ("REFUNDED".equalsIgnoreCase(payment.getPaymentStatus())
				        || payment.getRazorpayRefundId() != null) {

				    // Do not overwrite an existing refund state.
				    return;
				}
				
				payment.setPaymentDate(LocalDateTime.now());

				// 7. Confirm the order only if it is awaiting payment
				if ("PAYMENT_PENDING".equalsIgnoreCase(order.getOrderStatus())) {
					order.setOrderStatus("PENDING");
				}

				paymentRepository.save(payment);
				orderRepository.save(order);

				// 8. Prepare order confirmation email
				OrderResponse orderResponse = buildOrderResponse(order);

				List<OrderItemResponse> emailItems = orderResponse.getItems();

				String emailBody = buildOrderConfirmationEmail(order, emailItems);

				String customerEmail = order.getUser().getEmail();

				String subject = "ShopEase - Online Payment Successful";

				// 9. Send email only after database transaction commits
				TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {

					@Override
					public void afterCommit() {

						emailService.sendHtmlEmail(customerEmail, subject, emailBody);
					}
				});

			}

			// 8. Failed events are acknowledged but do not release stock.
			// A customer may have another payment attempt for the same order.
			else if ("payment.failed".equals(event)) {
				// We will handle safe stock release separately.
			}

		} catch (com.razorpay.RazorpayException e) {

			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Razorpay webhook signature verification failed");
		}
	}

	@Transactional
	public OrderResponse requestRefundAndCancelOrder(Long orderId) throws RazorpayException {

		// 1. Find order
		Order order = orderRepository.findById(orderId)
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found"));

		// 2. Check whether order is eligible for cancellation
		String currentStatus = order.getOrderStatus().trim().toUpperCase();

		if (!List.of("PENDING", "CONFIRMED", "PROCESSING").contains(currentStatus)) {

			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This order is not eligible for cancellation");
		}

		// 3. Find payment
		Payment payment = paymentRepository.findByOrder_Id(orderId)
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment record not found"));

		// 4. Validate payment method
		if (!"RAZORPAY".equalsIgnoreCase(payment.getPaymentMethod())) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
					"This refund operation is only for Razorpay payments");
		}

		// 5. Validate payment status
		if (!"PAID".equalsIgnoreCase(payment.getPaymentStatus())) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Only successfully paid orders can be refunded");
		}

		// 6. Validate Razorpay payment reference
		String razorpayPaymentId = payment.getPaymentReference();

		if (razorpayPaymentId == null || razorpayPaymentId.isBlank()) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Razorpay payment reference is missing");
		}

		// 7. Prevent duplicate refund requests
		if (payment.getRazorpayRefundId() != null && !payment.getRazorpayRefundId().isBlank()) {

			throw new ResponseStatusException(HttpStatus.CONFLICT, "A refund request already exists for this payment");
		}

		// 8. Convert order payment amount into paise
		int refundAmount;

		try {
			refundAmount = payment.getAmount().movePointRight(2).intValueExact();
		} catch (ArithmeticException e) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid refund amount");
		}

		if (refundAmount <= 0) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Refund amount must be greater than zero");
		}

		// 9. Prepare Razorpay refund request
		JSONObject refundRequest = new JSONObject();

		refundRequest.put("amount", refundAmount);
		refundRequest.put("speed", "normal");
		refundRequest.put("receipt", "ShopEase_Order_" + orderId);

		JSONObject notes = new JSONObject();
		notes.put("order_id", String.valueOf(orderId));
		notes.put("reason", "Order cancellation");

		refundRequest.put("notes", notes);

		// 10. Request refund from Razorpay
		Refund razorpayRefund = razorpayClient.payments.refund(razorpayPaymentId, refundRequest);

		// 11. Read Razorpay refund response
		String refundId = razorpayRefund.get("id");
		String refundStatus = razorpayRefund.get("status");

		if (refundId == null || refundId.isBlank() || refundStatus == null || refundStatus.isBlank()) {

			throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Invalid refund response received from Razorpay");
		}

		// 12. Save refund details
		payment.setRazorpayRefundId(refundId);
		payment.setRefundStatus(refundStatus.toUpperCase());
		payment.setRefundDate(LocalDateTime.now());

		// 13. Finalize cancellation only when refund is processed
		if ("processed".equalsIgnoreCase(refundStatus)) {

			payment.setPaymentStatus("REFUNDED");

			// Restore stock before changing the order status
			restoreProductStock(order);

			order.setOrderStatus("CANCELLED");

		} else if ("pending".equalsIgnoreCase(refundStatus)) {

			// Payment remains PAID until refund is confirmed
			// Order remains in its existing status

		} else if ("failed".equalsIgnoreCase(refundStatus)) {

			// Do not cancel the order or restore stock
			// Payment remains PAID
			payment.setRefundStatus("FAILED");

		} else {

			// Unknown status requires manual review
			throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,
					"Unexpected Razorpay refund status: " + refundStatus);
		}

		// 14. Save database changes
		paymentRepository.save(payment);
		orderRepository.save(order);

		return buildOrderResponse(order);
	}

	@Transactional
	public OrderResponse reconcileRefundStatus(Long orderId) throws RazorpayException {

		// 1. Find order
		Order order = orderRepository.findByIdForUpdate(orderId)
		        .orElseThrow(() -> new ResponseStatusException(
		                HttpStatus.NOT_FOUND, "Order not found"));
		
		// 2. Find payment
		Payment payment = paymentRepository.findByOrder_IdForUpdate(orderId)
		        .orElseThrow(() -> new ResponseStatusException(
		                HttpStatus.NOT_FOUND, "Payment record not found"));
		// 3. Validate payment method
		if (!"RAZORPAY".equalsIgnoreCase(payment.getPaymentMethod())) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
					"Refund reconciliation is only available for Razorpay payments");
		}

		// 4. Validate refund reference
		String refundId = payment.getRazorpayRefundId();

		if (refundId == null || refundId.isBlank()) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "No refund request exists for this payment");
		}

		// 5. Return if refund is already completed
		if ("REFUNDED".equalsIgnoreCase(payment.getPaymentStatus())
				&& "PROCESSED".equalsIgnoreCase(payment.getRefundStatus())) {

			return buildOrderResponse(order);
		}

		// 6. Validate payment status
		if (!"PAID".equalsIgnoreCase(payment.getPaymentStatus())) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "Only paid payments can be reconciled for a refund");
		}

		// 7. Validate order status
		String currentOrderStatus = order.getOrderStatus().trim().toUpperCase();

		if (!"PENDING".equals(currentOrderStatus) && !"CONFIRMED".equals(currentOrderStatus)
				&& !"PROCESSING".equals(currentOrderStatus) && !"CANCELLED".equals(currentOrderStatus)
				&& !"REJECTED".equals(currentOrderStatus)) {

			throw new ResponseStatusException(HttpStatus.CONFLICT,
					"Refund reconciliation requires manual review because the order is no longer eligible for cancellation.");
		}

		// 8. Validate original Razorpay payment reference
		String paymentId = payment.getPaymentReference();

		if (paymentId == null || paymentId.isBlank()) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Original Razorpay payment reference is missing");
		}

		// 9. Fetch refund details from Razorpay
		Refund razorpayRefund = razorpayClient.payments.fetchRefund(paymentId, refundId);

		String returnedRefundId = razorpayRefund.get("id");
		String returnedPaymentId = razorpayRefund.get("payment_id");
		String refundStatus = razorpayRefund.get("status");
		String refundCurrency = razorpayRefund.get("currency");

		Object refundAmountValue = razorpayRefund.get("amount");

		// 10. Validate refund details
		if (!refundId.equals(returnedRefundId) || !paymentId.equals(returnedPaymentId) || refundStatus == null
				|| !"INR".equalsIgnoreCase(refundCurrency) || !(refundAmountValue instanceof Number)) {

			throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Invalid refund details received from Razorpay");
		}

		// 11. Validate refund amount
		long expectedRefundAmount;

		try {
			expectedRefundAmount = new java.math.BigDecimal(String.valueOf(payment.getAmount())).movePointRight(2)
					.longValueExact();

		} catch (NumberFormatException | ArithmeticException e) {

			throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR,
					"Invalid original payment amount in database");
		}

		long actualRefundAmount = ((Number) refundAmountValue).longValue();

		if (actualRefundAmount != expectedRefundAmount) {

			throw new ResponseStatusException(HttpStatus.CONFLICT,
					"Refund amount does not match the original payment amount");
		}

		// 12. Handle refund status
		if ("processed".equalsIgnoreCase(refundStatus)) {

			// Restore stock only once
			restoreProductStock(order);

			order.setOrderStatus("CANCELLED");

			payment.setPaymentStatus("REFUNDED");
			payment.setRefundStatus("PROCESSED");
			payment.setRefundDate(LocalDateTime.now());

		} else if ("pending".equalsIgnoreCase(refundStatus)) {

			payment.setRefundStatus("PENDING");

		} else if ("failed".equalsIgnoreCase(refundStatus)) {

			payment.setRefundStatus("FAILED");

		} else {

			throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,
					"Unexpected Razorpay refund status: " + refundStatus);
		}

		// 13. Save changes
		paymentRepository.save(payment);
		orderRepository.save(order);

		// 14. Return updated order
		return buildOrderResponse(order);
	}

}