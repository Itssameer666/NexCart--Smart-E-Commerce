package com.web.ecom.controller;

import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.web.ecom.dto.AgentRequest;
import com.web.ecom.dto.AgentResponse;
import com.web.ecom.service.AgentService;
import com.web.ecom.service.OpenAIService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api")
public class AgentController {

    private static final Logger logger = LoggerFactory.getLogger(AgentController.class);

    private final AgentService agentService;
    private final OpenAIService openAIService;

    public AgentController(AgentService agentService, OpenAIService openAIService) {
        this.agentService = agentService;
        this.openAIService = openAIService;
    }

    @GetMapping("/agent/status")
    public ResponseEntity<Map<String, Object>> getAgentStatus() {
        return ResponseEntity.ok(Map.of(
                "configured", openAIService.isConfigured(),
                "assistant", "NexCart AI Assistant"));
    }

    @PostMapping("/agent/chat")
    public ResponseEntity<AgentResponse> chatWithCustomerAssistant(
            @Valid @RequestBody AgentRequest request,
            Authentication authentication) {
        return ResponseEntity.ok(agentService.chatCustomer(request, authentication));
    }

    @GetMapping("/agent/history")
    public ResponseEntity<AgentResponse> getCustomerHistory(
            @RequestParam(required = false) String sessionKey,
            Authentication authentication) {
        return ResponseEntity.ok(agentService.getHistory(sessionKey, "CUSTOMER", authentication));
    }

    @DeleteMapping("/agent/history/{sessionKey}")
    public ResponseEntity<Map<String, Object>> clearCustomerHistory(
            @PathVariable String sessionKey,
            Authentication authentication) {
        agentService.clearSession(sessionKey, "CUSTOMER", authentication);
        return ResponseEntity.ok(Map.of("cleared", true));
    }

    @PostMapping("/admin/agent/chat")
    public ResponseEntity<AgentResponse> chatWithAdminAssistant(
            @Valid @RequestBody AgentRequest request,
            Authentication authentication) {
        return ResponseEntity.ok(agentService.chatAdmin(request, authentication));
    }

    @GetMapping("/admin/agent/history")
    public ResponseEntity<AgentResponse> getAdminHistory(
            @RequestParam(required = false) String sessionKey,
            Authentication authentication) {
        return ResponseEntity.ok(agentService.getHistory(sessionKey, "ADMIN", authentication));
    }

    @DeleteMapping("/admin/agent/history/{sessionKey}")
    public ResponseEntity<Map<String, Object>> clearAdminHistory(
            @PathVariable String sessionKey,
            Authentication authentication) {
        agentService.clearSession(sessionKey, "ADMIN", authentication);
        return ResponseEntity.ok(Map.of("cleared", true));
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, Object>> handleAgentStatusException(ResponseStatusException ex) {
        String reason = ex.getReason() != null ? ex.getReason() : "Request failed.";
        return ResponseEntity.status(ex.getStatusCode()).body(Map.of(
                "status", ex.getStatusCode().value(),
                "error", reason,
                "message", reason));
    }

    @ExceptionHandler(Throwable.class)
    public ResponseEntity<Map<String, Object>> handleAgentUnexpectedError(Throwable ex) {
        logger.error("Agent endpoint unexpected failure", ex);
        Throwable root = ex;
        while (root.getCause() != null && root.getCause() != root) {
            root = root.getCause();
        }
        String detail = root.getClass().getSimpleName()
                + (root.getMessage() != null ? ": " + root.getMessage() : "");
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of(
                "status", 500,
                "error", detail,
                "message", detail));
    }
}
