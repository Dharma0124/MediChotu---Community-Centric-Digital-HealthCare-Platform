package com.myapps.healthcare.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.LocalDateTime;

/**
 * Stores blacklisted JWT token IDs (JTI).
 * TTL index auto-deletes after 1 hour (matching access token expiry).
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "token_blacklist")
public class TokenBlacklist {
    @Id
    private String id;

    @Indexed(unique = true)
    private String jti; // JWT ID

    @Indexed
    private String email;

    // Auto-expire after 1 hour (3600 seconds)
    @Indexed(expireAfterSeconds = 3600)
    private LocalDateTime blacklistedAt;
}
