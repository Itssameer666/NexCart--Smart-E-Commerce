package com.web.ecom.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import com.web.ecom.model.ChatMessage;

public interface ChatMessageRepository extends JpaRepository<ChatMessage, Long> {

    List<ChatMessage> findBySession_IdOrderByCreatedAtAscIdAsc(Long sessionId);

    List<ChatMessage> findTop20BySession_IdOrderByCreatedAtDescIdDesc(Long sessionId);

    void deleteBySession_Id(Long sessionId);
}
