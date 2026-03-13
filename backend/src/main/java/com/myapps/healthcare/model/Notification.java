package com.myapps.healthcare.model;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;
import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "notifications")
@CompoundIndex(def = "{'userId': 1, 'isRead': 1}", name = "idx_user_read")
public class Notification {

    @Id
    private String id;

    @Indexed
    private String userId;
    private String message;

    @JsonProperty("isRead")
    @Builder.Default
    private boolean isRead = false;

    @CreatedDate
    private LocalDateTime timestamp;
}