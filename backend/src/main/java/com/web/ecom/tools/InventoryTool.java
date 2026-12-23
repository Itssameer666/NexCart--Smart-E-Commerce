package com.web.ecom.tools;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.stereotype.Component;

import com.web.ecom.dto.OrderItemResponse;
import com.web.ecom.dto.OrderResponse;
import com.web.ecom.model.Product;
import com.web.ecom.service.OrderService;
import com.web.ecom.service.ProductService;
import com.web.ecom.service.UserService;

@Component
public class InventoryTool {

    private static final int DEFAULT_LOW_STOCK_THRESHOLD = 5;

    private final ProductService productService;
    private final OrderService orderService;
    private final UserService userService;

    public InventoryTool(
            ProductService productService,
            OrderService orderService,
            UserService userService) {
        this.productService = productService;
        this.orderService = orderService;
        this.userService = userService;
    }

    public Map<String, Object> getLowStockProducts(Integer threshold, Authentication authentication) {
        if (!isAdmin(authentication)) {
            return forbiddenResponse();
        }

        int safeThreshold = (threshold == null || threshold < 0)
                ? DEFAULT_LOW_STOCK_THRESHOLD
                : Math.min(threshold, 1000);

        List<Product> allProducts = productService.getAllProducts();
        List<Product> lowStock = new ArrayList<>();
        for (Product product : allProducts) {
            int qty = product.getStockQuantity() != null ? product.getStockQuantity() : 0;
            if (qty <= safeThreshold) {
                lowStock.add(product);
            }
        }

        lowStock.sort(Comparator.comparingInt(p -> p.getStockQuantity() != null ? p.getStockQuantity() : 0));

        List<Map<String, Object>> items = new ArrayList<>();
        for (Product product : lowStock) {
            int qty = product.getStockQuantity() != null ? product.getStockQuantity() : 0;
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("id", product.getId());
            row.put("name", product.getProductName());
            row.put("categoryName", product.getCategory() != null ? product.getCategory().getCategoryName() : "General");
            row.put("price", product.getPrice());
            row.put("stockQuantity", qty);
            row.put("status", qty <= 0 ? "OUT_OF_STOCK" : "LOW_STOCK");
            items.add(row);
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("success", true);
        result.put("threshold", safeThreshold);
        result.put("count", items.size());
        result.put("lowStockProducts", items);
        return result;
    }

    public Map<String, Object> getInventorySummary(Authentication authentication) {
        if (!isAdmin(authentication)) {
            return forbiddenResponse();
        }

        List<Product> allProducts = productService.getAllProducts();
        int totalProducts = allProducts.size();
        int inStockCount = 0;
        int lowStockCount = 0;
        int outOfStockCount = 0;
        int totalUnits = 0;
        BigDecimal totalInventoryValue = BigDecimal.ZERO;

        Map<String, Map<String, Object>> categoryStats = new LinkedHashMap<>();

        for (Product product : allProducts) {
            int qty = product.getStockQuantity() != null ? product.getStockQuantity() : 0;
            BigDecimal price = product.getPrice() != null ? product.getPrice() : BigDecimal.ZERO;

            if (qty > 0) {
                inStockCount++;
            } else {
                outOfStockCount++;
            }
            if (qty <= DEFAULT_LOW_STOCK_THRESHOLD) {
                lowStockCount++;
            }

            totalUnits += Math.max(qty, 0);
            if (qty > 0) {
                totalInventoryValue = totalInventoryValue.add(price.multiply(BigDecimal.valueOf(qty)));
            }

            String categoryName = product.getCategory() != null && product.getCategory().getCategoryName() != null
                    ? product.getCategory().getCategoryName()
                    : "Uncategorized";

            Map<String, Object> catRow = categoryStats.computeIfAbsent(categoryName, k -> {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("categoryName", k);
                m.put("productCount", 0);
                m.put("totalUnits", 0);
                m.put("lowStockCount", 0);
                return m;
            });

            catRow.put("productCount", ((Integer) catRow.get("productCount")) + 1);
            catRow.put("totalUnits", ((Integer) catRow.get("totalUnits")) + Math.max(qty, 0));
            if (qty <= DEFAULT_LOW_STOCK_THRESHOLD) {
                catRow.put("lowStockCount", ((Integer) catRow.get("lowStockCount")) + 1);
            }
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("success", true);
        result.put("totalProducts", totalProducts);
        result.put("inStockProducts", inStockCount);
        result.put("lowStockProducts", lowStockCount);
        result.put("outOfStockProducts", outOfStockCount);
        result.put("totalUnitsInStock", totalUnits);
        result.put("estimatedInventoryValue", totalInventoryValue);
        result.put("categoryBreakdown", new ArrayList<>(categoryStats.values()));
        return result;
    }

    public Map<String, Object> getPopularProducts(Integer limit, Authentication authentication) {
        if (!isAdmin(authentication)) {
            return forbiddenResponse();
        }

        int safeLimit = (limit == null || limit <= 0) ? 5 : Math.min(limit, 20);
        List<OrderResponse> orders = orderService.getAllOrders();

        Map<Long, PopularAggregate> aggregates = new LinkedHashMap<>();
        int countedOrders = 0;

        for (OrderResponse order : orders) {
            if (!isCountableOrder(order.getOrderStatus())) {
                continue;
            }
            countedOrders++;
            if (order.getItems() == null) {
                continue;
            }
            for (OrderItemResponse item : order.getItems()) {
                if (item.getProductId() == null) {
                    continue;
                }
                PopularAggregate agg = aggregates.computeIfAbsent(
                        item.getProductId(),
                        id -> new PopularAggregate(id, item.getProductName()));
                int qty = item.getQuantity() != null ? item.getQuantity() : 0;
                BigDecimal lineTotal = item.getLineTotal() != null ? item.getLineTotal() : BigDecimal.ZERO;
                agg.unitsSold += qty;
                agg.orderCount += 1;
                agg.revenue = agg.revenue.add(lineTotal);
            }
        }

        List<PopularAggregate> sorted = new ArrayList<>(aggregates.values());
        sorted.sort((a, b) -> {
            int unitCmp = Integer.compare(b.unitsSold, a.unitsSold);
            return unitCmp != 0 ? unitCmp : b.revenue.compareTo(a.revenue);
        });

        List<Map<String, Object>> topProducts = new ArrayList<>();
        int count = Math.min(safeLimit, sorted.size());
        for (int i = 0; i < count; i++) {
            PopularAggregate agg = sorted.get(i);
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("productId", agg.productId);
            row.put("productName", agg.productName);
            row.put("unitsSold", agg.unitsSold);
            row.put("orderCount", agg.orderCount);
            row.put("revenue", agg.revenue);
            topProducts.add(row);
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("success", true);
        result.put("ordersAnalyzed", countedOrders);
        result.put("popularProducts", topProducts);
        return result;
    }

    public Map<String, Object> getSalesSummary(Authentication authentication) {
        if (!isAdmin(authentication)) {
            return forbiddenResponse();
        }

        List<OrderResponse> orders = orderService.getAllOrders();
        int totalCustomers = userService.getAllCustomers().size();

        Map<String, Integer> statusBreakdown = new LinkedHashMap<>();
        Map<String, Integer> paymentBreakdown = new LinkedHashMap<>();
        BigDecimal grossRevenue = BigDecimal.ZERO;
        BigDecimal deliveredRevenue = BigDecimal.ZERO;
        int validOrdersCount = 0;
        int pendingActionCount = 0;

        for (OrderResponse order : orders) {
            String status = order.getOrderStatus() != null ? order.getOrderStatus().toUpperCase() : "UNKNOWN";
            String payment = order.getPaymentMethod() != null ? order.getPaymentMethod().toUpperCase() : "UNKNOWN";

            statusBreakdown.put(status, statusBreakdown.getOrDefault(status, 0) + 1);
            paymentBreakdown.put(payment, paymentBreakdown.getOrDefault(payment, 0) + 1);

            if ("PENDING".equals(status) || "CONFIRMED".equals(status) || "PROCESSING".equals(status)) {
                pendingActionCount++;
            }

            BigDecimal amount = order.getTotalAmount() != null ? order.getTotalAmount() : BigDecimal.ZERO;
            if (isCountableOrder(status)) {
                validOrdersCount++;
                grossRevenue = grossRevenue.add(amount);
            }
            if ("DELIVERED".equals(status)) {
                deliveredRevenue = deliveredRevenue.add(amount);
            }
        }

        BigDecimal avgOrderValue = validOrdersCount > 0
                ? grossRevenue.divide(BigDecimal.valueOf(validOrdersCount), 2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO;

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("success", true);
        result.put("totalOrders", orders.size());
        result.put("validOrdersCount", validOrdersCount);
        result.put("activePipelineOrders", pendingActionCount);
        result.put("totalCustomers", totalCustomers);
        result.put("grossRevenue", grossRevenue);
        result.put("deliveredRevenue", deliveredRevenue);
        result.put("averageOrderValue", avgOrderValue);
        result.put("statusBreakdown", statusBreakdown);
        result.put("paymentMethodBreakdown", paymentBreakdown);
        return result;
    }

    private boolean isCountableOrder(String status) {
        if (status == null) {
            return false;
        }
        String normalized = status.trim().toUpperCase();
        return !"CANCELLED".equals(normalized)
                && !"REJECTED".equals(normalized)
                && !"PAYMENT_PENDING".equals(normalized);
    }

    private boolean isAdmin(Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated() || authentication.getAuthorities() == null) {
            return false;
        }
        for (GrantedAuthority authority : authentication.getAuthorities()) {
            String role = authority.getAuthority();
            if ("ROLE_ADMIN".equalsIgnoreCase(role) || "ADMIN".equalsIgnoreCase(role)) {
                return true;
            }
        }
        return false;
    }

    private Map<String, Object> forbiddenResponse() {
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("success", false);
        result.put("error", "Access denied. Admin privileges are required for inventory and sales tools.");
        return result;
    }

    private static class PopularAggregate {
        private final Long productId;
        private final String productName;
        private int unitsSold;
        private int orderCount;
        private BigDecimal revenue = BigDecimal.ZERO;

        PopularAggregate(Long productId, String productName) {
            this.productId = productId;
            this.productName = productName;
        }
    }
}
