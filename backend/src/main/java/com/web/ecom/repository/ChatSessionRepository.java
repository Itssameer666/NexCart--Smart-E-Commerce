package com.web.ecom.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.web.ecom.model.ChatSession;

public interface ChatSessionRepository extends JpaRepository<ChatSession, Long> {

    Optional<ChatSession> findBySessionKey(String sessionKey);

    Optional<ChatSession> findBySessionKeyAndUser_Id(String sessionKey, Long userId);

    List<ChatSession> findByUser_IdAndAssistantTypeOrderByUpdatedAtDesc(Long userId, String assistantType);

    Optional<ChatSession> findFirstByUser_IdAndAssistantTypeOrderByUpdatedAtDesc(Long userId, String assistantType);
}
