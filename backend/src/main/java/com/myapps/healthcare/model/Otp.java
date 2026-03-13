package com.myapps.healthcare.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;
import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "otps")
public class Otp {
    @Id
    private String id;

    @Indexed // Indexes email for faster lookups during verification
    private String email;

    private String otpCode;

    // Security: Track attempts to prevent brute force (future implementation hook)
    @Builder.Default
    private int attempts = 0; 

    // Scalability: This record will self-destruct 300 seconds (5 mins) after creation
    // Note: MongoDB requires a TTL index to be created on this field manually or via auto-config
    @Indexed(expireAfterSeconds = 300) 
    private LocalDateTime createdAt;
}