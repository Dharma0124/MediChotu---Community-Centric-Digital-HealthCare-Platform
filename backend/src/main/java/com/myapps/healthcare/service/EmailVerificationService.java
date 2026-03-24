package com.myapps.healthcare.service;

import com.myapps.healthcare.repository.DoctorRepository;
import com.myapps.healthcare.repository.PatientRepository;
import com.myapps.healthcare.repository.ReceptionistRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Base64;

/**
 * Service for managing email verification tokens.
 * Tokens are stored directly in User models and validated during the verify-email endpoint.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class EmailVerificationService {

    private final PatientRepository patientRepository;
    private final DoctorRepository doctorRepository;
    private final ReceptionistRepository receptionistRepository;
    private final EmailService emailService;

    @Value("${medichotu.frontend.url:http://localhost:5173}")
    private String frontendUrl;

    private final SecureRandom secureRandom = new SecureRandom();

    // Email verification token validity: 24 hours
    private static final int VERIFICATION_TOKEN_EXPIRY_HOURS = 24;

    /**
     * Generates a secure random token for email verification.
     * Token format: URL-safe Base64 encoded 32 random bytes.
     */
    public String generateVerificationToken() {
        byte[] randomBytes = new byte[32];
        secureRandom.nextBytes(randomBytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(randomBytes);
    }

    /**
     * Validates an email verification token for a patient.
     * Returns true if token is valid and linked to the patient.
     */
    public boolean validatePatientEmailToken(String email, String token) {
        return patientRepository.findByEmail(email)
                .map(patient -> {
                    if (patient.isEmailVerified()) {
                        log.info("Patient email already verified: {}", email);
                        return true;
                    }
                    if (token.equals(patient.getEmailVerificationToken())) {
                        // Mark email as verified
                        patient.setEmailVerified(true);
                        patient.setEmailVerificationToken(null);  // Clear token after use
                        patientRepository.save(patient);
                        log.info("✅ Patient email verified: {}", email);
                        return true;
                    }
                    return false;
                })
                .orElse(false);
    }

    /**
     * Validates an email verification token for a doctor.
     * Returns true if token is valid and linked to the doctor.
     */
    public boolean validateDoctorEmailToken(String email, String token) {
        return doctorRepository.findByEmail(email)
                .map(doctor -> {
                    if (doctor.isEmailVerified()) {
                        log.info("Doctor email already verified: {}", email);
                        return true;
                    }
                    if (token.equals(doctor.getEmailVerificationToken())) {
                        doctor.setEmailVerified(true);
                        doctor.setEmailVerificationToken(null);
                        doctorRepository.save(doctor);
                        log.info("✅ Doctor email verified: {}", email);
                        return true;
                    }
                    return false;
                })
                .orElse(false);
    }

    /**
     * Validates an email verification token for a receptionist.
     * Returns true if token is valid and linked to the receptionist.
     */
    public boolean validateReceptionistEmailToken(String email, String token) {
        return receptionistRepository.findByEmail(email)
                .map(receptionist -> {
                    if (receptionist.isEmailVerified()) {
                        log.info("Receptionist email already verified: {}", email);
                        return true;
                    }
                    if (token.equals(receptionist.getEmailVerificationToken())) {
                        receptionist.setEmailVerified(true);
                        receptionist.setEmailVerificationToken(null);
                        receptionistRepository.save(receptionist);
                        log.info("✅ Receptionist email verified: {}", email);
                        return true;
                    }
                    return false;
                })
                .orElse(false);
    }

    /**
     * Validates an email verification token across all user types.
     * Tries to verify in order: Patient → Doctor → Receptionist
     */
    public boolean validateEmailToken(String email, String token) {
        if (validatePatientEmailToken(email, token)) return true;
        if (validateDoctorEmailToken(email, token)) return true;
        if (validateReceptionistEmailToken(email, token)) return true;
        return false;
    }
}
