package com.myapps.healthcare.controller;

import com.myapps.healthcare.common.InvalidOperationException;
import com.myapps.healthcare.common.ResourceNotFoundException;
import com.myapps.healthcare.common.UnauthorizedException;
import com.myapps.healthcare.model.Appointment;
import com.myapps.healthcare.model.AppointmentStatus;
import com.myapps.healthcare.model.Patient;
import com.myapps.healthcare.model.Review;
import com.myapps.healthcare.repository.AppointmentRepository;
import com.myapps.healthcare.repository.PatientRepository;
import com.myapps.healthcare.repository.ReviewRepository;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.aggregation.Aggregation;
import org.springframework.data.mongodb.core.aggregation.AggregationResults;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import java.util.List;

@RestController
@RequestMapping("/api/reviews")
@RequiredArgsConstructor
public class ReviewController {

    private final ReviewRepository reviewRepository;
    private final AppointmentRepository appointmentRepository;
    private final PatientRepository patientRepository;
    private final MongoTemplate mongoTemplate;

    private Patient getLoggedInPatient() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String email = ((UserDetails) auth.getPrincipal()).getUsername();
        return patientRepository.findByEmail(email)
                .orElseThrow(() -> new UnauthorizedException("Patient not found"));
    }

    // Endpoint for a patient to add a review — caller must be the patient
    @PostMapping("/add")
    public ResponseEntity<Review> addReview(@Valid @RequestBody ReviewRequest request) {
        Patient caller = getLoggedInPatient();

        // Verify the caller IS the patient in the request
        if (!caller.getId().equals(request.getPatientId())) {
            throw new UnauthorizedException("You can only submit reviews for your own appointments");
        }

        // Step 1: Validate the appointment
        Appointment appointment = appointmentRepository.findById(request.getAppointmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Appointment not found"));

        if (appointment.getStatus() != AppointmentStatus.COMPLETED) {
            throw new InvalidOperationException("Cannot review an appointment that is not completed.");
        }
        if (!appointment.getDoctorId().equals(request.getDoctorId()) || !appointment.getPatientId().equals(request.getPatientId())) {
            throw new InvalidOperationException("Review details do not match appointment details.");
        }

        // Step 2: Check for duplicate review
        if (reviewRepository.existsByAppointmentId(request.getAppointmentId())) {
            throw new InvalidOperationException("You have already reviewed this appointment.");
        }

        // Step 3: Create and save the new review
        Review review = new Review();
        review.setDoctorId(request.getDoctorId());
        review.setPatientId(request.getPatientId());
        review.setAppointmentId(request.getAppointmentId());
        review.setRating(request.getRating());
        review.setComment(request.getComment());
        review.setPatientName(appointment.getPatientName());
        review.setDoctorName(appointment.getDoctorName());
        
        Review savedReview = reviewRepository.save(review);
        return ResponseEntity.ok(savedReview);
    }

    @GetMapping("/doctor/{doctorId}")
    public ResponseEntity<List<Review>> getReviewsForDoctor(
            @PathVariable String doctorId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {
        size = Math.min(size, 100);
        Page<Review> reviews = reviewRepository.findByDoctorId(doctorId, PageRequest.of(page, size));
        return ResponseEntity.ok(reviews.getContent());
    }

    @GetMapping("/patient/{patientId}")
    public ResponseEntity<List<Review>> getReviewsByPatient(@PathVariable String patientId) {
        return ResponseEntity.ok(reviewRepository.findByPatientId(patientId));
    }

    @GetMapping("/ratings")
    public ResponseEntity<java.util.Map<String, Double>> getAllDoctorRatings() {
        // Use MongoDB aggregation to compute averages server-side instead of loading all reviews
        Aggregation aggregation = Aggregation.newAggregation(
                Aggregation.group("doctorId").avg("rating").as("avgRating"),
                Aggregation.project("avgRating").and("_id").as("doctorId")
        );
        AggregationResults<DoctorRatingResult> results =
                mongoTemplate.aggregate(aggregation, "reviews", DoctorRatingResult.class);

        java.util.Map<String, Double> result = new java.util.HashMap<>();
        for (DoctorRatingResult r : results.getMappedResults()) {
            result.put(r.getDoctorId(), Math.round(r.getAvgRating() * 10.0) / 10.0);
        }
        return ResponseEntity.ok(result);
    }

    @Data
    static class DoctorRatingResult {
        private String doctorId;
        private double avgRating;
    }

    @Data
    static class ReviewRequest {
        @NotBlank(message = "Doctor ID is required")
        private String doctorId;
        @NotBlank(message = "Patient ID is required")
        private String patientId;
        @NotBlank(message = "Appointment ID is required")
        private String appointmentId;
        @Min(value = 1, message = "Rating must be between 1 and 5")
        @Max(value = 5, message = "Rating must be between 1 and 5")
        private int rating;
        private String comment;
    }
}