package com.myapps.healthcare.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.Id;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.CompoundIndexes;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "reminder_jobs")
@CompoundIndexes({
    @CompoundIndex(def = "{'status': 1, 'nextAttemptAt': 1}", name = "idx_status_next_attempt"),
    @CompoundIndex(def = "{'appointmentId': 1, 'type': 1}", name = "uniq_appointment_type", unique = true)
})
public class ReminderJob {

    @Id
    private String id;

    @Indexed
    private String appointmentId;

    private ReminderType type;

    @Indexed
    private ReminderJobStatus status;

    private String patientId;
    private String patientEmail;
    private String patientName;
    private String doctorName;
    private String appointmentDate;
    private String appointmentTime;

    @Indexed
    private LocalDateTime dueAt;

    @Indexed
    private LocalDateTime nextAttemptAt;

    @Builder.Default
    private int retryCount = 0;

    private LocalDateTime sentAt;
    private LocalDateTime cancelledAt;
    private String lastError;

    // TTL index: terminal jobs are auto-cleaned after retention window.
    @Indexed(name = "idx_expires_at", expireAfterSeconds = 0)
    private LocalDateTime expiresAt;

    @CreatedDate
    private LocalDateTime createdAt;

    @LastModifiedDate
    private LocalDateTime updatedAt;
}