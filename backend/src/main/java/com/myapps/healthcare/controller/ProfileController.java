package com.myapps.healthcare.controller;

import com.myapps.healthcare.model.Doctor;
import com.myapps.healthcare.model.Patient;
import com.myapps.healthcare.repository.DoctorRepository;
import com.myapps.healthcare.repository.PatientRepository;
import com.myapps.healthcare.service.GridFSProfilePictureService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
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
    private final GridFSProfilePictureService gridFsProfilePictureService;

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
                gridFsProfilePictureService.deleteProfilePicture(doctor.getProfilePictureUrl());
            }

            // Upload new picture to GridFS
            String pictureId = gridFsProfilePictureService.uploadProfilePicture(file, doctor.getId());
            doctor.setProfilePictureUrl(pictureId);
            doctorRepository.save(doctor);

            return ResponseEntity.ok(Map.of(
                "message", "Profile picture uploaded successfully.",
                "profilePictureUrl", pictureId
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
            gridFsProfilePictureService.deleteProfilePicture(doctor.getProfilePictureUrl());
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
                gridFsProfilePictureService.deleteProfilePicture(patient.getProfilePictureUrl());
            }

            // Upload new picture to GridFS
            String pictureId = gridFsProfilePictureService.uploadProfilePicture(file, patient.getId());
            patient.setProfilePictureUrl(pictureId);
            patientRepository.save(patient);

            return ResponseEntity.ok(Map.of(
                "message", "Profile picture uploaded successfully.",
                "profilePictureUrl", pictureId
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
            gridFsProfilePictureService.deleteProfilePicture(patient.getProfilePictureUrl());
            patient.setProfilePictureUrl(null);
            patientRepository.save(patient);
        }

        return ResponseEntity.ok("Profile picture deleted successfully.");
    }

    /**
     * DEBUG ENDPOINT: List all GridFS files (for testing only)
     * Path: GET /api/profile/debug/gridfs-files
     */
    @GetMapping("/debug/gridfs-files")
    public ResponseEntity<?> debugListGridFSFiles() {
        try {
            log.info("🔍 DEBUG: Listing all GridFS files...");
            
            return ResponseEntity.ok(Map.of(
                "message", "To debug GridFS files, check MongoDB directly: db.fs.files.find()",
                "hint", "Use MongoDB Atlas UI or mongosh to query fs.files collection",
                "sample_query", "db.fs.files.find({}, { _id: 1, filename: 1, length: 1, uploadDate: 1, metadata: 1 })"
            ));
        } catch (Exception e) {
            log.error("❌ Debug error: {}", e.getMessage());
            return ResponseEntity.internalServerError().body(Map.of("error", e.getMessage()));
        }
    }

    /**
     * TEST ENDPOINT: Verify a specific file can be retrieved
     * Path: GET /api/profile/debug/test-retrieve/{fileId}
     */
    @GetMapping("/debug/test-retrieve/{fileId}")
    public ResponseEntity<?> debugTestRetribute(@PathVariable String fileId) {
        try {
            log.info("🧪 TEST: Attempting to retrieve file: {}", fileId);
            
            InputStream stream = gridFsProfilePictureService.getProfilePictureInputStream(fileId);
            if (stream == null) {
                return ResponseEntity.ok(Map.of(
                    "status", "NOT_FOUND",
                    "fileId", fileId,
                    "message", "File not found in GridFS"
                ));
            }

            var metadata = gridFsProfilePictureService.getProfilePictureMetadata(fileId);
            if (metadata == null) {
                return ResponseEntity.ok(Map.of(
                    "status", "FOUND_BUT_NO_METADATA",
                    "fileId", fileId
                ));
            }

            return ResponseEntity.ok(Map.of(
                "status", "SUCCESS",
                "fileId", fileId,
                "filename", metadata.getFilename(),
                "size_bytes", metadata.getLength(),
                "upload_date", metadata.getUploadDate().toString()
            ));
        } catch (Exception e) {
            log.error("❌ Test error: {}", e.getMessage(), e);
            return ResponseEntity.ok(Map.of(
                "status", "ERROR",
                "fileId", fileId,
                "error", e.getMessage()
            ));
        }
    }

    /**
     * DEBUG ENDPOINT: Check current doctor's stored profilePictureUrl in database
     * Path: GET /api/profile/debug/doctor-profile-url
     * Requires authentication - checks logged-in doctor
     */
    @GetMapping("/debug/doctor-profile-url")
    public ResponseEntity<?> debugDoctorProfileUrl() {
        try {
            Authentication auth = SecurityContextHolder.getContext().getAuthentication();
            if (auth == null || auth.getPrincipal() == null) {
                return ResponseEntity.status(401).body(Map.of("error", "Authentication required"));
            }

            String email = ((UserDetails) auth.getPrincipal()).getUsername();
            log.info("🔍 DEBUG: Fetching doctor profile URL for email: {}", email);
            
            Optional<Doctor> doctorOpt = doctorRepository.findByEmail(email);
            if (doctorOpt.isEmpty()) {
                return ResponseEntity.ok(Map.of(
                    "status", "DOCTOR_NOT_FOUND",
                    "email", email
                ));
            }

            Doctor doctor = doctorOpt.get();
            String profilePictureUrl = doctor.getProfilePictureUrl();
            
            log.info("✅ Doctor found: {} (ID: {})", doctor.getFirstName() + " " + doctor.getLastName(), doctor.getId());
            log.info("   - Profile Picture URL in DB: {}", profilePictureUrl != null ? profilePictureUrl : "(null/empty)");
            
            Map<String, Object> response = new HashMap<>();
            response.put("status", "SUCCESS");
            response.put("email", email);
            response.put("doctor_id", doctor.getId());
            response.put("name", doctor.getFirstName() + " " + doctor.getLastName());
            response.put("profile_picture_url", profilePictureUrl);
            response.put("has_picture", profilePictureUrl != null && !profilePictureUrl.isEmpty());
            
            // If has picture, try to verify it exists in GridFS
            if (profilePictureUrl != null && !profilePictureUrl.isEmpty()) {
                var metadata = gridFsProfilePictureService.getProfilePictureMetadata(profilePictureUrl);
                if (metadata != null) {
                    response.put("gridfs_status", "FOUND");
                    response.put("gridfs_filename", metadata.getFilename());
                    response.put("gridfs_size_bytes", metadata.getLength());
                    response.put("gridfs_upload_date", metadata.getUploadDate().toString());
                    log.info("✅ Picture found in GridFS - Filename: {}, Size: {}", metadata.getFilename(), metadata.getLength());
                } else {
                    response.put("gridfs_status", "NOT_FOUND");
                    log.warn("❌ Picture URL in database but NOT found in GridFS!");
                }
            }
            
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            log.error("❌ Debug error: {}", e.getMessage(), e);
            return ResponseEntity.ok(Map.of(
                "status", "ERROR",
                "error", e.getMessage(),
                "error_type", e.getClass().getSimpleName()
            ));
        }
    }
}
