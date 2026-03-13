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
    private String id;

    private String firstName;
    private String lastName;

    @Indexed(unique = true)
    private String email;

    @JsonIgnore
    private String password;

    private String contactNumber;
    private String gender;
    private int age; // Legacy field, prefer dateOfBirth
    private LocalDate dateOfBirth;

    // --- Medical Profile ---
    private String bloodGroup;             // e.g., "A+", "O-", "B+"
    private String allergies;              // comma-separated: "Penicillin,Dust"
    private String preExistingConditions;  // comma-separated: "Diabetes,Hypertension"
    private String emergencyContactName;
    private String emergencyContactNumber;

    // --- Location ---
    private String address;
    @Indexed
    private String city;
    private Double latitude;
    private Double longitude;

    /**
     * Returns computed age from DOB if available, otherwise falls back to stored age.
     */
    public int getComputedAge() {
        if (dateOfBirth != null) {
            return Period.between(dateOfBirth, LocalDate.now()).getYears();
        }
        return age;
    }

    // Soft delete
    @Builder.Default
    private boolean deleted = false;

    // Audit fields
    @CreatedDate
    private LocalDateTime createdAt;
    @LastModifiedDate
    private LocalDateTime updatedAt;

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