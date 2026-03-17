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
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.Period;
import java.util.Collection;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "patients")
public class Patient implements UserDetails {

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
    // Email must be verified before patient can fully use the platform
    
    @Builder.Default
    private boolean emailVerified = false;  // Whether patient has verified their email
    
    @JsonIgnore
    private String emailVerificationToken;  // Token sent to email for verification link

    // ========== PATIENT-EDITABLE FIELDS (Personal & Demographics) ==========
    // Can be edited by patient themselves via /api/patient/profile/update
    
    private String firstName;      // First name (given name)
    private String lastName;       // Last name (surname/family name)
    private String contactNumber;  // Primary phone/mobile number
    private String gender;         // Gender identity (MALE, FEMALE, OTHER)
    private LocalDate dateOfBirth; // Date of birth (YYYY-MM-DD format) - preferred over age
    private int age;               // Age (LEGACY - use dateOfBirth instead for accuracy)

    // ========== MEDICAL PROFILE (Patient Health Information) ==========
    // Medical history and health-related information
    
    private String bloodGroup;             // Blood group (e.g., "A+", "O-", "B+", "AB-")
    private String allergies;              // Known allergies (comma-separated: "Penicillin,Dust")
    private String preExistingConditions;  // Pre-existing medical conditions (comma-separated: "Diabetes,Hypertension")
    private String emergencyContactName;   // Name of person to contact in emergency
    private String emergencyContactNumber; // Phone of emergency contact (with country code)

    // ========== LOCATION FIELDS (Patient Address & Geo-Coordinates) ==========
    // Location information for appointment scheduling and distance-based search
    
    private String address;  // Full residential address
    @Indexed
    private String city;     // City of residence (indexed for location-based search)
    private Double latitude;   // Latitude coordinate of residence
    private Double longitude;  // Longitude coordinate of residence

    // ========== PROFILE PICTURE (Trust & Identity) ==========
    // Patient profile photo for trust building and identification
    
    private String profilePictureUrl;  // URL/path to patient's profile picture
    
    /**
     * Returns computed age from DOB if available, otherwise falls back to stored age.
     */
    public int getComputedAge() {
        if (dateOfBirth != null) {
            return Period.between(dateOfBirth, LocalDate.now()).getYears();
        }
        return age;
    }

    // ========== DATA INTEGRITY & AUDIT FIELDS ==========
    // These fields manage record lifecycle and audit trail
    
    @Builder.Default
    private boolean deleted = false;        // Soft delete flag (don't hard-delete from DB)

    @CreatedDate
    private LocalDateTime createdAt;        // When this patient record was created
    @LastModifiedDate
    private LocalDateTime updatedAt;        // Last modification timestamp (auto-updated by Spring Data)

    // --- UserDetails Implementation ---

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return List.of(new SimpleGrantedAuthority("ROLE_PATIENT")); 
    }

    @Override
    public String getUsername() {
        return this.email;
    }

    @Override
    public boolean isAccountNonExpired() {
        return true; 
    }

    @Override
    public boolean isAccountNonLocked() {
        return !deleted; 
    }

    @Override
    public boolean isCredentialsNonExpired() {
        return true; 
    }

    @Override
    public boolean isEnabled() {
        return !deleted; 
    }
}