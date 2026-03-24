package com.myapps.healthcare.controller;

import com.myapps.healthcare.common.InvalidOperationException;
import com.myapps.healthcare.model.Doctor;
import com.myapps.healthcare.model.DoctorType;
import com.myapps.healthcare.model.Hospital;
import com.myapps.healthcare.model.Patient;
import com.myapps.healthcare.model.Receptionist;
import com.myapps.healthcare.model.RefreshToken;
import com.myapps.healthcare.model.TokenBlacklist;
import com.myapps.healthcare.repository.DoctorRepository;
import com.myapps.healthcare.repository.HospitalRepository;
import com.myapps.healthcare.repository.PatientRepository;
import com.myapps.healthcare.repository.ReceptionistRepository;
import com.myapps.healthcare.repository.RefreshTokenRepository;
import com.myapps.healthcare.repository.TokenBlacklistRepository;
import com.myapps.healthcare.security.JwtService;
import com.myapps.healthcare.service.OtpService;
import com.myapps.healthcare.service.GeocodingService;
import com.myapps.healthcare.service.EmailVerificationService;
import com.myapps.healthcare.service.EmailService;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
@Slf4j
public class AuthController {

    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;
    private final DoctorRepository doctorRepository;
    private final PatientRepository patientRepository;
    private final ReceptionistRepository receptionistRepository;
    private final HospitalRepository hospitalRepository;
    private final PasswordEncoder passwordEncoder;
    private final OtpService otpService;
    private final GeocodingService geocodingService;
    private final RefreshTokenRepository refreshTokenRepository;
    private final TokenBlacklistRepository tokenBlacklistRepository;
    private final EmailVerificationService emailVerificationService;
    private final EmailService emailService;

    @Value("${medichotu.frontend.url:http://localhost:5173}")
    private String frontendUrl;

    // --- 1. Login ---
    @PostMapping("/login")
    public ResponseEntity<?> login(@Valid @RequestBody LoginRequest request) {
        Authentication authentication = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(request.getEmail(), request.getPassword())
        );

        // Check email verification status
        String role = determineRole(request.getEmail());
        boolean emailVerified = false;

        if ("DOCTOR".equals(role)) {
            Optional<Doctor> doc = doctorRepository.findByEmail(request.getEmail());
            if (doc.isPresent() && !doc.get().isEmailVerified()) {
                return ResponseEntity.status(403).body(Map.of(
                    "error", "Email not verified",
                    "message", "Please verify your email address before logging in.",
                    "email", request.getEmail()
                ));
            }
            emailVerified = doc.map(Doctor::isEmailVerified).orElse(false);
        } else if ("PATIENT".equals(role)) {
            Optional<Patient> patient = patientRepository.findByEmail(request.getEmail());
            if (patient.isPresent() && !patient.get().isEmailVerified()) {
                return ResponseEntity.status(403).body(Map.of(
                    "error", "Email not verified",
                    "message", "Please verify your email address before logging in.",
                    "email", request.getEmail()
                ));
            }
            emailVerified = patient.map(Patient::isEmailVerified).orElse(false);
        } else if ("RECEPTIONIST".equals(role)) {
            Optional<Receptionist> receptionist = receptionistRepository.findByEmail(request.getEmail());
            if (receptionist.isPresent() && !receptionist.get().isEmailVerified()) {
                return ResponseEntity.status(403).body(Map.of(
                    "error", "Email not verified",
                    "message", "Please verify your email address before logging in.",
                    "email", request.getEmail()
                ));
            }
            emailVerified = receptionist.map(Receptionist::isEmailVerified).orElse(false);
        }

        UserDetails userDetails = (UserDetails) authentication.getPrincipal();
        String token = jwtService.generateToken(userDetails);

        // Generate refresh token
        String refreshTokenStr = UUID.randomUUID().toString();
        RefreshToken refreshToken = RefreshToken.builder()
                .token(refreshTokenStr)
                .email(request.getEmail())
                .role(role)
                .createdAt(LocalDateTime.now())
                .expiresAt(LocalDateTime.now().plusDays(7))
                .build();
        refreshTokenRepository.save(refreshToken);

        Map<String, Object> response = new HashMap<>();
        response.put("token", token);
        response.put("refreshToken", refreshTokenStr);
        response.put("role", role);
        response.put("email", request.getEmail());
        response.put("emailVerified", emailVerified);

        if ("DOCTOR".equals(role)) {
            Optional<Doctor> doc = doctorRepository.findByEmail(request.getEmail());
            if (doc.isPresent()) {
                response.put("requiresPasswordChange", doc.get().isPasswordChangeRequired());
                response.put("userId", doc.get().getId());
            }
        } else if ("PATIENT".equals(role)) {
            patientRepository.findByEmail(request.getEmail())
                .ifPresent(p -> response.put("userId", p.getId()));
        } else if ("RECEPTIONIST".equals(role)) {
            receptionistRepository.findByEmail(request.getEmail())
                .ifPresent(r -> response.put("userId", r.getId()));
        }

        return ResponseEntity.ok(response);
    }

    // --- 2. Change Password (all roles, requires current password verification) ---
    @PostMapping("/change-password")
    public ResponseEntity<?> changePassword(@Valid @RequestBody ChangePasswordRequest request) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || auth.getPrincipal() == null) {
            return ResponseEntity.status(401).body("Authentication required.");
        }
        String email = ((UserDetails) auth.getPrincipal()).getUsername();

        // Try doctor
        Optional<Doctor> doctorOpt = doctorRepository.findByEmail(email);
        if (doctorOpt.isPresent()) {
            Doctor doctor = doctorOpt.get();
            if (!passwordEncoder.matches(request.getCurrentPassword(), doctor.getPassword())) {
                return ResponseEntity.badRequest().body("Current password is incorrect.");
            }
            doctor.setPassword(passwordEncoder.encode(request.getNewPassword()));
            doctor.setPasswordChangeRequired(false);
            doctorRepository.save(doctor);
            return ResponseEntity.ok("Password changed successfully.");
        }

        // Try patient
        Optional<Patient> patientOpt = patientRepository.findByEmail(email);
        if (patientOpt.isPresent()) {
            Patient patient = patientOpt.get();
            if (!passwordEncoder.matches(request.getCurrentPassword(), patient.getPassword())) {
                return ResponseEntity.badRequest().body("Current password is incorrect.");
            }
            patient.setPassword(passwordEncoder.encode(request.getNewPassword()));
            patientRepository.save(patient);
            return ResponseEntity.ok("Password changed successfully.");
        }

        // Try receptionist
        Optional<Receptionist> receptionistOpt = receptionistRepository.findByEmail(email);
        if (receptionistOpt.isPresent()) {
            Receptionist receptionist = receptionistOpt.get();
            if (!passwordEncoder.matches(request.getCurrentPassword(), receptionist.getPassword())) {
                return ResponseEntity.badRequest().body("Current password is incorrect.");
            }
            receptionist.setPassword(passwordEncoder.encode(request.getNewPassword()));
            receptionistRepository.save(receptionist);
            return ResponseEntity.ok("Password changed successfully.");
        }

        return ResponseEntity.badRequest().body("User not found.");
    }

    // --- 3. Register Hospital ---
    @PostMapping("/register/hospital")
    public ResponseEntity<?> registerHospital(@Valid @RequestBody HospitalRegistrationRequest request) {
        if (receptionistRepository.findByEmail(request.getEmail()).isPresent() ||
                doctorRepository.findByEmail(request.getEmail()).isPresent() ||
                patientRepository.findByEmail(request.getEmail()).isPresent()) {
            return ResponseEntity.badRequest().body("Email already in use.");
        }

        Hospital hospital = new Hospital();
        hospital.setName(request.getHospitalName());
        hospital.setAddress(request.getAddress());
        hospital.setCity(request.getCity());
        hospital.setState(request.getState());
        hospital.setHospitalType(request.getHospitalType());
        if (request.getTotalBeds() != null) hospital.setTotalBeds(request.getTotalBeds());
        hospital.setEmergencyServices(request.isEmergencyServices());
        hospital.setOwnerEmail(request.getEmail());
        if (request.getContactNumber() != null) hospital.setContactNumber(request.getContactNumber());
        hospital.setRegistrationDocument(request.getRegistrationDocument());
        hospital.setLatitude(request.getLatitude());
        hospital.setLongitude(request.getLongitude());
        // Geocode fallback: derive lat/lng from address if not provided
        if ((hospital.getLatitude() == null || hospital.getLongitude() == null)
                && request.getAddress() != null && request.getCity() != null) {
            try {
                double[] coords = geocodingService.forwardGeocode(request.getAddress() + ", " + request.getCity()
                        + (request.getState() != null ? ", " + request.getState() : "") + ", India");
                if (coords != null) { hospital.setLatitude(coords[0]); hospital.setLongitude(coords[1]); }
            } catch (Exception e) { log.debug("Geocoding failed for hospital registration: {}", e.getMessage()); }
        }
        hospital.setVerificationStatus(com.myapps.healthcare.model.VerificationStatus.PENDING);
        hospital = hospitalRepository.save(hospital);

        Receptionist admin = new Receptionist();
        admin.setFirstName(request.getAdminFirstName());
        admin.setLastName(request.getAdminLastName());
        admin.setEmail(request.getEmail());
        admin.setPassword(passwordEncoder.encode(request.getPassword()));
        admin.setHospitalId(hospital.getId());

        // ========== EMAIL VERIFICATION ==========
        admin.setEmailVerified(false);
        String verificationToken = emailVerificationService.generateVerificationToken();
        admin.setEmailVerificationToken(verificationToken);

        admin = receptionistRepository.save(admin);

        // Send verification email asynchronously
        try {
            emailService.sendEmailVerificationEmail(
                request.getEmail(),
                request.getAdminFirstName() + " " + request.getAdminLastName(),
                verificationToken,
                request.getFrontendUrl() != null ? request.getFrontendUrl() : frontendUrl
            );
            log.info("✅ Verification email sent to: {}", request.getEmail());
        } catch (Exception e) {
            log.error("⚠️ Failed to send verification email to {}: {}", request.getEmail(), e.getMessage());
        }

        return ResponseEntity.ok(Map.of(
            "message", "Hospital & Admin registered successfully. Please check your email to verify your account.",
            "email", request.getEmail(),
            "hospitalId", hospital.getId(),
            "requiresVerification", true
        ));
    }

    // --- 4. Register Doctor (Self-Service - INDIVIDUAL) ---
    @PostMapping("/register/doctor")
    public ResponseEntity<?> registerDoctor(@Valid @RequestBody DoctorRegistrationRequest request) {
        if (doctorRepository.findByEmail(request.getEmail()).isPresent() ||
                patientRepository.findByEmail(request.getEmail()).isPresent() ||
                receptionistRepository.findByEmail(request.getEmail()).isPresent()) {
            return ResponseEntity.badRequest().body("Email already in use.");
        }
        Doctor doctor = Doctor.builder()
                .firstName(request.getFirstName())
                .lastName(request.getLastName())
                .email(request.getEmail())
                .password(passwordEncoder.encode(request.getPassword()))
                .specialty(request.getSpecialty())
                .contact(request.getContact())
                .available(true)
                .isPasswordChangeRequired(false)
                .doctorType(DoctorType.INDIVIDUAL)
                .clinicName(request.getClinicName())
                .clinicAddress(request.getClinicAddress())
                .clinicContact(request.getClinicContact())
                .clinicCity(request.getClinicCity())
                .latitude(request.getLatitude())
                .longitude(request.getLongitude())
                .build();
        // Geocode fallback: derive lat/lng from clinic address if not provided
        if ((doctor.getLatitude() == null || doctor.getLongitude() == null)
                && request.getClinicAddress() != null && request.getClinicCity() != null) {
            try {
                double[] coords = geocodingService.forwardGeocode(request.getClinicAddress() + ", " + request.getClinicCity() + ", India");
                if (coords != null) { doctor.setLatitude(coords[0]); doctor.setLongitude(coords[1]); }
            } catch (Exception e) { log.debug("Geocoding failed for doctor registration: {}", e.getMessage()); }
        }

        // ========== EMAIL VERIFICATION ==========
        doctor.setEmailVerified(false);
        String verificationToken = emailVerificationService.generateVerificationToken();
        doctor.setEmailVerificationToken(verificationToken);

        doctor = doctorRepository.save(doctor);

        // Send verification email asynchronously
        try {
            emailService.sendEmailVerificationEmail(
                request.getEmail(),
                request.getFirstName() + " " + request.getLastName(),
                verificationToken,
                request.getFrontendUrl() != null ? request.getFrontendUrl() : frontendUrl
            );
            log.info("✅ Verification email sent to: {}", request.getEmail());
        } catch (Exception e) {
            log.error("⚠️ Failed to send verification email to {}: {}", request.getEmail(), e.getMessage());
        }

        return ResponseEntity.ok(Map.of(
            "message", "Doctor registered successfully. Please check your email to verify your account.",
            "email", request.getEmail(),
            "requiresVerification", true
        ));
    }

    // --- 5. Register Patient ---
    @PostMapping("/register/patient")
    public ResponseEntity<?> registerPatient(@Valid @RequestBody PatientRegistrationRequest request) {
        if (patientRepository.findByEmail(request.getEmail()).isPresent() ||
                doctorRepository.findByEmail(request.getEmail()).isPresent() ||
                receptionistRepository.findByEmail(request.getEmail()).isPresent()) {
            return ResponseEntity.badRequest().body("Email already in use.");
        }
        Patient patient = new Patient();
        patient.setFirstName(request.getFirstName());
        patient.setLastName(request.getLastName());
        patient.setEmail(request.getEmail());
        patient.setPassword(passwordEncoder.encode(request.getPassword()));
        patient.setContactNumber(request.getContactNumber());
        patient.setGender(request.getGender());
        patient.setAge(request.getAge());
        patient.setAddress(request.getAddress());
        patient.setCity(request.getCity());
        patient.setLatitude(request.getLatitude());
        patient.setLongitude(request.getLongitude());
        // Geocode fallback
        if ((patient.getLatitude() == null || patient.getLongitude() == null)
                && request.getAddress() != null && request.getCity() != null) {
            try {
                double[] coords = geocodingService.forwardGeocode(request.getAddress() + ", " + request.getCity() + ", India");
                if (coords != null) { patient.setLatitude(coords[0]); patient.setLongitude(coords[1]); }
            } catch (Exception e) { log.debug("Geocoding failed for patient registration: {}", e.getMessage()); }
        }

        // ========== EMAIL VERIFICATION ==========
        patient.setEmailVerified(false);
        String verificationToken = emailVerificationService.generateVerificationToken();
        patient.setEmailVerificationToken(verificationToken);

        patient = patientRepository.save(patient);

        // Send verification email asynchronously
        try {
            emailService.sendEmailVerificationEmail(
                request.getEmail(),
                request.getFirstName() + " " + request.getLastName(),
                verificationToken,
                request.getFrontendUrl() != null ? request.getFrontendUrl() : frontendUrl
            );
            log.info("✅ Verification email sent to: {}", request.getEmail());
        } catch (Exception e) {
            log.error("⚠️ Failed to send verification email to {}: {}", request.getEmail(), e.getMessage());
        }

        return ResponseEntity.ok(Map.of(
            "message", "Patient registered successfully. Please check your email to verify your account.",
            "email", request.getEmail(),
            "requiresVerification", true
        ));
    }

    // --- 6. Forgot Password — sends OTP to email ---
    @PostMapping("/forgot-password")
    public ResponseEntity<?> forgotPassword(@Valid @RequestBody ForgotPasswordRequest request) {
        String email = request.getEmail();
        // Verify that the email exists in at least one role
        boolean exists = doctorRepository.findByEmail(email).isPresent()
                || patientRepository.findByEmail(email).isPresent()
                || receptionistRepository.findByEmail(email).isPresent();
        if (!exists) {
            // Return generic message to avoid email enumeration
            return ResponseEntity.ok("If this email is registered, you will receive a verification code.");
        }
        otpService.generateAndSendOtp(email);
        return ResponseEntity.ok("If this email is registered, you will receive a verification code.");
    }

    // --- 7. Reset Password — validates OTP and sets new password ---
    @PostMapping("/reset-password")
    public ResponseEntity<?> resetPassword(@Valid @RequestBody ResetPasswordRequest request) {
        // Validate OTP (throws exception if invalid)
        otpService.validateOtp(request.getEmail(), request.getOtp());

        // Reset password across all roles
        boolean passwordReset = false;

        Optional<Doctor> doctorOpt = doctorRepository.findByEmail(request.getEmail());
        if (doctorOpt.isPresent()) {
            Doctor doctor = doctorOpt.get();
            doctor.setPassword(passwordEncoder.encode(request.getNewPassword()));
            doctor.setPasswordChangeRequired(false);
            doctorRepository.save(doctor);
            passwordReset = true;
        }

        Optional<Patient> patientOpt = patientRepository.findByEmail(request.getEmail());
        if (patientOpt.isPresent()) {
            Patient patient = patientOpt.get();
            patient.setPassword(passwordEncoder.encode(request.getNewPassword()));
            patientRepository.save(patient);
            passwordReset = true;
        }

        Optional<Receptionist> receptionistOpt = receptionistRepository.findByEmail(request.getEmail());
        if (receptionistOpt.isPresent()) {
            Receptionist receptionist = receptionistOpt.get();
            receptionist.setPassword(passwordEncoder.encode(request.getNewPassword()));
            receptionistRepository.save(receptionist);
            passwordReset = true;
        }

        if (!passwordReset) {
            return ResponseEntity.badRequest().body("User not found.");
        }
        return ResponseEntity.ok("Password reset successfully. You can now log in with your new password.");
    }

    // --- 8. Refresh Token — issue new access token using refresh token ---
    @PostMapping("/refresh")
    public ResponseEntity<?> refreshToken(@Valid @RequestBody RefreshTokenRequest request) {
        Optional<RefreshToken> tokenOpt = refreshTokenRepository.findByToken(request.getRefreshToken());
        if (tokenOpt.isEmpty()) {
            return ResponseEntity.status(401).body("Invalid or expired refresh token.");
        }
        RefreshToken refreshToken = tokenOpt.get();
        if (refreshToken.getExpiresAt().isBefore(LocalDateTime.now())) {
            refreshTokenRepository.delete(refreshToken);
            return ResponseEntity.status(401).body("Refresh token has expired. Please log in again.");
        }

        // Build UserDetails from stored role
        String authority = "ROLE_" + refreshToken.getRole();
        UserDetails userDetails = new User(
                refreshToken.getEmail(), "",
                List.of(new SimpleGrantedAuthority(authority))
        );
        String newAccessToken = jwtService.generateToken(userDetails);

        Map<String, Object> response = new HashMap<>();
        response.put("token", newAccessToken);
        response.put("role", refreshToken.getRole());
        return ResponseEntity.ok(response);
    }

    // --- 9. Logout — blacklist current access token + delete refresh token ---
    @PostMapping("/logout")
    public ResponseEntity<?> logout(@RequestHeader("Authorization") String authHeader,
                                     @RequestBody(required = false) RefreshTokenRequest request) {
        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            String jwt = authHeader.substring(7);
            try {
                String jti = jwtService.extractJti(jwt);
                String email = jwtService.extractUsername(jwt);
                if (jti != null) {
                    tokenBlacklistRepository.save(TokenBlacklist.builder()
                            .jti(jti)
                            .email(email)
                            .blacklistedAt(LocalDateTime.now())
                            .build());
                }
            } catch (Exception e) {
                log.debug("Token blacklisting skipped (expired token): {}", e.getMessage());
            }
        }
        // Delete refresh token if provided
        if (request != null && request.getRefreshToken() != null) {
            refreshTokenRepository.deleteByToken(request.getRefreshToken());
        }
        return ResponseEntity.ok("Logged out successfully.");
    }

    // --- 10. Verify Email — validates verification token and marks email as verified ---
    @PostMapping("/verify-email")
    public ResponseEntity<?> verifyEmail(@Valid @RequestBody EmailVerificationRequest request) {
        boolean isValid = emailVerificationService.validateEmailToken(request.getEmail(), request.getToken());
        
        if (!isValid) {
            return ResponseEntity.badRequest().body(Map.of(
                "error", "Invalid or expired verification token",
                "message", "The verification link is invalid or has expired. Please request a new one."
            ));
        }

        return ResponseEntity.ok(Map.of(
            "message", "Email verified successfully! You can now log in.",
            "email", request.getEmail()
        ));
    }

    // --- 11. Resend Verification Email ---
    @PostMapping("/resend-verification")
    public ResponseEntity<?> resendVerification(@Valid @RequestBody ResendVerificationRequest request) {
        String email = request.getEmail();
        String role = determineRole(email);
        if ("UNKNOWN".equals(role)) {
            return ResponseEntity.badRequest().body(Map.of(
                "error", "User not found",
                "message", "No user found with this email."
            ));
        }
        // Find user and check if already verified
        if ("DOCTOR".equals(role)) {
            Optional<Doctor> doc = doctorRepository.findByEmail(email);
            if (doc.isPresent() && doc.get().isEmailVerified()) {
                return ResponseEntity.badRequest().body(Map.of(
                    "error", "Already verified",
                    "message", "Email is already verified."
                ));
            }
            // Generate new token and send email
            String token = emailVerificationService.generateVerificationToken();
            doc.ifPresent(d -> {
                d.setEmailVerificationToken(token);
                doctorRepository.save(d);
                emailService.sendEmailVerificationEmail(
                    d.getEmail(),
                    d.getFirstName() + " " + d.getLastName(),
                    token,
                    frontendUrl
                );
            });
        } else if ("PATIENT".equals(role)) {
            Optional<Patient> patient = patientRepository.findByEmail(email);
            if (patient.isPresent() && patient.get().isEmailVerified()) {
                return ResponseEntity.badRequest().body(Map.of(
                    "error", "Already verified",
                    "message", "Email is already verified."
                ));
            }
            String token = emailVerificationService.generateVerificationToken();
            patient.ifPresent(p -> {
                p.setEmailVerificationToken(token);
                patientRepository.save(p);
                emailService.sendEmailVerificationEmail(
                    p.getEmail(),
                    p.getFirstName() + " " + p.getLastName(),
                    token,
                    frontendUrl
                );
            });
        } else if ("RECEPTIONIST".equals(role)) {
            Optional<Receptionist> receptionist = receptionistRepository.findByEmail(email);
            if (receptionist.isPresent() && receptionist.get().isEmailVerified()) {
                return ResponseEntity.badRequest().body(Map.of(
                    "error", "Already verified",
                    "message", "Email is already verified."
                ));
            }
            String token = emailVerificationService.generateVerificationToken();
            receptionist.ifPresent(r -> {
                r.setEmailVerificationToken(token);
                receptionistRepository.save(r);
                emailService.sendEmailVerificationEmail(
                    r.getEmail(),
                    r.getFirstName() + " " + r.getLastName(),
                    token,
                    frontendUrl
                );
            });
        }
        log.info("Resent verification email to {}", email);
        return ResponseEntity.ok(Map.of(
            "message", "Verification email sent! Please check your inbox.",
            "email", email
        ));
    }

    // Helper
    private String determineRole(String email) {
        if (doctorRepository.findByEmail(email).isPresent()) return "DOCTOR";
        if (receptionistRepository.findByEmail(email).isPresent()) return "RECEPTIONIST";
        if (patientRepository.findByEmail(email).isPresent()) return "PATIENT";
        return "UNKNOWN";
    }

    // DTOs with validation
    @Data static class LoginRequest {
        @NotBlank(message = "Email is required") @Email(message = "Invalid email format")
        private String email;
        @NotBlank(message = "Password is required")
        private String password;
    }

    @Data static class ChangePasswordRequest {
        @NotBlank(message = "Current password is required")
        private String currentPassword;
        @NotBlank(message = "New password is required")
        @Size(min = 8, message = "Password must be at least 8 characters")
        private String newPassword;
    }
    
    @Data static class DoctorRegistrationRequest {
        @NotBlank(message = "First name is required") private String firstName;
        @NotBlank(message = "Last name is required") private String lastName;
        @NotBlank(message = "Email is required") @Email(message = "Invalid email format") private String email;
        @NotBlank(message = "Password is required") @Size(min = 8, message = "Password must be at least 8 characters") private String password;
        @NotBlank(message = "Specialty is required") private String specialty;
        private String contact;
        private String clinicName; private String clinicAddress;
        private String clinicContact; private String clinicCity;
        private Double latitude; private Double longitude;
        private String frontendUrl;  // Frontend URL for verification email link
    }

    @Data static class PatientRegistrationRequest {
        @NotBlank(message = "First name is required") private String firstName;
        @NotBlank(message = "Last name is required") private String lastName;
        @NotBlank(message = "Email is required") @Email(message = "Invalid email format") private String email;
        @NotBlank(message = "Password is required") @Size(min = 8, message = "Password must be at least 8 characters") private String password;
        private String contactNumber; private String gender; private int age;
        private String address; private String city;
        private Double latitude; private Double longitude;
        private String frontendUrl;  // Frontend URL for verification email link
    }

    @Data static class HospitalRegistrationRequest {
        @NotBlank(message = "Hospital name is required") private String hospitalName;
        @NotBlank(message = "Address is required") private String address;
        @NotBlank(message = "City is required") private String city;
        private String state;
        private String hospitalType;     // Government, Private, Trust, Clinic
        private Integer totalBeds;
        private boolean emergencyServices;
        private String registrationDocument; // URL/path
        @NotBlank(message = "Admin first name is required") private String adminFirstName;
        @NotBlank(message = "Admin last name is required") private String adminLastName;
        @NotBlank(message = "Email is required") @Email(message = "Invalid email format") private String email;
        @NotBlank(message = "Password is required") @Size(min = 8, message = "Password must be at least 8 characters") private String password;
        private String contactNumber;
        private Double latitude; private Double longitude;
        private String frontendUrl;  // Frontend URL for verification email link
    }

    @Data static class ForgotPasswordRequest {
        @NotBlank(message = "Email is required") @Email(message = "Invalid email format")
        private String email;
    }

    @Data static class ResetPasswordRequest {
        @NotBlank(message = "Email is required") @Email(message = "Invalid email format")
        private String email;
        @NotBlank(message = "OTP is required")
        private String otp;
        @NotBlank(message = "New password is required")
        @Size(min = 8, message = "Password must be at least 8 characters")
        private String newPassword;
    }

    @Data static class RefreshTokenRequest {
        @NotBlank(message = "Refresh token is required")
        private String refreshToken;
    }

    @Data static class EmailVerificationRequest {
        @NotBlank(message = "Email is required") @Email(message = "Invalid email format")
        private String email;
        @NotBlank(message = "Verification token is required")
        private String token;
    }

    @Data static class ResendVerificationRequest {
        @NotBlank(message = "Email is required")
        @Email(message = "Invalid email format")
        private String email;
    }
}