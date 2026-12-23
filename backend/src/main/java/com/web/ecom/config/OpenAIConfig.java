package com.web.ecom.config;

import java.time.Duration;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import com.openai.client.OpenAIClient;
import com.openai.client.okhttp.OpenAIOkHttpClient;

@Configuration
public class OpenAIConfig {

    @Value("${openai.api.key:}")
    private String apiKey;

    @Value("${openai.model:gpt-4.1-mini}")
    private String model;

    @Value("${openai.timeout.seconds:30}")
    private long timeoutSeconds;

    @Value("${openai.max.tool.rounds:5}")
    private int maxToolRounds;

    @Value("${openai.max.output.tokens:800}")
    private int maxOutputTokens;

    @Bean
    public OpenAIClient openAIClient() {
        String resolvedKey = resolveApiKey();
        if (resolvedKey == null || resolvedKey.isBlank()) {
            // Prevents Spring Boot startup failure when OPENAI_API_KEY is not set yet;
            // OpenAIService checks isConfigured() before making any API call.
            resolvedKey = "MISSING_OPENAI_API_KEY";
        }

        long safeTimeout = timeoutSeconds > 0 ? timeoutSeconds : 30;
        return OpenAIOkHttpClient.builder()
                .apiKey(resolvedKey)
                .timeout(Duration.ofSeconds(safeTimeout))
                .maxRetries(2)
                .build();
    }

    public boolean isConfigured() {
        String resolvedKey = resolveApiKey();
        return resolvedKey != null && !resolvedKey.isBlank();
    }

    private String resolveApiKey() {
        if (apiKey != null && !apiKey.isBlank()) {
            return apiKey.trim();
        }
        String envKey = System.getenv("OPENAI_API_KEY");
        return envKey != null ? envKey.trim() : "";
    }

    public String getModel() {
        return (model != null && !model.isBlank()) ? model.trim() : "gpt-4.1-mini";
    }

    public long getTimeoutSeconds() {
        return timeoutSeconds > 0 ? timeoutSeconds : 30;
    }

    public int getMaxToolRounds() {
        return maxToolRounds > 0 ? maxToolRounds : 5;
    }

    public int getMaxOutputTokens() {
        return maxOutputTokens > 0 ? maxOutputTokens : 800;
    }
}
