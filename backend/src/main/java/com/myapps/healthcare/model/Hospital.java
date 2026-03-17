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
    private String id;  // Unique MongoDB ObjectId - used for all queries and storage

    // ========== HOSPITAL IDENTIFICATION ==========
    // Core hospital identification fields
    
    @Indexed(unique = true)
    private String name;      // Hospital name (unique across system)
    
    private String address;   // Full address of hospital
    
    @Indexed
    private String city;      // City where hospital is located (indexed for search)
    
    private String contactNumber;  // Hospital contact phone number
    @Indexed
    private String state;          // State/Province
    private String hospitalType;   // Hospital type: Government, Private, Trust, Clinic
    private Integer totalBeds;     // Number of beds in hospital
    private boolean emergencyServices;  // Whether 24/7 emergency services available
    
    // ========== REGISTRATION & ADMIN INFORMATION ==========
    // Who registered the hospital and admin access controls
    
    private String ownerEmail;     // Email of person who registered hospital
    private String registrationDocument;  // URL/path to license/certificate
    private Boolean documentVerified;     // Whether registration document was verified by admin
    
    // ========== LOCATION & SEARCH ==========
    // Geo-coordinates for distance-based search
    
    private Double latitude;   // Latitude coordinate of hospital
    private Double longitude;  // Longitude coordinate of hospital
    
    @Builder.Default
    private List<String> adminEmails = new ArrayList<>();  // List of admin/receptionist emails managing this hospital

    // ========== VERIFICATION & APPROVAL WORKFLOW ==========
    // Hospital verification flow: PENDING → APPROVED/REJECTED → VERIFIED
    
    @Indexed
    @Builder.Default
    private VerificationStatus verificationStatus = VerificationStatus.PENDING;  // Current verification status
    
    private String verificationNote;   // Admin's note (e.g., reason for rejection or approval)
    private LocalDateTime verifiedAt;  // Timestamp when approved/rejected
    private String verifiedBy;         // Admin email who approved/rejected
    
    // Legacy field for backward compatibility (derived from verificationStatus)
    @Deprecated
    private boolean verified;
    
    /**
     * Convenience check: true only when verificationStatus == VERIFIED.
     */
    public boolean isVerified() {
        return verificationStatus == VerificationStatus.VERIFIED;
    }

    // ========== DATA INTEGRITY & AUDIT FIELDS ==========
    // Audit trail and record lifecycle management
    
    @CreatedDate
    private LocalDateTime createdAt;        // When hospital record was created
    @LastModifiedDate
    private LocalDateTime updatedAt;        // Last modification timestamp (auto-updated)
}