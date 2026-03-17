package com.myapps.healthcare.controller;

import com.myapps.healthcare.common.ResourceNotFoundException;
import com.myapps.healthcare.model.Appointment;
import com.myapps.healthcare.model.Patient;
import com.myapps.healthcare.repository.AppointmentRepository;
import com.myapps.healthcare.repository.PatientRepository;
import com.myapps.healthcare.service.GeocodingService;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/patient")
@RequiredArgsConstructor
@Slf4j
public class PatientController {

    private final PatientRepository patientRepository;
    private final AppointmentRepository appointmentRepository;
    private final GeocodingService geocodingService;

    // Helper: Get Logged-in Patient
    private Patient getLoggedInPatient() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String email = ((UserDetails) auth.getPrincipal()).getUsername();
        return patientRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("Patient profile not found"));
    }

    // --- 1. Get My Profile ---
    @GetMapping("/profile")
    public ResponseEntity<Patient> getProfile() {
        return ResponseEntity.ok(getLoggedInPatient());
    }

    // --- 2. Get My Appointments ---
    @GetMapping("/appointments")
    public ResponseEntity<List<Appointment>> getMyAppointments() {
        Patient me = getLoggedInPatient();
        return ResponseEntity.ok(appointmentRepository.findByPatientId(me.getId()));
    }

    // --- 3. Update Profile ---
    @PutMapping("/profile/update")
    public ResponseEntity<?> updateProfile(@Valid @RequestBody PatientUpdateRequest request) {
        Patient patient = getLoggedInPatient();
        if (request.getFirstName() != null) patient.setFirstName(request.getFirstName());
        if (request.getLastName() != null) patient.setLastName(request.getLastName());
        if (request.getContactNumber() != null) patient.setContactNumber(request.getContactNumber());
        if (request.getAge() > 0) patient.setAge(request.getAge());
        if (request.getDateOfBirth() != null) patient.setDateOfBirth(request.getDateOfBirth());  // NEW: Support dateOfBirth
        if (request.getGender() != null) patient.setGender(request.getGender());

        // Medical profile fields
        if (request.getBloodGroup() != null) patient.setBloodGroup(request.getBloodGroup());
        if (request.getAllergies() != null) patient.setAllergies(request.getAllergies());
        if (request.getPreExistingConditions() != null) patient.setPreExistingConditions(request.getPreExistingConditions());
        if (request.getEmergencyContactName() != null) patient.setEmergencyContactName(request.getEmergencyContactName());
        if (request.getEmergencyContactNumber() != null) patient.setEmergencyContactNumber(request.getEmergencyContactNumber());

        // Location fields
        if (request.getAddress() != null) patient.setAddress(request.getAddress());
        if (request.getCity() != null) patient.setCity(request.getCity());
        if (request.getLatitude() != null) patient.setLatitude(request.getLatitude());
        if (request.getLongitude() != null) patient.setLongitude(request.getLongitude());
        // Geocode fallback
        if ((patient.getLatitude() == null || patient.getLongitude() == null)
                && patient.getAddress() != null && patient.getCity() != null) {
            try {
                double[] coords = geocodingService.forwardGeocode(patient.getAddress() + ", " + patient.getCity() + ", India");
                if (coords != null) { patient.setLatitude(coords[0]); patient.setLongitude(coords[1]); }
            } catch (Exception e) { log.debug("Geocoding failed for patient profile update: {}", e.getMessage()); }
        }

        patientRepository.save(patient);
        return ResponseEntity.ok("Profile updated successfully.");
    }

    @Data static class PatientUpdateRequest {
        @Size(max = 100) private String firstName;
        @Size(max = 100) private String lastName;
        @Size(max = 15) private String contactNumber;
        private int age;
        @Size(max = 10) private LocalDate dateOfBirth;  // NEW: Support dateOfBirth updates
        @Size(max = 20) private String gender;
        // Medical profile
        @Size(max = 10) private String bloodGroup;
        @Size(max = 500) private String allergies;
        @Size(max = 500) private String preExistingConditions;
        @Size(max = 100) private String emergencyContactName;
        @Size(max = 15) private String emergencyContactNumber;
        // Location
        @Size(max = 500) private String address;
        @Size(max = 100) private String city;
        private Double latitude; 
        private Double longitude;
    }
}