package com.myapps.healthcare.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.Id;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "receptionists")
public class Receptionist {
    @Id
    private String id;  // Unique MongoDB ObjectId - used for all queries and storage

    // ========== SYSTEM-ONLY FIELDS (Never Editable) ==========
    // Email & password cannot be changed via any endpoint
    // Use separate /api/auth/change-password endpoint for password changes
    
    @Indexed(unique = true)
    private String email;  // Unique across system - used for authentication
    
    @JsonIgnore
    private String password;  // Encrypted password - never returned in API responses

    // ========== EMAIL VERIFICATION (Security Feature) ==========
    // Email must be verified before receptionist can manage hospital
    
    @Builder.Default
    private boolean emailVerified = false;  // Whether receptionist has verified their email
    
    @JsonIgnore
    private String emailVerificationToken;  // Token sent to email for verification link
    
    // ========== RECEPTIONIST-EDITABLE FIELDS (Personal & Hospital Info) ==========
    // Can be edited by receptionist themselves or hospital super-admin
    
    private String firstName;  // First name
    private String lastName;   // Last name
    
    // ========== HOSPITAL ASSIGNMENT (May require Admin Override) ==========
    // Which hospital this receptionist works for
    
    @Indexed 
    private String hospitalId;  // Hospital assignment - which hospital this receptionist manages
    
    private String designation;  // Job designation/title (e.g., "Senior Receptionist", "Front Desk Manager")

    // ========== DATA INTEGRITY & AUDIT FIELDS ==========
    // These fields manage record lifecycle and audit trail
    
    @CreatedDate
    private LocalDateTime createdAt;        // When this receptionist record was created
    @LastModifiedDate
    private LocalDateTime updatedAt;        // Last modification timestamp (auto-updated by Spring Data)
}