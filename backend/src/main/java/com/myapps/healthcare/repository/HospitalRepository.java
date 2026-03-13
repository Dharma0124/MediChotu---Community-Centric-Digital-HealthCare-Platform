package com.myapps.healthcare.repository;

import com.myapps.healthcare.model.Hospital;
import com.myapps.healthcare.model.VerificationStatus;
import org.springframework.data.mongodb.repository.MongoRepository;
import java.util.List;

public interface HospitalRepository extends MongoRepository<Hospital, String> {
    // Find hospitals by city (for patient search)
    List<Hospital> findByCityIgnoreCase(String city);

    // Find hospitals by verification status
    List<Hospital> findByVerificationStatus(VerificationStatus status);

    // Count by verification status (avoids loading full objects)
    long countByVerificationStatus(VerificationStatus status);

    // Find hospitals needing geocoding
    List<Hospital> findByLatitudeIsNullAndAddressIsNotNull();

    // Find only verified hospitals
    default List<Hospital> findVerified() {
        return findByVerificationStatus(VerificationStatus.VERIFIED);
    }
}