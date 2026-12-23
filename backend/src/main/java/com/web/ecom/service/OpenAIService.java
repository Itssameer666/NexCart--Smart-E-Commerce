package com.web.ecom.service;

import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import com.openai.client.OpenAIClient;
import com.openai.core.JsonValue;
import com.openai.errors.OpenAIException;
import com.openai.models.responses.EasyInputMessage;
import com.openai.models.responses.FunctionTool;
import com.openai.models.responses.Response;
import com.openai.models.responses.ResponseCreateParams;
import com.openai.models.responses.ResponseFunctionToolCall;
import com.openai.models.responses.ResponseInputItem;
import com.openai.models.responses.ResponseOutputItem;
import com.web.ecom.config.OpenAIConfig;

import tools.jackson.databind.ObjectMapper;

@Service
public class OpenAIService {

    private static final Logger logger = LoggerFactory.getLogger(OpenAIService.class);

    private final OpenAIClient openAIClient;
    private final OpenAIConfig openAIConfig;
    private final ObjectMapper objectMapper;

    public OpenAIService(
            OpenAIClient openAIClient,
            OpenAIConfig openAIConfig,
            ObjectMapper objectMapper) {
        this.openAIClient = openAIClient;
        this.openAIConfig = openAIConfig;
        this.objectMapper = objectMapper;
    }

    public boolean isConfigured() {
        return openAIConfig.isConfigured();
    }

    public FunctionTool buildFunctionTool(
            String name,
            String description,
            Map<String, Object> properties,
            List<String> requiredFields) {

        FunctionTool.Parameters.Builder paramBuilder = FunctionTool.Parameters.builder()
                .putAdditionalProperty("type", JsonValue.from("object"))
                .putAdditionalProperty(
                        "properties",
                        JsonValue.from(properties != null ? properties : Collections.emptyMap()))
                .putAdditionalProperty("additionalProperties", JsonValue.from(false));

        if (requiredFields != null && !requiredFields.isEmpty()) {
            paramBuilder.putAdditionalProperty("required", JsonValue.from(requiredFields));
        }

        return FunctionTool.builder()
                .name(name)
                .description(description)
                .parameters(paramBuilder.build())
                .strict(false)
                .build();
    }

    public ResponseInputItem buildHistoryMessage(String role, String content) {
        EasyInputMessage.Role easyRole = "ASSISTANT".equalsIgnoreCase(role)
                ? EasyInputMessage.Role.ASSISTANT
                : EasyInputMessage.Role.USER;

        return ResponseInputItem.ofEasyInputMessage(
                EasyInputMessage.builder()
                        .role(easyRole)
                        .content(content != null ? content : "")
                        .build());
    }

    public AgentExecutionResult runConversationTurn(
            String instructions,
            String previousResponseId,
            List<ResponseInputItem> fallbackHistory,
            String userMessage,
            List<FunctionTool> tools,
            ToolExecutor toolExecutor) {

        if (!openAIConfig.isConfigured()) {
            throw new IllegalStateException(
                    "OPENAI_API_KEY is not configured on the backend server. Please set the environment variable and restart.");
        }

        int maxRounds = Math.max(1, Math.min(openAIConfig.getMaxToolRounds(), 8));
        Response response = createInitialResponse(instructions, previousResponseId, fallbackHistory, userMessage, tools);

        int roundsExecuted = 0;
        while (roundsExecuted < maxRounds) {
            List<ResponseFunctionToolCall> functionCalls = extractFunctionCalls(response);
            if (functionCalls.isEmpty()) {
                break;
            }

            roundsExecuted++;
            List<ResponseInputItem> toolOutputItems = new ArrayList<>();

            for (ResponseFunctionToolCall call : functionCalls) {
                String toolName = call.name().orElse("");
                Map<String, Object> arguments = parseArguments(call.arguments().orElse(""));
                Object toolResult;
                try {
                    toolResult = toolExecutor.execute(toolName, arguments);
                } catch (Exception ex) {
                    logger.warn("Tool execution failed for {}: {}", toolName, ex.getMessage());
                    Map<String, Object> err = new LinkedHashMap<>();
                    err.put("success", false);
                    err.put("error", "Tool execution error: " + ex.getMessage());
                    toolResult = err;
                }

                String resultJson = toJsonString(toolResult);
                ResponseInputItem.FunctionCallOutput callOutput = ResponseInputItem.FunctionCallOutput.builder()
                        .callId(call.callId())
                        .output(resultJson)
                        .build();
                toolOutputItems.add(ResponseInputItem.ofFunctionCallOutput(callOutput));
            }

            ResponseCreateParams.Builder nextParams = ResponseCreateParams.builder()
                    .model(openAIConfig.getModel())
                    .instructions(instructions)
                    .previousResponseId(response.id())
                    .maxOutputTokens((long) openAIConfig.getMaxOutputTokens())
                    .input(ResponseCreateParams.Input.ofResponse(toolOutputItems));

            addTools(nextParams, tools);
            response = openAIClient.responses().create(nextParams.build());
        }

        String text = extractOutputText(response);
        if (text.isBlank()) {
            text = "I checked your request, but I could not generate a complete answer right now. Please try rephrasing.";
        }

        return new AgentExecutionResult(text, response.id().orElse(null), roundsExecuted);
    }

    private Response createInitialResponse(
            String instructions,
            String previousResponseId,
            List<ResponseInputItem> fallbackHistory,
            String userMessage,
            List<FunctionTool> tools) {

        boolean hasPrevId = previousResponseId != null && !previousResponseId.isBlank();

        if (hasPrevId) {
            try {
                List<ResponseInputItem> singleTurn = new ArrayList<>();
                singleTurn.add(buildHistoryMessage("USER", userMessage));

                ResponseCreateParams.Builder params = ResponseCreateParams.builder()
                        .model(openAIConfig.getModel())
                        .instructions(instructions)
                        .previousResponseId(previousResponseId)
                        .maxOutputTokens((long) openAIConfig.getMaxOutputTokens())
                        .input(ResponseCreateParams.Input.ofResponse(singleTurn));

                addTools(params, tools);
                return openAIClient.responses().create(params.build());
            } catch (OpenAIException ex) {
                logger.warn("Chaining with previousResponseId failed ({}), retrying with DB chat history.", ex.getMessage());
            }
        }

        List<ResponseInputItem> inputItems = new ArrayList<>();
        if (fallbackHistory != null) {
            inputItems.addAll(fallbackHistory);
        }
        inputItems.add(buildHistoryMessage("USER", userMessage));

        ResponseCreateParams.Builder params = ResponseCreateParams.builder()
                .model(openAIConfig.getModel())
                .instructions(instructions)
                .maxOutputTokens((long) openAIConfig.getMaxOutputTokens())
                .input(ResponseCreateParams.Input.ofResponse(inputItems));

        addTools(params, tools);
        return openAIClient.responses().create(params.build());
    }

    private void addTools(ResponseCreateParams.Builder builder, List<FunctionTool> tools) {
        if (tools == null) {
            return;
        }
        for (FunctionTool tool : tools) {
            builder.addTool(tool);
        }
    }

    private List<ResponseFunctionToolCall> extractFunctionCalls(Response response) {
        List<ResponseFunctionToolCall> calls = new ArrayList<>();
        if (response == null || response.output().isEmpty()) {
            return calls;
        }
        for (ResponseOutputItem item : response.output().get()) {
            if (item.isFunctionCall()) {
                calls.add(item.asFunctionCall());
            }
        }
        return calls;
    }

    private String extractOutputText(Response response) {
        if (response == null || response.output().isEmpty()) {
            return "";
        }
        StringBuilder sb = new StringBuilder();
        response.output().get().stream()
                .flatMap(item -> item.message().stream())
                .flatMap(msg -> msg.content().stream().flatMap(List::stream))
                .flatMap(content -> content.outputText().stream())
                .forEach(text -> text.text().ifPresent(value -> {
                    if (!value.isBlank()) {
                        if (sb.length() > 0) {
                            sb.append("\n");
                        }
                        sb.append(value);
                    }
                }));
        return sb.toString().trim();
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> parseArguments(String argumentsJson) {
        if (argumentsJson == null || argumentsJson.isBlank()) {
            return Collections.emptyMap();
        }
        try {
            Map<String, Object> parsed = objectMapper.readValue(argumentsJson, LinkedHashMap.class);
            return parsed != null ? parsed : Collections.emptyMap();
        } catch (Exception ex) {
            logger.warn("Failed to parse tool arguments JSON: {}", ex.getMessage());
            return Collections.emptyMap();
        }
    }

    private String toJsonString(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (Exception ex) {
            logger.warn("Failed to serialize tool output: {}", ex.getMessage());
            return "{\"success\":false,\"error\":\"Unable to serialize tool result\"}";
        }
    }

    @FunctionalInterface
    public interface ToolExecutor {
        Object execute(String toolName, Map<String, Object> arguments);
    }

    public static class AgentExecutionResult {
        private final String responseText;
        private final String responseId;
        private final int toolRoundsExecuted;

        public AgentExecutionResult(String responseText, String responseId, int toolRoundsExecuted) {
            this.responseText = responseText;
            this.responseId = responseId;
            this.toolRoundsExecuted = toolRoundsExecuted;
        }

        public String getResponseText() {
            return responseText;
        }

        public String getResponseId() {
            return responseId;
        }

        public int getToolRoundsExecuted() {
            return toolRoundsExecuted;
        }
    }
}
