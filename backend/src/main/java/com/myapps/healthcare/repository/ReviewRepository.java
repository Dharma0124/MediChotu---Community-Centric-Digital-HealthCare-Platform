package com.myapps.healthcare.repository;

import com.myapps.healthcare.model.Review;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;
import java.util.List;

@Repository
public interface ReviewRepository extends MongoRepository<Review, String> {
    List<Review> findByDoctorId(String doctorId);
    List<Review> findByPatientId(String patientId);
    boolean existsByAppointmentId(String appointmentId);

    // Paginated
    Page<Review> findByDoctorId(String doctorId, Pageable pageable);

    // Count for doctor rating calc
    long countByDoctorId(String doctorId);
}