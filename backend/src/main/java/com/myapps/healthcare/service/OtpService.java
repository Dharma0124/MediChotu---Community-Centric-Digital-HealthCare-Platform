package com.myapps.healthcare.service;

import com.myapps.healthcare.model.Otp;
import com.myapps.healthcare.repository.OtpRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.security.SecureRandom;
import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class OtpService {

    private final OtpRepository otpRepository;
    private final EmailService emailService;

    // Security: Use SecureRandom for cryptographically strong OTPs
    private final SecureRandom secureRandom = new SecureRandom();

    // Rate limit: max 1 OTP per email per 60 seconds
    private static final int RATE_LIMIT_SECONDS = 60;
    // OTP validity duration
    private static final int OTP_EXPIRY_MINUTES = 5;

    /**
     * Generates a 6-digit OTP, saves it to MongoDB, and triggers the email.
     * Includes rate-limiting: throws if OTP was sent to this email in last 60 seconds.
     */
    public void generateAndSendOtp(String email) {
        // Rate limiting: check if an OTP was generated for this email recently
        otpRepository.findTopByEmailOrderByCreatedAtDesc(email).ifPresent(existing -> {
            if (existing.getCreatedAt() != null 
                    && existing.getCreatedAt().plusSeconds(RATE_LIMIT_SECONDS).isAfter(LocalDateTime.now())) {
                throw new RuntimeException("Please wait before requesting another OTP.");
            }
        });

        // 1. Generate 6-digit Code
        String otpCode = String.format("%06d", secureRandom.nextInt(999999));

        // 2. Save to DB (TTL index will auto-delete it after 5 mins)
        Otp otp = Otp.builder()
                .email(email)
                .otpCode(otpCode)
                .createdAt(LocalDateTime.now())
                .attempts(0)
                .build();
        
        otpRepository.save(otp);

        // 3. Send Email Async
        emailService.sendOtpEmail(email, otpCode);
    }

    /**
     * Validates the OTP. Returns true if valid, throws exception if invalid.
     * Implements brute-force protection + in-code expiry check.
     */
    public boolean validateOtp(String email, String codeInput) {
        // 1. Find the latest OTP for this email
        Otp otp = otpRepository.findTopByEmailOrderByCreatedAtDesc(email)
                .orElseThrow(() -> new RuntimeException("OTP not found or expired. Please request a new one."));

        // 2. In-code expiry check (defense-in-depth alongside MongoDB TTL)
        if (otp.getCreatedAt() != null 
                && otp.getCreatedAt().plusMinutes(OTP_EXPIRY_MINUTES).isBefore(LocalDateTime.now())) {
            otpRepository.delete(otp);
            throw new RuntimeException("OTP has expired. Please request a new one.");
        }

        // 3. Security: Check Attempt Limit (Brute Force Protection)
        if (otp.getAttempts() >= 5) {
            otpRepository.delete(otp);
            throw new RuntimeException("Too many failed attempts. Please request a new OTP.");
        }

        // 4. Verify Code
        if (!otp.getOtpCode().equals(codeInput)) {
            // Increment attempt count
            otp.setAttempts(otp.getAttempts() + 1);
            otpRepository.save(otp);
            throw new RuntimeException("Invalid OTP. Please try again.");
        }

        // 5. Success - Delete OTP so it can't be reused
        otpRepository.delete(otp);
        return true;
    }
}