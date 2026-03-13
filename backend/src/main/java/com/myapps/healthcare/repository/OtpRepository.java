package com.myapps.healthcare.repository;

import com.myapps.healthcare.model.Otp;
import org.springframework.data.mongodb.repository.MongoRepository;
import java.util.Optional;

public interface OtpRepository extends MongoRepository<Otp, String> {
    // Find the latest OTP for an email
    Optional<Otp> findTopByEmailOrderByCreatedAtDesc(String email);
}