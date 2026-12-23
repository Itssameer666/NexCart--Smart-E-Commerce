package com.web.ecom.service;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.openai.errors.OpenAIException;
import com.openai.models.responses.FunctionTool;
import com.openai.models.responses.ResponseInputItem;
import com.web.ecom.dto.AgentRequest;
import com.web.ecom.dto.AgentResponse;
import com.web.ecom.dto.AgentResponse.ChatHistoryMessageDto;
import com.web.ecom.dto.AgentResponse.PendingConfirmationDto;
import com.web.ecom.dto.AgentResponse.ProductCardDto;
import com.web.ecom.model.ChatMessage;
import com.web.ecom.model.ChatSession;
import com.web.ecom.model.User;
import com.web.ecom.repository.ChatMessageRepository;
import com.web.ecom.repository.ChatSessionRepository;
import com.web.ecom.repository.UserRepository;
import com.web.ecom.service.OpenAIService.AgentExecutionResult;
import com.web.ecom.tools.CartTool;
import com.web.ecom.tools.InventoryTool;
import com.web.ecom.tools.OrderTool;
import com.web.ecom.tools.ProductDetailsTool;
import com.web.ecom.tools.ProductSearchTool;

import tools.jackson.databind.ObjectMapper;

@Service
public class AgentService {

    private static final Logger logger = LoggerFactory.getLogger(AgentService.class);

    private static final String ASSISTANT_CUSTOMER = "CUSTOMER";
    private static final String ASSISTANT_ADMIN = "ADMIN";
    private static final String ACTION_CANCEL_ORDER = "CANCEL_ORDER";

    private static final String CUSTOMER_INSTRUCTIONS =
            "You are NexCart AI Assistant, an intelligent e-commerce shopping assistant for the NexCart store. "
            + "Respond naturally in the customer's language (English or Hinglish) in a clear, helpful tone, formatting currency in INR (Rs. / ₹). "
            + "STRICT RULES: "
            + "1) NEVER invent or guess product names, prices, brands, specs, stock quantities, cart items, or order details. Always call the provided backend tools to fetch live MySQL data. "
            + "2) Check product stock before adding to cart, and respect tool auth/error messages cleanly (if sign-in is required, ask the customer to sign in). "
            + "3) For order cancellation, NEVER cancel immediately — call prepareOrderCancellation first and ask for explicit customer confirmation. "
            + "4) NEVER initiate payments, refunds, or claim to run SQL queries. "
            + "5) For general NexCart FAQs: COD and Razorpay online payments are supported on checkout; only PENDING COD orders can be cancelled before admin confirmation.";

    private static final String ADMIN_INSTRUCTIONS =
            "You are NexCart Admin AI Assistant for store administrators. "
            + "Always query the authorized admin analytics, inventory, and catalog tools to provide accurate metrics. "
            + "Never fabricate numbers, sales figures, or stock counts. Present summaries clearly using bullet points and INR (₹) amounts.";

    private final OpenAIService openAIService;
    private final ProductSearchTool productSearchTool;
    private final ProductDetailsTool productDetailsTool;
    private final CartTool cartTool;
    private final OrderTool orderTool;
    private final InventoryTool inventoryTool;
    private final ChatSessionRepository chatSessionRepository;
    private final ChatMessageRepository chatMessageRepository;
    private final UserRepository userRepository;
    private final ObjectMapper objectMapper;

    public AgentService(
            OpenAIService openAIService,
            ProductSearchTool productSearchTool,
            ProductDetailsTool productDetailsTool,
            CartTool cartTool,
            OrderTool orderTool,
            InventoryTool inventoryTool,
            ChatSessionRepository chatSessionRepository,
            ChatMessageRepository chatMessageRepository,
            UserRepository userRepository,
            ObjectMapper objectMapper) {
        this.openAIService = openAIService;
        this.productSearchTool = productSearchTool;
        this.productDetailsTool = productDetailsTool;
        this.cartTool = cartTool;
        this.orderTool = orderTool;
        this.inventoryTool = inventoryTool;
        this.chatSessionRepository = chatSessionRepository;
        this.chatMessageRepository = chatMessageRepository;
        this.userRepository = userRepository;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public AgentResponse chatCustomer(AgentRequest request, Authentication authentication) {
        User user = resolveAuthenticatedUser(authentication);
        ChatSession session = resolveOrCreateSession(request.getSessionKey(), ASSISTANT_CUSTOMER, user);
        String userMessage = sanitizeMessage(request.getMessage());

        // Handle pending confirmation flow for order cancellation before invoking OpenAI
        AgentResponse pendingHandled = handlePendingConfirmationIfApplicable(session, request, userMessage, authentication);
        if (pendingHandled != null) {
            return pendingHandled;
        }

        if (session.getTitle() == null || session.getTitle().isBlank()) {
            session.setTitle(truncateTitle(userMessage));
        }

        List<ResponseInputItem> fallbackHistory = loadFallbackHistory(session.getId());
        saveChatMessage(session, "USER", userMessage, null);

        TurnTrackingState state = new TurnTrackingState();
        List<FunctionTool> tools = buildCustomerTools();

        AgentExecutionResult execution = invokeOpenAiSafely(
                CUSTOMER_INSTRUCTIONS,
                session.getOpenaiPreviousResponseId(),
                fallbackHistory,
                userMessage,
                tools,
                (toolName, args) -> executeCustomerTool(toolName, args, authentication, state));

        session.setOpenaiPreviousResponseId(execution.getResponseId());
        if (state.pendingConfirmation != null) {
            session.setPendingActionType(state.pendingConfirmation.getActionType());
            session.setPendingActionTargetId(state.pendingConfirmation.getTargetId());
        } else {
            session.setPendingActionType(null);
            session.setPendingActionTargetId(null);
        }
        chatSessionRepository.save(session);

        saveChatMessage(session, "ASSISTANT", execution.getResponseText(), state.collectedProducts);

        AgentResponse response = new AgentResponse();
        response.setSessionKey(session.getSessionKey());
        response.setAssistantType(ASSISTANT_CUSTOMER);
        response.setReply(execution.getResponseText());
        response.setProducts(state.collectedProducts);
        response.setCartUpdated(state.cartUpdated);
        response.setOrderUpdated(state.orderUpdated);
        response.setPendingConfirmation(state.pendingConfirmation);
        response.setSuggestedPrompts(buildCustomerSuggestions(user != null));
        return response;
    }

    @Transactional
    public AgentResponse chatAdmin(AgentRequest request, Authentication authentication) {
        if (!isAdmin(authentication)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Admin access required.");
        }

        User adminUser = resolveAuthenticatedUser(authentication);
        ChatSession session = resolveOrCreateSession(request.getSessionKey(), ASSISTANT_ADMIN, adminUser);
        String userMessage = sanitizeMessage(request.getMessage());

        if (session.getTitle() == null || session.getTitle().isBlank()) {
            session.setTitle(truncateTitle(userMessage));
        }

        List<ResponseInputItem> fallbackHistory = loadFallbackHistory(session.getId());
        saveChatMessage(session, "USER", userMessage, null);

        TurnTrackingState state = new TurnTrackingState();
        List<FunctionTool> tools = buildAdminTools();

        AgentExecutionResult execution = invokeOpenAiSafely(
                ADMIN_INSTRUCTIONS,
                session.getOpenaiPreviousResponseId(),
                fallbackHistory,
                userMessage,
                tools,
                (toolName, args) -> executeAdminTool(toolName, args, authentication, state));

        session.setOpenaiPreviousResponseId(execution.getResponseId());
        chatSessionRepository.save(session);

        saveChatMessage(session, "ASSISTANT", execution.getResponseText(), state.collectedProducts);

        AgentResponse response = new AgentResponse();
        response.setSessionKey(session.getSessionKey());
        response.setAssistantType(ASSISTANT_ADMIN);
        response.setReply(execution.getResponseText());
        response.setProducts(state.collectedProducts);
        response.setSuggestedPrompts(buildAdminSuggestions());
        return response;
    }

    @Transactional(readOnly = true)
    public AgentResponse getHistory(String sessionKey, String assistantType, Authentication authentication) {
        boolean isAdminType = ASSISTANT_ADMIN.equalsIgnoreCase(assistantType);
        if (isAdminType && !isAdmin(authentication)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Admin access required.");
        }

        User user = resolveAuthenticatedUser(authentication);
        Optional<ChatSession> sessionOpt = Optional.empty();

        if (sessionKey != null && !sessionKey.isBlank()) {
            Optional<ChatSession> byKey = chatSessionRepository.findBySessionKey(sessionKey.trim());
            if (byKey.isPresent()) {
                ChatSession found = byKey.get();
                if (assistantType.equalsIgnoreCase(found.getAssistantType()) && canAccessSession(found, user)) {
                    sessionOpt = Optional.of(found);
                }
            }
        } else if (user != null) {
            sessionOpt = chatSessionRepository.findFirstByUser_IdAndAssistantTypeOrderByUpdatedAtDesc(
                    user.getId(), assistantType);
        }

        AgentResponse response = new AgentResponse();
        response.setAssistantType(assistantType);
        response.setSuggestedPrompts(isAdminType ? buildAdminSuggestions() : buildCustomerSuggestions(user != null));

        if (sessionOpt.isEmpty()) {
            return response;
        }

        ChatSession session = sessionOpt.get();
        response.setSessionKey(session.getSessionKey());

        if (ACTION_CANCEL_ORDER.equals(session.getPendingActionType()) && session.getPendingActionTargetId() != null) {
            response.setPendingConfirmation(new PendingConfirmationDto(
                    ACTION_CANCEL_ORDER,
                    session.getPendingActionTargetId(),
                    "Confirm Order Cancellation",
                    "Confirm cancellation of Order #" + session.getPendingActionTargetId() + "?"));
        }

        List<ChatMessage> messages = chatMessageRepository.findBySession_IdOrderByCreatedAtAscIdAsc(session.getId());
        List<ChatHistoryMessageDto> historyDtos = new ArrayList<>();
        for (ChatMessage msg : messages) {
            ChatHistoryMessageDto dto = new ChatHistoryMessageDto();
            dto.setId(msg.getId());
            dto.setRole(msg.getRole());
            dto.setContent(msg.getContent());
            dto.setProducts(deserializeProductCards(msg.getMetadataJson()));
            dto.setCreatedAt(msg.getCreatedAt());
            historyDtos.add(dto);
        }
        response.setHistory(historyDtos);
        return response;
    }

    @Transactional
    public void clearSession(String sessionKey, String assistantType, Authentication authentication) {
        if (ASSISTANT_ADMIN.equalsIgnoreCase(assistantType) && !isAdmin(authentication)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Admin access required.");
        }
        if (sessionKey == null || sessionKey.isBlank()) {
            return;
        }

        User user = resolveAuthenticatedUser(authentication);
        Optional<ChatSession> sessionOpt = chatSessionRepository.findBySessionKey(sessionKey.trim());
        if (sessionOpt.isEmpty()) {
            return;
        }

        ChatSession session = sessionOpt.get();
        if (!assistantType.equalsIgnoreCase(session.getAssistantType()) || !canAccessSession(session, user)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Cannot clear this chat session.");
        }

        chatMessageRepository.deleteBySession_Id(session.getId());
        chatSessionRepository.delete(session);
    }

    private AgentResponse handlePendingConfirmationIfApplicable(
            ChatSession session,
            AgentRequest request,
            String userMessage,
            Authentication authentication) {

        if (!ACTION_CANCEL_ORDER.equals(session.getPendingActionType())
                || session.getPendingActionTargetId() == null) {
            return null;
        }

        Long targetOrderId = session.getPendingActionTargetId();
        Boolean explicitFlag = request.getConfirmAction();
        boolean matchesTarget = request.getConfirmOrderId() == null || request.getConfirmOrderId().equals(targetOrderId);

        boolean confirmedByFlag = Boolean.TRUE.equals(explicitFlag) && matchesTarget;
        boolean declinedByFlag = Boolean.FALSE.equals(explicitFlag);
        boolean confirmedByText = explicitFlag == null && isTextConfirmation(userMessage);
        boolean declinedByText = explicitFlag == null && isTextDecline(userMessage);

        if (!confirmedByFlag && !declinedByFlag && !confirmedByText && !declinedByText) {
            // User moved on to a different request; clear stale confirmation
            session.setPendingActionType(null);
            session.setPendingActionTargetId(null);
            chatSessionRepository.save(session);
            return null;
        }

        saveChatMessage(session, "USER", userMessage, null);
        session.setPendingActionType(null);
        session.setPendingActionTargetId(null);

        String reply;
        boolean orderUpdated = false;

        if (declinedByFlag || declinedByText) {
            reply = "Okay, I have kept Order #" + targetOrderId + " active and did not cancel it.";
        } else {
            Map<String, Object> result = orderTool.executeConfirmedOrderCancellation(targetOrderId, authentication);
            if (Boolean.TRUE.equals(result.get("success"))) {
                orderUpdated = true;
                reply = String.valueOf(result.get("message"));
            } else {
                reply = String.valueOf(result.getOrDefault("error", "Unable to cancel the order."));
            }
        }

        chatSessionRepository.save(session);
        saveChatMessage(session, "ASSISTANT", reply, null);

        AgentResponse response = new AgentResponse();
        response.setSessionKey(session.getSessionKey());
        response.setAssistantType(ASSISTANT_CUSTOMER);
        response.setReply(reply);
        response.setOrderUpdated(orderUpdated);
        response.setSuggestedPrompts(buildCustomerSuggestions(authentication != null && authentication.isAuthenticated()));
        return response;
    }

    private AgentExecutionResult invokeOpenAiSafely(
            String instructions,
            String previousResponseId,
            List<ResponseInputItem> fallbackHistory,
            String userMessage,
            List<FunctionTool> tools,
            OpenAIService.ToolExecutor executor) {
        try {
            return openAIService.runConversationTurn(
                    instructions,
                    previousResponseId,
                    fallbackHistory,
                    userMessage,
                    tools,
                    executor);
        } catch (IllegalStateException ex) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, ex.getMessage(), ex);
        } catch (OpenAIException ex) {
            logger.error("OpenAI API error: {}", ex.getMessage(), ex);
            String detail = ex.getMessage() != null ? ex.getMessage().replaceAll("sk-[A-Za-z0-9_\\-]+", "sk-***") : "";
            String userMsg = detail.isBlank()
                    ? "AI service is temporarily unavailable. Please try again in a moment."
                    : "OpenAI API error: " + detail;
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    userMsg,
                    ex);
        } catch (RuntimeException ex) {
            logger.error("Unexpected error running AI assistant: {}", ex.getMessage(), ex);
            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "Failed to process AI assistant request.",
                    ex);
        }
    }

    private Object executeCustomerTool(
            String toolName,
            Map<String, Object> args,
            Authentication authentication,
            TurnTrackingState state) {

        switch (toolName) {
            case "searchProducts": {
                List<ProductCardDto> products = productSearchTool.searchProducts(
                        asString(args, "query"),
                        asString(args, "categoryName"),
                        asBigDecimal(args, "minPrice"),
                        asBigDecimal(args, "maxPrice"),
                        asBoolean(args, "inStockOnly"),
                        asInt(args, "limit"));
                state.addProducts(products);
                Map<String, Object> res = new LinkedHashMap<>();
                res.put("count", products.size());
                res.put("products", products);
                return res;
            }
            case "listCategories":
                return productSearchTool.listCategories();

            case "getProductDetails": {
                Map<String, Object> res = productDetailsTool.getProductDetails(
                        asLong(args, "productId"),
                        asString(args, "productName"));
                Object card = res.get("product");
                if (card instanceof ProductCardDto) {
                    state.addProduct((ProductCardDto) card);
                }
                return res;
            }
            case "checkProductStock":
                return productDetailsTool.checkProductStock(
                        asLong(args, "productId"),
                        asString(args, "productName"));

            case "compareProducts": {
                Map<String, Object> res = productDetailsTool.compareProducts(asLongList(args, "productIds"));
                Object listObj = res.get("products");
                if (listObj instanceof List<?>) {
                    for (Object item : (List<?>) listObj) {
                        if (item instanceof ProductCardDto) {
                            state.addProduct((ProductCardDto) item);
                        }
                    }
                }
                return res;
            }
            case "getProductRecommendations": {
                List<ProductCardDto> recs = productSearchTool.getProductRecommendations(
                        asLong(args, "productId"),
                        asString(args, "categoryName"),
                        asBigDecimal(args, "maxPrice"),
                        asInt(args, "limit"));
                state.addProducts(recs);
                Map<String, Object> res = new LinkedHashMap<>();
                res.put("count", recs.size());
                res.put("recommendations", recs);
                return res;
            }
            case "addToCart": {
                Map<String, Object> res = cartTool.addToCart(
                        asLong(args, "productId"),
                        asInt(args, "quantity"),
                        authentication);
                if (Boolean.TRUE.equals(res.get("success"))) {
                    state.cartUpdated = true;
                }
                return res;
            }
            case "viewCart":
                return cartTool.viewCart(authentication);

            case "updateCart": {
                Map<String, Object> res = cartTool.updateCart(
                        asLong(args, "cartItemId"),
                        asLong(args, "productId"),
                        asInt(args, "quantity"),
                        authentication);
                if (Boolean.TRUE.equals(res.get("success"))) {
                    state.cartUpdated = true;
                }
                return res;
            }
            case "removeFromCart": {
                Map<String, Object> res = cartTool.removeFromCart(
                        asLong(args, "cartItemId"),
                        asLong(args, "productId"),
                        authentication);
                if (Boolean.TRUE.equals(res.get("success"))) {
                    state.cartUpdated = true;
                }
                return res;
            }
            case "getOrderHistory":
                return orderTool.getOrderHistory(authentication);

            case "getOrderStatus":
                return orderTool.getOrderStatus(asLong(args, "orderId"), authentication);

            case "getOrderDetails":
                return orderTool.getOrderDetails(asLong(args, "orderId"), authentication);

            case "prepareOrderCancellation": {
                Map<String, Object> res = orderTool.prepareOrderCancellation(asLong(args, "orderId"), authentication);
                if (Boolean.TRUE.equals(res.get("requiresConfirmation"))) {
                    Long orderId = asLong(res, "orderId");
                    state.pendingConfirmation = new PendingConfirmationDto(
                            ACTION_CANCEL_ORDER,
                            orderId,
                            "Confirm Order Cancellation",
                            String.valueOf(res.get("message")));
                }
                return res;
            }
            default: {
                Map<String, Object> err = new LinkedHashMap<>();
                err.put("success", false);
                err.put("error", "Unknown tool requested: " + toolName);
                return err;
            }
        }
    }

    private Object executeAdminTool(
            String toolName,
            Map<String, Object> args,
            Authentication authentication,
            TurnTrackingState state) {

        switch (toolName) {
            case "getLowStockProducts":
                return inventoryTool.getLowStockProducts(asInt(args, "threshold"), authentication);

            case "getInventorySummary":
                return inventoryTool.getInventorySummary(authentication);

            case "getPopularProducts":
                return inventoryTool.getPopularProducts(asInt(args, "limit"), authentication);

            case "getSalesSummary":
                return inventoryTool.getSalesSummary(authentication);

            case "searchProducts": {
                List<ProductCardDto> products = productSearchTool.searchProducts(
                        asString(args, "query"),
                        asString(args, "categoryName"),
                        asBigDecimal(args, "minPrice"),
                        asBigDecimal(args, "maxPrice"),
                        asBoolean(args, "inStockOnly"),
                        asInt(args, "limit"));
                state.addProducts(products);
                return products;
            }
            case "listCategories":
                return productSearchTool.listCategories();

            case "getProductDetails":
                return productDetailsTool.getProductDetails(
                        asLong(args, "productId"),
                        asString(args, "productName"));

            default: {
                Map<String, Object> err = new LinkedHashMap<>();
                err.put("success", false);
                err.put("error", "Unknown or unauthorized admin tool: " + toolName);
                return err;
            }
        }
    }

    private List<FunctionTool> buildCustomerTools() {
        List<FunctionTool> tools = new ArrayList<>();

        tools.add(openAIService.buildFunctionTool(
                "searchProducts",
                "Search live NexCart products in MySQL by keyword, category name, price range, and stock availability.",
                mapOf(
                        "query", prop("string", "Search keywords matching product name or description."),
                        "categoryName", prop("string", "Category name filter (e.g. Electronics, Fashion)."),
                        "minPrice", prop("number", "Minimum price in INR."),
                        "maxPrice", prop("number", "Maximum price in INR."),
                        "inStockOnly", prop("boolean", "Set true to return only products currently in stock."),
                        "limit", prop("integer", "Maximum number of products to return (1-12).")),
                Collections.emptyList()));

        tools.add(openAIService.buildFunctionTool(
                "listCategories",
                "List all store product categories with descriptions and product counts.",
                Collections.emptyMap(),
                Collections.emptyList()));

        tools.add(openAIService.buildFunctionTool(
                "getProductDetails",
                "Retrieve full details, pricing, stock availability, and category info for a specific product.",
                mapOf(
                        "productId", prop("integer", "Numeric product ID."),
                        "productName", prop("string", "Exact or partial product name if productId is unknown.")),
                Collections.emptyList()));

        tools.add(openAIService.buildFunctionTool(
                "checkProductStock",
                "Check current stock quantity and availability for a specific product.",
                mapOf(
                        "productId", prop("integer", "Numeric product ID."),
                        "productName", prop("string", "Product name if productId is unknown.")),
                Collections.emptyList()));

        tools.add(openAIService.buildFunctionTool(
                "compareProducts",
                "Compare multiple products side by side by their product IDs (up to 4).",
                mapOf("productIds", arrayProp("integer", "List of product IDs to compare.")),
                List.of("productIds")));

        tools.add(openAIService.buildFunctionTool(
                "getProductRecommendations",
                "Recommend in-stock related or alternative products based on productId, category, or budget.",
                mapOf(
                        "productId", prop("integer", "Optional reference product ID."),
                        "categoryName", prop("string", "Optional preferred category name."),
                        "maxPrice", prop("number", "Optional maximum budget in INR."),
                        "limit", prop("integer", "Maximum recommendations (1-8).")),
                Collections.emptyList()));

        tools.add(openAIService.buildFunctionTool(
                "addToCart",
                "Add a product to the authenticated customer's shopping bag.",
                mapOf(
                        "productId", prop("integer", "Numeric ID of the product to add."),
                        "quantity", prop("integer", "Quantity to add (defaults to 1).")),
                List.of("productId")));

        tools.add(openAIService.buildFunctionTool(
                "viewCart",
                "View all items, quantities, and subtotal in the authenticated customer's shopping bag.",
                Collections.emptyMap(),
                Collections.emptyList()));

        tools.add(openAIService.buildFunctionTool(
                "updateCart",
                "Update quantity of an item in the authenticated customer's shopping bag (quantity 0 removes item).",
                mapOf(
                        "cartItemId", prop("integer", "Cart item ID (optional if productId is provided)."),
                        "productId", prop("integer", "Product ID (optional if cartItemId is provided)."),
                        "quantity", prop("integer", "New quantity (0 or greater).")),
                List.of("quantity")));

        tools.add(openAIService.buildFunctionTool(
                "removeFromCart",
                "Remove an item from the authenticated customer's shopping bag.",
                mapOf(
                        "cartItemId", prop("integer", "Cart item ID."),
                        "productId", prop("integer", "Product ID if cartItemId is not known.")),
                Collections.emptyList()));

        tools.add(openAIService.buildFunctionTool(
                "getOrderHistory",
                "Get the authenticated customer's past and active orders.",
                Collections.emptyMap(),
                Collections.emptyList()));

        tools.add(openAIService.buildFunctionTool(
                "getOrderStatus",
                "Check status, tracking steps, and estimated delivery for a specific customer order.",
                mapOf("orderId", prop("integer", "Numeric order ID.")),
                List.of("orderId")));

        tools.add(openAIService.buildFunctionTool(
                "getOrderDetails",
                "Get complete item breakdown, delivery address, tracking steps, and totals for a specific customer order.",
                mapOf("orderId", prop("integer", "Numeric order ID.")),
                List.of("orderId")));

        tools.add(openAIService.buildFunctionTool(
                "prepareOrderCancellation",
                "Validate order eligibility and request explicit customer confirmation before cancelling a PENDING COD order.",
                mapOf("orderId", prop("integer", "Numeric order ID to cancel.")),
                List.of("orderId")));

        return tools;
    }

    private List<FunctionTool> buildAdminTools() {
        List<FunctionTool> tools = new ArrayList<>();

        tools.add(openAIService.buildFunctionTool(
                "getLowStockProducts",
                "List products whose stock quantity is at or below the threshold.",
                mapOf("threshold", prop("integer", "Stock threshold (defaults to 5).")),
                Collections.emptyList()));

        tools.add(openAIService.buildFunctionTool(
                "getInventorySummary",
                "Generate full store inventory summary including stock counts, estimated value, and category breakdown.",
                Collections.emptyMap(),
                Collections.emptyList()));

        tools.add(openAIService.buildFunctionTool(
                "getPopularProducts",
                "Identify top selling products ranked by units sold and revenue from valid orders.",
                mapOf("limit", prop("integer", "Number of top products to return (defaults to 5).")),
                Collections.emptyList()));

        tools.add(openAIService.buildFunctionTool(
                "getSalesSummary",
                "Provide overall sales summary including total orders, revenue, average order value, status breakdown, payment breakdown, and customer count.",
                Collections.emptyMap(),
                Collections.emptyList()));

        tools.add(openAIService.buildFunctionTool(
                "searchProducts",
                "Search catalog products by keyword, category, or stock filter.",
                mapOf(
                        "query", prop("string", "Search query."),
                        "categoryName", prop("string", "Category name."),
                        "minPrice", prop("number", "Min price."),
                        "maxPrice", prop("number", "Max price."),
                        "inStockOnly", prop("boolean", "Filter in-stock only."),
                        "limit", prop("integer", "Max results.")),
                Collections.emptyList()));

        tools.add(openAIService.buildFunctionTool(
                "listCategories",
                "List store categories and product counts.",
                Collections.emptyMap(),
                Collections.emptyList()));

        tools.add(openAIService.buildFunctionTool(
                "getProductDetails",
                "Inspect detailed info of a specific product.",
                mapOf(
                        "productId", prop("integer", "Product ID."),
                        "productName", prop("string", "Product name.")),
                Collections.emptyList()));

        return tools;
    }

    private ChatSession resolveOrCreateSession(String requestedKey, String assistantType, User user) {
        if (requestedKey != null && !requestedKey.isBlank()) {
            Optional<ChatSession> existingOpt = chatSessionRepository.findBySessionKey(requestedKey.trim());
            if (existingOpt.isPresent()) {
                ChatSession existing = existingOpt.get();
                if (assistantType.equalsIgnoreCase(existing.getAssistantType()) && canAccessSession(existing, user)) {
                    if (existing.getUser() == null && user != null) {
                        existing.setUser(user);
                    }
                    return existing;
                }
            }
        }

        ChatSession session = new ChatSession();
        session.setSessionKey(UUID.randomUUID().toString());
        session.setAssistantType(assistantType);
        session.setUser(user);
        return chatSessionRepository.save(session);
    }

    private boolean canAccessSession(ChatSession session, User currentUser) {
        if (session.getUser() == null) {
            return ASSISTANT_CUSTOMER.equalsIgnoreCase(session.getAssistantType());
        }
        return currentUser != null && session.getUser().getId().equals(currentUser.getId());
    }

    private User resolveAuthenticatedUser(Authentication authentication) {
        if (authentication == null
                || !authentication.isAuthenticated()
                || authentication.getName() == null
                || "anonymousUser".equalsIgnoreCase(authentication.getName())) {
            return null;
        }
        return userRepository.findByEmail(authentication.getName()).orElse(null);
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

    private List<ResponseInputItem> loadFallbackHistory(Long sessionId) {
        List<ChatMessage> recentDesc = chatMessageRepository.findTop20BySession_IdOrderByCreatedAtDescIdDesc(sessionId);
        Collections.reverse(recentDesc);
        List<ResponseInputItem> items = new ArrayList<>();
        for (ChatMessage msg : recentDesc) {
            items.add(openAIService.buildHistoryMessage(msg.getRole(), msg.getContent()));
        }
        return items;
    }

    private void saveChatMessage(ChatSession session, String role, String content, List<ProductCardDto> products) {
        ChatMessage message = new ChatMessage();
        message.setSession(session);
        message.setRole(role);
        message.setContent(content);
        if (products != null && !products.isEmpty()) {
            try {
                message.setMetadataJson(objectMapper.writeValueAsString(products));
            } catch (Exception ex) {
                logger.warn("Could not serialize message product metadata: {}", ex.getMessage());
            }
        }
        chatMessageRepository.save(message);
    }

    private List<ProductCardDto> deserializeProductCards(String metadataJson) {
        if (metadataJson == null || metadataJson.isBlank()) {
            return Collections.emptyList();
        }
        try {
            ProductCardDto[] arr = objectMapper.readValue(metadataJson, ProductCardDto[].class);
            if (arr == null) {
                return Collections.emptyList();
            }
            List<ProductCardDto> list = new ArrayList<>();
            Collections.addAll(list, arr);
            return list;
        } catch (Exception ex) {
            return Collections.emptyList();
        }
    }

    private String sanitizeMessage(String message) {
        if (message == null || message.trim().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Message cannot be empty.");
        }
        String trimmed = message.trim();
        if (trimmed.length() > 2000) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Message is too long (max 2000 characters).");
        }
        return trimmed;
    }

    private String truncateTitle(String message) {
        return message.length() <= 100 ? message : message.substring(0, 97) + "...";
    }

    private boolean isTextConfirmation(String msg) {
        String lower = msg.toLowerCase(Locale.ROOT).trim();
        return lower.equals("yes")
                || lower.equals("confirm")
                || lower.equals("yes confirm")
                || lower.equals("confirm cancel")
                || lower.equals("yes cancel")
                || lower.equals("haan")
                || lower.equals("haan cancel")
                || lower.equals("ok cancel");
    }

    private boolean isTextDecline(String msg) {
        String lower = msg.toLowerCase(Locale.ROOT).trim();
        return lower.equals("no")
                || lower.equals("cancel")
                || lower.equals("don't cancel")
                || lower.equals("do not cancel")
                || lower.equals("keep order")
                || lower.equals("nahi");
    }

    private List<String> buildCustomerSuggestions(boolean authenticated) {
        List<String> suggestions = new ArrayList<>();
        suggestions.add("Show me in-stock products under ₹5,000");
        suggestions.add("What categories are available?");
        if (authenticated) {
            suggestions.add("Show my shopping bag");
            suggestions.add("Track my latest order");
        } else {
            suggestions.add("Recommend trending products");
            suggestions.add("What payment methods do you accept?");
        }
        return suggestions;
    }

    private List<String> buildAdminSuggestions() {
        List<String> suggestions = new ArrayList<>();
        suggestions.add("Which products are low on stock?");
        suggestions.add("Give me a sales and revenue summary");
        suggestions.add("What are our most popular selling products?");
        suggestions.add("Show full inventory summary by category");
        return suggestions;
    }

    private Map<String, Object> prop(String type, String description) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("type", type);
        map.put("description", description);
        return map;
    }

    private Map<String, Object> arrayProp(String itemType, String description) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("type", "array");
        map.put("items", Map.of("type", itemType));
        map.put("description", description);
        return map;
    }

    private Map<String, Object> mapOf(Object... pairs) {
        Map<String, Object> map = new LinkedHashMap<>();
        for (int i = 0; i + 1 < pairs.length; i += 2) {
            map.put(String.valueOf(pairs[i]), pairs[i + 1]);
        }
        return map;
    }

    private String asString(Map<String, Object> args, String key) {
        Object val = args != null ? args.get(key) : null;
        return val != null ? String.valueOf(val) : null;
    }

    private Long asLong(Map<String, Object> args, String key) {
        Object val = args != null ? args.get(key) : null;
        if (val instanceof Number) {
            return ((Number) val).longValue();
        }
        if (val instanceof String) {
            try {
                return Long.parseLong(((String) val).trim());
            } catch (NumberFormatException ignored) {
                return null;
            }
        }
        return null;
    }

    private Integer asInt(Map<String, Object> args, String key) {
        Object val = args != null ? args.get(key) : null;
        if (val instanceof Number) {
            return ((Number) val).intValue();
        }
        if (val instanceof String) {
            try {
                return Integer.parseInt(((String) val).trim());
            } catch (NumberFormatException ignored) {
                return null;
            }
        }
        return null;
    }

    private BigDecimal asBigDecimal(Map<String, Object> args, String key) {
        Object val = args != null ? args.get(key) : null;
        if (val instanceof BigDecimal) {
            return (BigDecimal) val;
        }
        if (val instanceof Number) {
            return BigDecimal.valueOf(((Number) val).doubleValue());
        }
        if (val instanceof String) {
            try {
                return new BigDecimal(((String) val).trim());
            } catch (NumberFormatException ignored) {
                return null;
            }
        }
        return null;
    }

    private Boolean asBoolean(Map<String, Object> args, String key) {
        Object val = args != null ? args.get(key) : null;
        if (val instanceof Boolean) {
            return (Boolean) val;
        }
        if (val instanceof String) {
            return Boolean.parseBoolean(((String) val).trim());
        }
        return null;
    }

    private List<Long> asLongList(Map<String, Object> args, String key) {
        Object val = args != null ? args.get(key) : null;
        if (!(val instanceof List<?>)) {
            return Collections.emptyList();
        }
        List<Long> ids = new ArrayList<>();
        for (Object item : (List<?>) val) {
            if (item instanceof Number) {
                ids.add(((Number) item).longValue());
            } else if (item instanceof String) {
                try {
                    ids.add(Long.parseLong(((String) item).trim()));
                } catch (NumberFormatException ignored) {
                    // Skip unparseable item
                }
            }
        }
        return ids;
    }

    private static class TurnTrackingState {
        private final List<ProductCardDto> collectedProducts = new ArrayList<>();
        private boolean cartUpdated;
        private boolean orderUpdated;
        private PendingConfirmationDto pendingConfirmation;

        void addProducts(List<ProductCardDto> products) {
            if (products == null) {
                return;
            }
            for (ProductCardDto dto : products) {
                addProduct(dto);
            }
        }

        void addProduct(ProductCardDto dto) {
            if (dto == null || dto.getId() == null || collectedProducts.size() >= 6) {
                return;
            }
            for (ProductCardDto existing : collectedProducts) {
                if (dto.getId().equals(existing.getId())) {
                    return;
                }
            }
            collectedProducts.add(dto);
        }
    }
}
