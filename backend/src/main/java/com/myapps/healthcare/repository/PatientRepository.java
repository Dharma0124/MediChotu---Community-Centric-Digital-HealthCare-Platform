package com.myapps.healthcare.repository;

import com.myapps.healthcare.model.Patient;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;
import java.util.List;
import java.util.Optional;

@Repository
public interface PatientRepository extends MongoRepository<Patient, String> {
    Optional<Patient> findByEmail(String email);
    Optional<Patient> findByContactNumber(String contactNumber);

    // Geocoding backfill: patients needing coordinates
    List<Patient> findByLatitudeIsNullAndAddressIsNotNull();
}