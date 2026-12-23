package com.web.ecom.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

public class AgentResponse {

    private String sessionKey;
    private String assistantType;
    private String reply;
    private List<ProductCardDto> products = new ArrayList<>();
    private boolean cartUpdated;
    private boolean orderUpdated;
    private PendingConfirmationDto pendingConfirmation;
    private List<String> suggestedPrompts = new ArrayList<>();
    private List<ChatHistoryMessageDto> history = new ArrayList<>();

    public AgentResponse() {
    }

    public String getSessionKey() {
        return sessionKey;
    }

    public void setSessionKey(String sessionKey) {
        this.sessionKey = sessionKey;
    }

    public String getAssistantType() {
        return assistantType;
    }

    public void setAssistantType(String assistantType) {
        this.assistantType = assistantType;
    }

    public String getReply() {
        return reply;
    }

    public void setReply(String reply) {
        this.reply = reply;
    }

    public List<ProductCardDto> getProducts() {
        return products;
    }

    public void setProducts(List<ProductCardDto> products) {
        this.products = products != null ? products : new ArrayList<>();
    }

    public boolean isCartUpdated() {
        return cartUpdated;
    }

    public void setCartUpdated(boolean cartUpdated) {
        this.cartUpdated = cartUpdated;
    }

    public boolean isOrderUpdated() {
        return orderUpdated;
    }

    public void setOrderUpdated(boolean orderUpdated) {
        this.orderUpdated = orderUpdated;
    }

    public PendingConfirmationDto getPendingConfirmation() {
        return pendingConfirmation;
    }

    public void setPendingConfirmation(PendingConfirmationDto pendingConfirmation) {
        this.pendingConfirmation = pendingConfirmation;
    }

    public List<String> getSuggestedPrompts() {
        return suggestedPrompts;
    }

    public void setSuggestedPrompts(List<String> suggestedPrompts) {
        this.suggestedPrompts = suggestedPrompts != null ? suggestedPrompts : new ArrayList<>();
    }

    public List<ChatHistoryMessageDto> getHistory() {
        return history;
    }

    public void setHistory(List<ChatHistoryMessageDto> history) {
        this.history = history != null ? history : new ArrayList<>();
    }

    public static class ProductCardDto {
        private Long id;
        private String productName;
        private String categoryName;
        private BigDecimal price;
        private Integer stockQuantity;
        private String imagePath;
        private String description;

        public ProductCardDto() {
        }

        public Long getId() {
            return id;
        }

        public void setId(Long id) {
            this.id = id;
        }

        public String getProductName() {
            return productName;
        }

        public void setProductName(String productName) {
            this.productName = productName;
        }

        public String getCategoryName() {
            return categoryName;
        }

        public void setCategoryName(String categoryName) {
            this.categoryName = categoryName;
        }

        public BigDecimal getPrice() {
            return price;
        }

        public void setPrice(BigDecimal price) {
            this.price = price;
        }

        public Integer getStockQuantity() {
            return stockQuantity;
        }

        public void setStockQuantity(Integer stockQuantity) {
            this.stockQuantity = stockQuantity;
        }

        public String getImagePath() {
            return imagePath;
        }

        public void setImagePath(String imagePath) {
            this.imagePath = imagePath;
        }

        public String getDescription() {
            return description;
        }

        public void setDescription(String description) {
            this.description = description;
        }
    }

    public static class PendingConfirmationDto {
        private String actionType;
        private Long targetId;
        private String title;
        private String message;

        public PendingConfirmationDto() {
        }

        public PendingConfirmationDto(String actionType, Long targetId, String title, String message) {
            this.actionType = actionType;
            this.targetId = targetId;
            this.title = title;
            this.message = message;
        }

        public String getActionType() {
            return actionType;
        }

        public void setActionType(String actionType) {
            this.actionType = actionType;
        }

        public Long getTargetId() {
            return targetId;
        }

        public void setTargetId(Long targetId) {
            this.targetId = targetId;
        }

        public String getTitle() {
            return title;
        }

        public void setTitle(String title) {
            this.title = title;
        }

        public String getMessage() {
            return message;
        }

        public void setMessage(String message) {
            this.message = message;
        }
    }

    public static class ChatHistoryMessageDto {
        private Long id;
        private String role;
        private String content;
        private List<ProductCardDto> products = new ArrayList<>();
        private LocalDateTime createdAt;

        public ChatHistoryMessageDto() {
        }

        public Long getId() {
            return id;
        }

        public void setId(Long id) {
            this.id = id;
        }

        public String getRole() {
            return role;
        }

        public void setRole(String role) {
            this.role = role;
        }

        public String getContent() {
            return content;
        }

        public void setContent(String content) {
            this.content = content;
        }

        public List<ProductCardDto> getProducts() {
            return products;
        }

        public void setProducts(List<ProductCardDto> products) {
            this.products = products != null ? products : new ArrayList<>();
        }

        public LocalDateTime getCreatedAt() {
            return createdAt;
        }

        public void setCreatedAt(LocalDateTime createdAt) {
            this.createdAt = createdAt;
        }
    }
}
