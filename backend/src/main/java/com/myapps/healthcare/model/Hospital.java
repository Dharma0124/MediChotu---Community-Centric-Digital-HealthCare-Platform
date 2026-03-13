package com.myapps.healthcare.model;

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
import java.util.ArrayList;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "hospitals")
public class Hospital {
    @Id
    private String id;

    @Indexed(unique = true)
    private String name;

    private String address;

    @Indexed
    private String city;
    
    private String contactNumber;

    @Indexed
    private String state;
    private String hospitalType;      // Government, Private, Trust, Clinic
    private Integer totalBeds;
    private boolean emergencyServices;
    private String ownerEmail;         // Registering admin's email
    private String registrationDocument; // URL/path to uploaded license/certificate
    private Boolean documentVerified;    // Admin verification flag

    // Geo-coordinates for distance-based search
    private Double latitude;
    private Double longitude;
    
    @Builder.Default
    private List<String> adminEmails = new ArrayList<>(); 

    // --- Verification Workflow ---
    @Indexed
    @Builder.Default
    private VerificationStatus verificationStatus = VerificationStatus.PENDING;
    
    private String verificationNote;   // Admin's note (e.g., reason for rejection)
    private LocalDateTime verifiedAt;  // When admin verified/rejected
    private String verifiedBy;         // Admin email who verified

    // Legacy field — kept for backward compat, derived from verificationStatus
    @Deprecated
    private boolean verified;
    
    /**
     * Convenience check: true only when verificationStatus == VERIFIED.
     */
    public boolean isVerified() {
        return verificationStatus == VerificationStatus.VERIFIED;
    }

    // Audit fields
    @CreatedDate
    private LocalDateTime createdAt;
    @LastModifiedDate
    private LocalDateTime updatedAt;
}