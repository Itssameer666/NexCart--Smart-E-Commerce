package com.web.ecom.tools;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import com.web.ecom.dto.OrderResponse;
import com.web.ecom.service.OrderService;

@Component
public class OrderTool {

    private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.ofPattern("dd MMM yyyy, hh:mm a");

    private final OrderService orderService;

    public OrderTool(OrderService orderService) {
        this.orderService = orderService;
    }

    public Map<String, Object> getOrderHistory(Authentication authentication) {
        if (!isAuthenticated(authentication)) {
            return authRequiredResponse("Please sign in first to view your order history.");
        }

        try {
            List<OrderResponse> orders = orderService.getOrderHistory(authentication);
            List<Map<String, Object>> summaries = new ArrayList<>();
            for (OrderResponse order : orders) {
                summaries.add(toOrderSummary(order));
            }

            Map<String, Object> result = new LinkedHashMap<>();
            result.put("success", true);
            result.put("totalOrders", summaries.size());
            result.put("orders", summaries);
            return result;
        } catch (ResponseStatusException ex) {
            return errorResponse(ex.getReason() != null ? ex.getReason() : ex.getMessage());
        }
    }

    public Map<String, Object> getOrderStatus(Long orderId, Authentication authentication) {
        if (!isAuthenticated(authentication)) {
            return authRequiredResponse("Please sign in first to check your order status.");
        }
        if (orderId == null || orderId <= 0) {
            return errorResponse("A valid orderId is required to check order status.");
        }

        try {
            OrderResponse order = orderService.getOrderDetails(orderId, authentication);
            Map<String, Object> result = toOrderSummary(order);
            result.put("success", true);
            result.put("trackingSteps", buildTrackingSteps(order.getOrderStatus()));
            return result;
        } catch (ResponseStatusException ex) {
            return errorResponse(ex.getReason() != null ? ex.getReason() : ex.getMessage());
        }
    }

    public Map<String, Object> getOrderDetails(Long orderId, Authentication authentication) {
        if (!isAuthenticated(authentication)) {
            return authRequiredResponse("Please sign in first to view order details.");
        }
        if (orderId == null || orderId <= 0) {
            return errorResponse("A valid orderId is required to view order details.");
        }

        try {
            OrderResponse order = orderService.getOrderDetails(orderId, authentication);
            Map<String, Object> result = toOrderSummary(order);
            result.put("success", true);
            result.put("items", order.getItems());

            Map<String, Object> deliveryAddress = new LinkedHashMap<>();
            deliveryAddress.put("fullName", order.getDeliveryFullName());
            deliveryAddress.put("phone", order.getDeliveryPhone());
            deliveryAddress.put("addressLine", order.getDeliveryAddressLine());
            deliveryAddress.put("city", order.getDeliveryCity());
            deliveryAddress.put("state", order.getDeliveryState());
            deliveryAddress.put("pincode", order.getDeliveryPincode());
            result.put("deliveryAddress", deliveryAddress);
            result.put("trackingSteps", buildTrackingSteps(order.getOrderStatus()));
            return result;
        } catch (ResponseStatusException ex) {
            return errorResponse(ex.getReason() != null ? ex.getReason() : ex.getMessage());
        }
    }

    public Map<String, Object> prepareOrderCancellation(Long orderId, Authentication authentication) {
        if (!isAuthenticated(authentication)) {
            return authRequiredResponse("Please sign in first to cancel an order.");
        }
        if (orderId == null || orderId <= 0) {
            return errorResponse("A valid orderId is required to request order cancellation.");
        }

        try {
            OrderResponse order = orderService.getOrderDetails(orderId, authentication);
            String status = order.getOrderStatus() != null ? order.getOrderStatus().toUpperCase() : "";

            if (!"PENDING".equals(status)) {
                return errorResponse(
                        "Order #" + orderId + " has status '" + status
                                + "' and cannot be cancelled. Only PENDING orders can be cancelled before confirmation.");
            }

            if ("RAZORPAY".equalsIgnoreCase(order.getPaymentMethod())) {
                return errorResponse(
                        "Order #" + orderId + " uses online Razorpay payment. AI assistant cannot cancel or refund online-paid orders automatically.");
            }

            Map<String, Object> result = new LinkedHashMap<>();
            result.put("success", true);
            result.put("requiresConfirmation", true);
            result.put("actionType", "CANCEL_ORDER");
            result.put("orderId", order.getOrderId());
            result.put("totalAmount", order.getTotalAmount());
            result.put("orderStatus", order.getOrderStatus());
            result.put("paymentMethod", order.getPaymentMethod());
            result.put("message",
                    "Explicit user confirmation is required before cancelling Order #" + order.getOrderId()
                            + " (Total: Rs. " + order.getTotalAmount() + "). Ask the customer to confirm.");
            return result;
        } catch (ResponseStatusException ex) {
            return errorResponse(ex.getReason() != null ? ex.getReason() : ex.getMessage());
        }
    }

    public Map<String, Object> executeConfirmedOrderCancellation(Long orderId, Authentication authentication) {
        if (!isAuthenticated(authentication)) {
            return authRequiredResponse("Please sign in first to cancel an order.");
        }
        if (orderId == null || orderId <= 0) {
            return errorResponse("A valid orderId is required to cancel an order.");
        }

        try {
            OrderResponse cancelled = orderService.cancelOrder(orderId, authentication);
            Map<String, Object> result = toOrderSummary(cancelled);
            result.put("success", true);
            result.put("cancelled", true);
            result.put("message", "Order #" + orderId + " has been cancelled and stock restored.");
            return result;
        } catch (ResponseStatusException ex) {
            return errorResponse(ex.getReason() != null ? ex.getReason() : ex.getMessage());
        }
    }

    private Map<String, Object> toOrderSummary(OrderResponse order) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("orderId", order.getOrderId());
        map.put("orderCode", "ORD-" + order.getOrderId());
        map.put("orderDate", order.getOrderDate() != null ? order.getOrderDate().format(DATE_FMT) : null);
        map.put("orderStatus", order.getOrderStatus());
        map.put("paymentMethod", order.getPaymentMethod());
        map.put("totalAmount", order.getTotalAmount());
        map.put("itemCount", order.getItems() != null ? order.getItems().size() : 0);
        map.put("estimatedDelivery", estimateDeliveryInfo(order.getOrderStatus(), order.getOrderDate()));
        map.put("cancellable", "PENDING".equalsIgnoreCase(order.getOrderStatus())
                && !"RAZORPAY".equalsIgnoreCase(order.getPaymentMethod()));
        return map;
    }

    private String estimateDeliveryInfo(String status, LocalDateTime orderDate) {
        String normalized = status != null ? status.trim().toUpperCase() : "";
        switch (normalized) {
            case "PAYMENT_PENDING":
                return "Awaiting online payment completion before processing.";
            case "PENDING":
                return "Pending admin confirmation (estimated 3-5 business days after confirmation).";
            case "CONFIRMED":
                return expectedWindow(orderDate, 3, 5, "Confirmed");
            case "PROCESSING":
                return expectedWindow(orderDate, 2, 4, "Preparing for dispatch");
            case "SHIPPED":
                return expectedWindow(orderDate, 1, 2, "Shipped and in transit");
            case "DELIVERED":
                return "Delivered.";
            case "CANCELLED":
                return "Order was cancelled.";
            case "REJECTED":
                return "Order was rejected.";
            default:
                return "Standard delivery timeline applies (3-5 business days).";
        }
    }

    private String expectedWindow(LocalDateTime orderDate, int minDays, int maxDays, String stage) {
        if (orderDate == null) {
            return stage + " (estimated delivery in " + minDays + "-" + maxDays + " business days).";
        }
        DateTimeFormatter shortDate = DateTimeFormatter.ofPattern("dd MMM yyyy");
        String from = orderDate.plusDays(minDays).format(shortDate);
        String to = orderDate.plusDays(maxDays).format(shortDate);
        return stage + " (estimated delivery between " + from + " and " + to + ").";
    }

    private List<Map<String, Object>> buildTrackingSteps(String currentStatus) {
        String normalized = currentStatus != null ? currentStatus.trim().toUpperCase() : "PENDING";
        String[] pipeline = { "PENDING", "CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED" };

        int activeIndex = -1;
        for (int i = 0; i < pipeline.length; i++) {
            if (pipeline[i].equals(normalized)) {
                activeIndex = i;
                break;
            }
        }

        List<Map<String, Object>> steps = new ArrayList<>();
        for (int i = 0; i < pipeline.length; i++) {
            Map<String, Object> step = new LinkedHashMap<>();
            step.put("stage", pipeline[i]);
            step.put("completed", activeIndex >= 0 && i <= activeIndex);
            step.put("current", activeIndex == i);
            steps.add(step);
        }
        return steps;
    }

    private boolean isAuthenticated(Authentication authentication) {
        return authentication != null
                && authentication.isAuthenticated()
                && authentication.getName() != null
                && !"anonymousUser".equalsIgnoreCase(authentication.getName());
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
