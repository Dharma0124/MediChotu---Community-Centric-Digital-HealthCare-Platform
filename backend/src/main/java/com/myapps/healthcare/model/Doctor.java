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
    
    // Doctor Type: INDIVIDUAL or HOSPITAL
    @Indexed
    @Builder.Default
    private DoctorType doctorType = DoctorType.INDIVIDUAL;
    
    // --- For HOSPITAL Doctors ---
    @Indexed
    private String hospitalId; 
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
    
    private boolean available; 
    
    // --- Live Check-in Status ---
    @Indexed
    @Builder.Default
    private boolean checkedIn = false;
    private LocalDateTime checkedInAt; // when doctor checked in
    private String autoOfflineTime;    // HH:mm — auto-offline from schedule end time
    
    @JsonProperty("isPasswordChangeRequired")
    @Builder.Default
    private boolean isPasswordChangeRequired = true; 

    // Soft delete
    @Builder.Default
    private boolean deleted = false;

    // Audit fields
    @CreatedDate
    private LocalDateTime createdAt;
    @LastModifiedDate
    private LocalDateTime updatedAt;
}