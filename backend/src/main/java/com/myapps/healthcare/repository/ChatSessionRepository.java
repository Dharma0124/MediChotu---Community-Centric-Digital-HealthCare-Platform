package com.myapps.healthcare.repository;

import com.myapps.healthcare.model.ChatSession;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.Optional;

public interface ChatSessionRepository extends MongoRepository<ChatSession, String> {

    Optional<ChatSession> findByPatientIdAndStatus(String patientId, ChatSession.SessionStatus status);
}
