package com.web.ecom.tools;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

import org.springframework.stereotype.Component;

import com.web.ecom.dto.AgentResponse.ProductCardDto;
import com.web.ecom.model.Category;
import com.web.ecom.model.Product;
import com.web.ecom.service.CategoryService;
import com.web.ecom.service.ProductService;

@Component
public class ProductSearchTool {

    private final ProductService productService;
    private final CategoryService categoryService;

    public ProductSearchTool(ProductService productService, CategoryService categoryService) {
        this.productService = productService;
        this.categoryService = categoryService;
    }

    public List<ProductCardDto> searchProducts(
            String query,
            String categoryName,
            BigDecimal minPrice,
            BigDecimal maxPrice,
            Boolean inStockOnly,
            Integer limit) {

        int safeLimit = (limit == null || limit <= 0) ? 6 : Math.min(limit, 12);
        String trimmedQuery = query != null ? query.trim().toLowerCase(Locale.ROOT) : "";
        String[] queryTokens = trimmedQuery.isBlank() ? new String[0] : trimmedQuery.split("\\s+");
        String trimmedCategory = categoryName != null ? categoryName.trim().toLowerCase(Locale.ROOT) : "";
        boolean onlyInStock = Boolean.TRUE.equals(inStockOnly);

        List<Product> allProducts = productService.getAllProducts();
        List<Product> matched = new ArrayList<>();

        for (Product product : allProducts) {
            if (product == null) {
                continue;
            }

            int stock = product.getStockQuantity() != null ? product.getStockQuantity() : 0;
            if (onlyInStock && stock <= 0) {
                continue;
            }

            BigDecimal price = product.getPrice();
            if (minPrice != null && (price == null || price.compareTo(minPrice) < 0)) {
                continue;
            }
            if (maxPrice != null && (price == null || price.compareTo(maxPrice) > 0)) {
                continue;
            }

            String prodCat = product.getCategory() != null && product.getCategory().getCategoryName() != null
                    ? product.getCategory().getCategoryName()
                    : "";
            if (!trimmedCategory.isBlank() && !prodCat.toLowerCase(Locale.ROOT).contains(trimmedCategory)) {
                continue;
            }

            if (queryTokens.length > 0) {
                String searchable = (
                        (product.getProductName() != null ? product.getProductName() : "") + " "
                        + (product.getDescription() != null ? product.getDescription() : "") + " "
                        + prodCat
                ).toLowerCase(Locale.ROOT);

                boolean allTokensMatch = true;
                for (String token : queryTokens) {
                    if (!token.isBlank() && !searchable.contains(token)) {
                        allTokensMatch = false;
                        break;
                    }
                }
                if (!allTokensMatch) {
                    continue;
                }
            }

            matched.add(product);
        }

        matched.sort(Comparator
                .comparing((Product p) -> (p.getStockQuantity() != null && p.getStockQuantity() > 0) ? 0 : 1)
                .thenComparing(Product::getPrice, Comparator.nullsLast(Comparator.naturalOrder())));

        List<ProductCardDto> result = new ArrayList<>();
        for (int i = 0; i < Math.min(safeLimit, matched.size()); i++) {
            result.add(toProductCardDto(matched.get(i)));
        }
        return result;
    }

    public List<Map<String, Object>> listCategories() {
        List<Category> categories = categoryService.getAllCategory();
        List<Product> products = productService.getAllProducts();
        List<Map<String, Object>> summaries = new ArrayList<>();

        for (Category category : categories) {
            long count = products.stream()
                    .filter(p -> p.getCategory() != null && category.getId().equals(p.getCategory().getId()))
                    .count();

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("categoryId", category.getId());
            row.put("categoryName", category.getCategoryName());
            row.put("description", category.getDescription() != null ? category.getDescription() : "");
            row.put("productCount", count);
            summaries.add(row);
        }
        return summaries;
    }

    public List<ProductCardDto> getProductRecommendations(
            Long productId,
            String categoryName,
            BigDecimal maxPrice,
            Integer limit) {

        int safeLimit = (limit == null || limit <= 0) ? 4 : Math.min(limit, 8);
        String targetCategory = categoryName != null ? categoryName.trim().toLowerCase(Locale.ROOT) : "";
        BigDecimal targetPrice = maxPrice;

        if (productId != null && productId > 0) {
            try {
                Product anchor = productService.getProductById(productId);
                if (targetCategory.isBlank() && anchor.getCategory() != null
                        && anchor.getCategory().getCategoryName() != null) {
                    targetCategory = anchor.getCategory().getCategoryName().trim().toLowerCase(Locale.ROOT);
                }
                if (targetPrice == null && anchor.getPrice() != null) {
                    targetPrice = anchor.getPrice().multiply(new BigDecimal("1.30"));
                }
            } catch (RuntimeException ignored) {
                // Fall back to provided filters if anchor product ID is not found
            }
        }

        List<Product> allProducts = productService.getAllProducts();
        List<Product> candidates = new ArrayList<>();

        for (Product p : allProducts) {
            if (p == null) {
                continue;
            }
            if (productId != null && productId.equals(p.getId())) {
                continue;
            }
            int stock = p.getStockQuantity() != null ? p.getStockQuantity() : 0;
            if (stock <= 0) {
                continue;
            }
            if (targetPrice != null && p.getPrice() != null && p.getPrice().compareTo(targetPrice) > 0) {
                continue;
            }
            String cat = p.getCategory() != null && p.getCategory().getCategoryName() != null
                    ? p.getCategory().getCategoryName().toLowerCase(Locale.ROOT)
                    : "";
            if (!targetCategory.isBlank() && !cat.contains(targetCategory)) {
                continue;
            }
            candidates.add(p);
        }

        // If category/price filter returned empty, fall back to any available in-stock alternatives
        if (candidates.isEmpty()) {
            for (Product p : allProducts) {
                if (p != null
                        && (productId == null || !productId.equals(p.getId()))
                        && p.getStockQuantity() != null && p.getStockQuantity() > 0) {
                    candidates.add(p);
                }
            }
        }

        candidates.sort(Comparator.comparing(Product::getPrice, Comparator.nullsLast(Comparator.naturalOrder())));

        List<ProductCardDto> recommendations = new ArrayList<>();
        for (int i = 0; i < Math.min(safeLimit, candidates.size()); i++) {
            recommendations.add(toProductCardDto(candidates.get(i)));
        }
        return recommendations;
    }

    public ProductCardDto toProductCardDto(Product product) {
        ProductCardDto dto = new ProductCardDto();
        dto.setId(product.getId());
        dto.setProductName(product.getProductName());
        dto.setCategoryName(product.getCategory() != null ? product.getCategory().getCategoryName() : "General");
        dto.setPrice(product.getPrice());
        dto.setStockQuantity(product.getStockQuantity() != null ? product.getStockQuantity() : 0);
        dto.setImagePath(product.getImagePath());
        dto.setDescription(product.getDescription());
        return dto;
    }
}
