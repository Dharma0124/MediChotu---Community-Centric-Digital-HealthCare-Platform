package com.myapps.healthcare.controller;

import com.myapps.healthcare.model.Doctor;
import com.myapps.healthcare.model.Patient;
import com.myapps.healthcare.repository.DoctorRepository;
import com.myapps.healthcare.repository.PatientRepository;
import com.myapps.healthcare.service.ProfilePictureService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.File;
import java.io.IOException;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

/**
 * Profile Management Controller
 * Handles profile picture uploads and updates for Doctor & Patient
 */
@RestController
@RequestMapping("/api/profile")
@RequiredArgsConstructor
@Slf4j
public class ProfileController {

    private final DoctorRepository doctorRepository;
    private final PatientRepository patientRepository;
    private final ProfilePictureService profilePictureService;

    /**
     * Doctor: Upload profile picture
     * Path: POST /api/profile/doctor/picture
     */
    @PostMapping("/doctor/picture")
    public ResponseEntity<?> uploadDoctorProfilePicture(@RequestParam("file") MultipartFile file) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || auth.getPrincipal() == null) {
            return ResponseEntity.status(401).body("Authentication required.");
        }

        String email = ((UserDetails) auth.getPrincipal()).getUsername();
        Optional<Doctor> doctorOpt = doctorRepository.findByEmail(email);

        if (doctorOpt.isEmpty()) {
            return ResponseEntity.status(404).body("Doctor not found.");
        }

        Doctor doctor = doctorOpt.get();

        try {
            // Delete old picture if exists
            if (doctor.getProfilePictureUrl() != null && !doctor.getProfilePictureUrl().isEmpty()) {
                profilePictureService.deleteProfilePicture(doctor.getProfilePictureUrl());
            }

            // Upload new picture
            String pictureUrl = profilePictureService.uploadProfilePicture(file, doctor.getId());
            doctor.setProfilePictureUrl(pictureUrl);
            doctorRepository.save(doctor);

            return ResponseEntity.ok(Map.of(
                "message", "Profile picture uploaded successfully.",
                "pictureUrl", pictureUrl
            ));
        } catch (IOException e) {
            log.error("Failed to upload doctor profile picture: {}", e.getMessage());
            return ResponseEntity.badRequest().body(Map.of(
                "error", "Failed to upload file",
                "message", e.getMessage()
            ));
        } catch (IllegalArgumentException e) {
            log.warn("Invalid file for doctor profile picture: {}", e.getMessage());
            return ResponseEntity.badRequest().body(Map.of(
                "error", "Invalid file",
                "message", e.getMessage()
            ));
        }
    }

    /**
     * Doctor: Delete profile picture
     * Path: DELETE /api/profile/doctor/picture
     */
    @DeleteMapping("/doctor/picture")
    public ResponseEntity<?> deleteDoctorProfilePicture() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || auth.getPrincipal() == null) {
            return ResponseEntity.status(401).body("Authentication required.");
        }

        String email = ((UserDetails) auth.getPrincipal()).getUsername();
        Optional<Doctor> doctorOpt = doctorRepository.findByEmail(email);

        if (doctorOpt.isEmpty()) {
            return ResponseEntity.status(404).body("Doctor not found.");
        }

        Doctor doctor = doctorOpt.get();
        if (doctor.getProfilePictureUrl() != null && !doctor.getProfilePictureUrl().isEmpty()) {
            profilePictureService.deleteProfilePicture(doctor.getProfilePictureUrl());
            doctor.setProfilePictureUrl(null);
            doctorRepository.save(doctor);
        }

        return ResponseEntity.ok("Profile picture deleted successfully.");
    }

    /**
     * Patient: Upload profile picture
     * Path: POST /api/profile/patient/picture
     */
    @PostMapping("/patient/picture")
    public ResponseEntity<?> uploadPatientProfilePicture(@RequestParam("file") MultipartFile file) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || auth.getPrincipal() == null) {
            return ResponseEntity.status(401).body("Authentication required.");
        }

        String email = ((UserDetails) auth.getPrincipal()).getUsername();
        Optional<Patient> patientOpt = patientRepository.findByEmail(email);

        if (patientOpt.isEmpty()) {
            return ResponseEntity.status(404).body("Patient not found.");
        }

        Patient patient = patientOpt.get();

        try {
            // Delete old picture if exists
            if (patient.getProfilePictureUrl() != null && !patient.getProfilePictureUrl().isEmpty()) {
                profilePictureService.deleteProfilePicture(patient.getProfilePictureUrl());
            }

            // Upload new picture
            String pictureUrl = profilePictureService.uploadProfilePicture(file, patient.getId());
            patient.setProfilePictureUrl(pictureUrl);
            patientRepository.save(patient);

            return ResponseEntity.ok(Map.of(
                "message", "Profile picture uploaded successfully.",
                "pictureUrl", pictureUrl
            ));
        } catch (IOException e) {
            log.error("Failed to upload patient profile picture: {}", e.getMessage());
            return ResponseEntity.badRequest().body(Map.of(
                "error", "Failed to upload file",
                "message", e.getMessage()
            ));
        } catch (IllegalArgumentException e) {
            log.warn("Invalid file for patient profile picture: {}", e.getMessage());
            return ResponseEntity.badRequest().body(Map.of(
                "error", "Invalid file",
                "message", e.getMessage()
            ));
        }
    }

    /**
     * Patient: Delete profile picture
     * Path: DELETE /api/profile/patient/picture
     */
    @DeleteMapping("/patient/picture")
    public ResponseEntity<?> deletePatientProfilePicture() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || auth.getPrincipal() == null) {
            return ResponseEntity.status(401).body("Authentication required.");
        }

        String email = ((UserDetails) auth.getPrincipal()).getUsername();
        Optional<Patient> patientOpt = patientRepository.findByEmail(email);

        if (patientOpt.isEmpty()) {
            return ResponseEntity.status(404).body("Patient not found.");
        }

        Patient patient = patientOpt.get();
        if (patient.getProfilePictureUrl() != null && !patient.getProfilePictureUrl().isEmpty()) {
            profilePictureService.deleteProfilePicture(patient.getProfilePictureUrl());
            patient.setProfilePictureUrl(null);
            patientRepository.save(patient);
        }

        return ResponseEntity.ok("Profile picture deleted successfully.");
    }

    /**
     * Public: Get profile picture by filename
     * Path: GET /api/uploads/profile-pictures/{filename}
     * No authentication required (public view)
     */
    @GetMapping("/uploads/profile-pictures/{filename}")
    public ResponseEntity<?> getProfilePicture(@PathVariable String filename) {
        try {
            File file = profilePictureService.getProfilePictureFile(filename);
            if (file == null || !file.exists()) {
                return ResponseEntity.notFound().build();
            }

            Resource resource = new FileSystemResource(file);
            String contentType = "image/jpeg";  // Default content type
            if (filename.toLowerCase().endsWith(".png")) {
                contentType = "image/png";
            } else if (filename.toLowerCase().endsWith(".gif")) {
                contentType = "image/gif";
            }

            return ResponseEntity.ok()
                    .contentType(MediaType.parseMediaType(contentType))
                    .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + filename + "\"")
                    .body(resource);
        } catch (Exception e) {
            log.error("Failed to retrieve profile picture {}: {}", filename, e.getMessage());
            return ResponseEntity.internalServerError().body("Failed to retrieve picture.");
        }
    }
}
