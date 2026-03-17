package com.myapps.healthcare.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "chat_sessions")
@CompoundIndex(name = "patient_status_idx", def = "{'patientId': 1, 'status': 1}")
public class ChatSession {

    @Id
    private String id;

    @Indexed
    private String patientId;

    @Builder.Default
    private List<ChatMessage> messages = new ArrayList<>();

    private PatientCtx patientContext;

    private SessionStatus status;

    private String title;  // Auto-generated title (e.g., "Consultation - Diabetes") for chat history

    private LocalDateTime createdAt;

    @Indexed
    @Builder.Default
    private LocalDateTime lastActivityAt = LocalDateTime.now();  // Track activity without auto-expiring (disabled TTL)

    public enum SessionStatus { ACTIVE, CLOSED }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ChatMessage {
        private String role;   // "user" or "assistant"
        private String content;
        private LocalDateTime timestamp;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class PatientCtx {
        private String name;
        private String email;
        private int age;
        private String gender;
        private String conditions;
    }
}
