package com.myapps.healthcare.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonProperty;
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
@Document(collection = "doctors")
public class Doctor {
    @Id
    private String id;
    
    private String firstName;
    private String lastName;

    @Indexed(unique = true)
    private String email;
    
    @JsonIgnore
    private String password;
    
    @Indexed
    private String specialty;
    private String contact;
    private String location;

    // ========== EMAIL VERIFICATION (Security Feature) ==========
    // Email must be verified before doctor can provide services
    
    @Builder.Default
    private boolean emailVerified = false;  // Whether doctor has verified their email
    
    @JsonIgnore
    private String emailVerificationToken;  // Token sent to email for verification link

    // ========== PROFILE PICTURE (Trust & Branding) ==========
    // Doctor's profile photo for patient trust and professional branding
    
    private String profilePictureUrl;  // URL/path to doctor's profile picture
    
    // Doctor Type: INDIVIDUAL or HOSPITAL
    @Indexed
    @Builder.Default
    private DoctorType doctorType = DoctorType.INDIVIDUAL;
    
    // ========== ADMIN-ONLY FIELDS (Cannot be edited by doctors) ==========
    // These fields can only be modified by receptionists/admins via /api/hospital/doctors/{id}/update
    // They are NEVER editable via doctor self-service endpoint /api/doctor/profile/update
    
    /** 
     * ADMIN-ONLY: Hospital assignment - which hospital this doctor belongs to
     * Only receptionist admins can set/change this field
     * Indexed for efficient hospital-doctor lookups
     */
    @Indexed
    private String hospitalId;
    
    /** 
     * ADMIN-ONLY: Managing receptionist's email - which receptionist manages this hospital doctor
     * Used for authorization checks: only this receptionist can update doctor profile
     * Indexed for efficient receptionist-doctor lookups via query: findByHospitalIdAndManagedBy
     */
    @Indexed
    private String managedBy; 
    
    // --- For INDIVIDUAL Doctors (Clinic Info) ---
    private String clinicName;
    private String clinicAddress;
    private String clinicContact;
    @Indexed
    private String clinicCity;

    // Geo-coordinates for distance-based search
    private Double latitude;
    private Double longitude;
    
    private boolean available;  // General availability flag (for booking system)
    
    // Live Check-in Status (updated during daily operations)
    @Indexed
    @Builder.Default
    private boolean checkedIn = false;                      // Is doctor currently checked-in at clinic?
    private LocalDateTime checkedInAt;                      // Timestamp when doctor checked in
    private String autoOfflineTime;                         // Auto-offline time (HH:mm format) from schedule
    
    // System flags (not exposed to doctor or receptionist directly)
    @JsonProperty("isPasswordChangeRequired")
    @Builder.Default
    private boolean isPasswordChangeRequired = true;        // Force password change on first login 

    // ========== EXTENDED PROFILE FIELDS (Doctor-Editable Professional Details) ==========
    // These fields can be edited by:
    //   1. Doctor via /api/doctor/profile/update (self-service)
    //   2. Receptionist via /api/hospital/doctors/{id}/update (admin override)
    // These represent comprehensive professional and personal information.
    
    private String gender;                  // Gender identity: MALE, FEMALE, OTHER
    private String dateOfBirth;             // Date of birth (YYYY-MM-DD format)
    private String qualifications;          // Medical qualifications (comma-separated: MBBS,MD,DM)
    private String licenseNumber;           // Medical license/registration number from regulatory body
    private Integer yearsOfExperience;      // Total years of medical practice
    private String bio;                     // Professional biography/description (max 1000 chars)
    private String languagesSpoken;         // Languages spoken by doctor (comma-separated)
    private String specializations;         // Sub-specialties and expertise areas (comma-separated)
    
    // ========== CONSULTATION FEES (INDIVIDUAL Doctors Only) ==========
    // Only applicable when doctorType == INDIVIDUAL
    
    private Double consultationFee;         // Consultation fee in rupees (INDIVIDUAL doctors only)
    
    // ========== EMERGENCY CONTACT INFORMATION ==========
    // For emergency situations - who to contact if doctor becomes unwell
    
    private String emergencyContactName;    // Name of emergency contact person
    private String emergencyContactPhone;   // Phone number of emergency contact (with country code)

    // ========== DATA INTEGRITY & AUDIT FIELDS ==========
    // These fields manage record lifecycle and audit trail
    
    @Builder.Default
    private boolean deleted = false;        // Soft delete flag (don't hard-delete from DB)

    @CreatedDate
    private LocalDateTime createdAt;        // When this doctor record was created
    @LastModifiedDate
    private LocalDateTime updatedAt;        // Last modification timestamp (auto-updated by Spring Data)
}