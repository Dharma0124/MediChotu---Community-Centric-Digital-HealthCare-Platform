package com.myapps.healthcare.repository;

import com.myapps.healthcare.model.Doctor;
import com.myapps.healthcare.model.DoctorType;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.data.mongodb.repository.Query;
import java.util.List;
import java.util.Optional;

public interface DoctorRepository extends MongoRepository<Doctor, String> {
    List<Doctor> findBySpecialtyContainingIgnoreCase(String specialty);
    Optional<Doctor> findByEmail(String email);

    // --- Distinct specialties for dropdown ---
    @Query(value = "{}", fields = "{ 'specialty': 1, '_id': 0 }")
    List<Doctor> findAllSpecialties();

    // --- Lightweight id+specialty projection for analytics ---
    @Query(value = "{}", fields = "{ 'specialty': 1 }")
    List<Doctor> findAllIdAndSpecialty();

    // --- NEW: For Patient View (Find all doctors in a specific hospital) ---
    List<Doctor> findByHospitalId(String hospitalId);

    // --- NEW: For Receptionist View (Find doctors managed by THIS receptionist) ---
    List<Doctor> findByHospitalIdAndManagedBy(String hospitalId, String managedBy);
    // --- Location-based search for chat ---
    List<Doctor> findBySpecialtyContainingIgnoreCaseAndClinicCityContainingIgnoreCase(String specialty, String city);
    List<Doctor> findBySpecialtyContainingIgnoreCaseAndLocationContainingIgnoreCase(String specialty, String location);

    // --- Live status: find checked-in doctors ---
    List<Doctor> findByCheckedInTrue();
    List<Doctor> findByCheckedInTrueAndAutoOfflineTimeIsNotNull();

    // --- Count queries (avoid loading full objects) ---
    long countByDoctorType(DoctorType doctorType);
    long countByCheckedInTrue();

    // --- Filter by type (avoids findAll + stream filter) ---
    List<Doctor> findByDoctorType(DoctorType doctorType);

    // --- Geocoding backfill: doctors needing coordinates ---
    List<Doctor> findByLatitudeIsNull();
}