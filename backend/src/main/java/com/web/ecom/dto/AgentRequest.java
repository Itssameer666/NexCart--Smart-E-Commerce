package com.web.ecom.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class AgentRequest {

    @Size(max = 64, message = "Invalid session key")
    private String sessionKey;

    @NotBlank(message = "Message cannot be empty")
    @Size(max = 2000, message = "Message must be 2000 characters or fewer")
    private String message;

    private Boolean confirmAction;

    private Long confirmOrderId;

    public AgentRequest() {
    }

    public String getSessionKey() {
        return sessionKey;
    }

    public void setSessionKey(String sessionKey) {
        this.sessionKey = sessionKey;
    }

    public String getMessage() {
        return message;
    }

    public void setMessage(String message) {
        this.message = message;
    }

    public Boolean getConfirmAction() {
        return confirmAction;
    }

    public void setConfirmAction(Boolean confirmAction) {
        this.confirmAction = confirmAction;
    }

    public Long getConfirmOrderId() {
        return confirmOrderId;
    }

    public void setConfirmOrderId(Long confirmOrderId) {
        this.confirmOrderId = confirmOrderId;
    }
}
