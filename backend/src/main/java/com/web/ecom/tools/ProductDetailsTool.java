package com.web.ecom.tools;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;

import org.springframework.stereotype.Component;

import com.web.ecom.dto.AgentResponse.ProductCardDto;
import com.web.ecom.model.Product;
import com.web.ecom.repository.ProductRepository;

@Component
public class ProductDetailsTool {

    private final ProductRepository productRepository;
    private final ProductSearchTool productSearchTool;

    public ProductDetailsTool(ProductRepository productRepository, ProductSearchTool productSearchTool) {
        this.productRepository = productRepository;
        this.productSearchTool = productSearchTool;
    }

    public Map<String, Object> getProductDetails(Long productId, String productName) {
        Optional<Product> resolved = resolveProduct(productId, productName);
        Map<String, Object> result = new LinkedHashMap<>();

        if (resolved.isEmpty()) {
            result.put("found", false);
            result.put("message", "No matching product found in the catalog.");
            return result;
        }

        Product product = resolved.get();
        int stock = product.getStockQuantity() != null ? product.getStockQuantity() : 0;
        ProductCardDto card = productSearchTool.toProductCardDto(product);

        result.put("found", true);
        result.put("product", card);
        result.put("inStock", stock > 0);
        result.put("stockStatus", stock > 0 ? "In Stock (" + stock + " units available)" : "Out of Stock");
        result.put("categoryDescription",
                product.getCategory() != null && product.getCategory().getDescription() != null
                        ? product.getCategory().getDescription()
                        : "");
        return result;
    }

    public Map<String, Object> checkProductStock(Long productId, String productName) {
        Optional<Product> resolved = resolveProduct(productId, productName);
        Map<String, Object> result = new LinkedHashMap<>();

        if (resolved.isEmpty()) {
            result.put("found", false);
            result.put("message", "Product not found in the database.");
            return result;
        }

        Product product = resolved.get();
        int stock = product.getStockQuantity() != null ? product.getStockQuantity() : 0;

        result.put("found", true);
        result.put("productId", product.getId());
        result.put("productName", product.getProductName());
        result.put("price", product.getPrice());
        result.put("stockQuantity", stock);
        result.put("inStock", stock > 0);
        result.put("statusMessage", stock > 0
                ? "Available (" + stock + " units in stock)"
                : "Currently out of stock");
        return result;
    }

    public Map<String, Object> compareProducts(List<Long> productIds) {
        Map<String, Object> result = new LinkedHashMap<>();
        if (productIds == null || productIds.isEmpty()) {
            result.put("found", false);
            result.put("message", "Please specify at least 2 product IDs to compare.");
            return result;
        }

        List<ProductCardDto> comparedProducts = new ArrayList<>();
        List<Long> missingIds = new ArrayList<>();

        for (Long id : productIds) {
            if (id == null || id <= 0) {
                continue;
            }
            if (comparedProducts.size() >= 4) {
                break;
            }
            Optional<Product> opt = productRepository.findById(id);
            if (opt.isPresent()) {
                comparedProducts.add(productSearchTool.toProductCardDto(opt.get()));
            } else {
                missingIds.add(id);
            }
        }

        result.put("found", !comparedProducts.isEmpty());
        result.put("count", comparedProducts.size());
        result.put("products", comparedProducts);
        result.put("missingIds", missingIds);
        return result;
    }

    private Optional<Product> resolveProduct(Long productId, String productName) {
        if (productId != null && productId > 0) {
            return productRepository.findById(productId);
        }
        if (productName == null || productName.isBlank()) {
            return Optional.empty();
        }

        String needle = productName.trim().toLowerCase(Locale.ROOT);
        List<Product> all = productRepository.findAll();

        for (Product product : all) {
            if (product.getProductName() != null
                    && product.getProductName().trim().equalsIgnoreCase(needle)) {
                return Optional.of(product);
            }
        }
        for (Product product : all) {
            if (product.getProductName() != null
                    && product.getProductName().toLowerCase(Locale.ROOT).contains(needle)) {
                return Optional.of(product);
            }
        }
        return Optional.empty();
    }
}
