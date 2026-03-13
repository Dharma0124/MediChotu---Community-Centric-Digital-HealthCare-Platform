package com.myapps.healthcare.repository;

import com.myapps.healthcare.model.Appointment;
import com.myapps.healthcare.model.AppointmentStatus;
import com.myapps.healthcare.model.BookingSource;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;


public interface AppointmentRepository extends MongoRepository<Appointment, String> {
    
    // --- Standard queries ---
    List<Appointment> findByDoctorId(String doctorId);
    
    // Find appointments for a specific patient
    List<Appointment> findByPatientId(String patientId);

    // --- NEW: Find appointments for a LIST of doctors (For Receptionist View) ---
    List<Appointment> findByDoctorIdIn(List<String> doctorIds);
    
    // Check for conflicting appointments (doctor booking at same time)
    List<Appointment> findByDoctorIdAndAppointmentDateAndAppointmentTime(String doctorId, LocalDate appointmentDate, String appointmentTime);
    
    // Find by patient and status
    List<Appointment> findByPatientIdAndStatus(String patientId, AppointmentStatus status);

    // Find appointments by date (for scheduled email tasks)
    List<Appointment> findByAppointmentDate(LocalDate appointmentDate);

    // Find appointments by date and status
    List<Appointment> findByAppointmentDateAndStatus(LocalDate appointmentDate, AppointmentStatus status);

    // Find appointments by doctor and date
    List<Appointment> findByDoctorIdAndAppointmentDate(String doctorId, LocalDate appointmentDate);

    // --- Count online bookings for walk-in cap check ---
    long countByDoctorIdAndAppointmentDateAndBookingSourceAndStatusIn(
            String doctorId, LocalDate appointmentDate, BookingSource bookingSource, List<AppointmentStatus> statuses);

    // --- Find by bookingId ---
    Optional<Appointment> findByBookingId(String bookingId);

    // --- Count bookings by date prefix for sequential ID generation ---
    long countByAppointmentDate(LocalDate appointmentDate);

    // --- Paginated queries (for production-scale access) ---
    Page<Appointment> findByDoctorId(String doctorId, Pageable pageable);
    Page<Appointment> findByPatientId(String patientId, Pageable pageable);
    Page<Appointment> findByDoctorIdIn(List<String> doctorIds, Pageable pageable);

    // --- Count queries ---
    long countByDoctorIdAndStatus(String doctorId, AppointmentStatus status);
    long countByPatientId(String patientId);

    // --- Follow-up reminder queries ---
    List<Appointment> findByFollowUpDateAndStatus(LocalDate followUpDate, AppointmentStatus status);

    // --- Admin: recent appointments (sorted newest first) ---
    List<Appointment> findTop50ByOrderByCreatedAtDesc();

    // --- Admin: count by status ---
    long countByStatus(AppointmentStatus status);

    // --- Analytics: date-range queries (avoids loading ALL appointments) ---
    List<Appointment> findByAppointmentDateBetween(LocalDate startDate, LocalDate endDate);
}