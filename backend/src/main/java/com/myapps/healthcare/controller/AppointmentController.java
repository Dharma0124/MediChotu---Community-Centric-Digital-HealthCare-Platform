package com.myapps.healthcare.controller;

import com.myapps.healthcare.common.*;
import com.myapps.healthcare.model.Appointment;
import com.myapps.healthcare.model.AppointmentStatus;
import com.myapps.healthcare.model.BookingSource;
import com.myapps.healthcare.model.Doctor;
import com.myapps.healthcare.model.Patient;
import com.myapps.healthcare.repository.AppointmentRepository;
import com.myapps.healthcare.repository.DoctorRepository;
import com.myapps.healthcare.repository.PatientRepository;
import com.myapps.healthcare.service.AppointmentService;
import com.myapps.healthcare.service.SlotService;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/appointments")
@RequiredArgsConstructor
@Slf4j
public class AppointmentController {

    private final AppointmentRepository appointmentRepository;
    private final DoctorRepository doctorRepository;
    private final PatientRepository patientRepository;
    private final AppointmentService appointmentService;
    private final SlotService slotService;

    private String getLoggedInUserEmail() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated()) {
            throw new UnauthorizedException("User not authenticated");
        }
        return ((UserDetails) auth.getPrincipal()).getUsername();
    }

    private Patient getLoggedInPatient() {
        String email = getLoggedInUserEmail();
        return patientRepository.findByEmail(email)
                .orElseThrow(() -> {
                    log.warn("Patient not found with email: {}", email);
                    return new ResourceNotFoundException("Patient not found");
                });
    }

    private void validateAppointmentRequest(AppointmentRequest request) {
        if (request == null) throw new InvalidOperationException("Request body cannot be null");
        if (request.getDoctorId() == null || request.getDoctorId().trim().isEmpty())
            throw new InvalidOperationException("Doctor ID is required");
        if (request.getPatientId() == null || request.getPatientId().trim().isEmpty())
            throw new InvalidOperationException("Patient ID is required");
        if (request.getAppointmentDate() == null)
            throw new InvalidOperationException("Appointment date is required");
        if (request.getAppointmentTime() == null || request.getAppointmentTime().trim().isEmpty())
            throw new InvalidOperationException("Appointment time is required");
        if (!request.getAppointmentTime().matches("\\d{2}:\\d{2}"))
            throw new InvalidOperationException("Appointment time must be in HH:mm format");
        if (request.getAppointmentDate().isBefore(LocalDate.now()))
            throw new InvalidOperationException("Cannot book appointments in the past");
    }

    private void authorizePatientAccess(String patientIdInRequest) {
        Patient loggedInPatient = getLoggedInPatient();
        if (!loggedInPatient.getId().equals(patientIdInRequest)) {
            log.warn("Unauthorized access attempt: User {} trying to access patient {}",
                    loggedInPatient.getId(), patientIdInRequest);
            throw new UnauthorizedException("You are not authorized to perform this action");
        }
    }

    @PostMapping("/book")
    public ResponseEntity<ApiResponse<Appointment>> bookAppointment(@Valid @RequestBody AppointmentRequest request) {
        log.info("Starting appointment booking for doctor: {} and patient: {}",
                request.getDoctorId(), request.getPatientId());

        validateAppointmentRequest(request);
        authorizePatientAccess(request.getPatientId());

        Appointment saved = appointmentService.book(
                request.getDoctorId(), request.getPatientId(),
                request.getAppointmentDate(), request.getAppointmentTime(),
                request.getBookingSource(),
                request.getSymptoms(), request.getAllergies(), request.getPreExistingConditions());

        return ResponseEntity.ok(new ApiResponse<>("SUCCESS", saved));
    }

    @PutMapping("/{appointmentId}/cancel")
    public ResponseEntity<ApiResponse<Appointment>> cancelAppointment(@PathVariable String appointmentId) {
        log.info("Attempting to cancel appointment: {}", appointmentId);
        Patient loggedInPatient = getLoggedInPatient();
        Appointment updated = appointmentService.cancel(appointmentId, loggedInPatient.getId());
        return ResponseEntity.ok(new ApiResponse<>("SUCCESS", updated));
    }

    // ========== RESCHEDULE APPOINTMENT ==========
    @PutMapping("/{appointmentId}/reschedule")
    public ResponseEntity<ApiResponse<Appointment>> rescheduleAppointment(
            @PathVariable String appointmentId,
            @Valid @RequestBody RescheduleRequest request) {
        log.info("Attempting to reschedule appointment: {}", appointmentId);
        Patient loggedInPatient = getLoggedInPatient();
        Appointment saved = appointmentService.reschedule(
                appointmentId, loggedInPatient.getId(), request.getNewDate(), request.getNewTime());
        return ResponseEntity.ok(new ApiResponse<>("SUCCESS", saved));
    }

    @GetMapping("/patient/{patientId}")
    public ResponseEntity<ApiResponse<List<Appointment>>> getAppointmentsForPatient(
            @PathVariable String patientId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {
        Patient loggedInPatient = getLoggedInPatient();
        if (!loggedInPatient.getId().equals(patientId)) {
            log.warn("Unauthorized access: User {} trying to access patient {}'s appointments", 
                loggedInPatient.getId(), patientId);
            throw new UnauthorizedException("You are not authorized to view these appointments");
        }
        size = Math.min(size, 100); // Cap page size
        Page<Appointment> appointmentPage = appointmentRepository.findByPatientId(patientId, PageRequest.of(page, size));
        return ResponseEntity.ok(new ApiResponse<>("SUCCESS", appointmentPage.getContent()));
    }

    @GetMapping("/doctor/{doctorId}")
    public ResponseEntity<ApiResponse<List<Appointment>>> getAppointmentsForDoctor(
            @PathVariable String doctorId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {
        // Verify the caller is actually this doctor
        String email = getLoggedInUserEmail();
        Doctor doctor = doctorRepository.findByEmail(email).orElse(null);
        if (doctor == null || !doctor.getId().equals(doctorId)) {
            throw new UnauthorizedException("You are not authorized to view these appointments");
        }
        size = Math.min(size, 100); // Cap page size
        Page<Appointment> appointmentPage = appointmentRepository.findByDoctorId(doctorId, PageRequest.of(page, size));
        return ResponseEntity.ok(new ApiResponse<>("SUCCESS", appointmentPage.getContent()));
    }

    @PutMapping("/{appointmentId}/confirm")
    public ResponseEntity<ApiResponse<Appointment>> confirmAppointment(@PathVariable String appointmentId) {
        String email = getLoggedInUserEmail();
        Doctor callingDoctor = doctorRepository.findByEmail(email)
                .orElseThrow(() -> new UnauthorizedException("Only doctors can confirm appointments"));
        Appointment updated = appointmentService.confirm(appointmentId, callingDoctor.getId());
        return ResponseEntity.ok(new ApiResponse<>("SUCCESS", updated));
    }

    @PutMapping("/{appointmentId}/complete")
    public ResponseEntity<ApiResponse<Appointment>> completeAppointment(
            @PathVariable String appointmentId,
            @RequestBody(required = false) CompleteRequest completeReq) {
        String email = getLoggedInUserEmail();
        Doctor callingDoctor = doctorRepository.findByEmail(email)
                .orElseThrow(() -> new UnauthorizedException("Only doctors can complete appointments"));
        Appointment updated = appointmentService.complete(appointmentId, callingDoctor.getId(),
                completeReq != null ? completeReq.getConsultationSummary() : null,
                completeReq != null ? completeReq.getFollowUpDate() : null);
        return ResponseEntity.ok(new ApiResponse<>("SUCCESS", updated));
    }

    @Data
    static class AppointmentRequest {
        @NotBlank(message = "Doctor ID is required")
        private String doctorId;
        @NotBlank(message = "Patient ID is required")
        private String patientId;
        @NotNull(message = "Appointment date is required")
        private LocalDate appointmentDate;
        @NotBlank(message = "Appointment time is required")
        @Pattern(regexp = "\\d{2}:\\d{2}", message = "Time must be in HH:mm format")
        private String appointmentTime;
        // Optional pre-consultation info
        private String symptoms;
        private String allergies;
        private String preExistingConditions;
        private BookingSource bookingSource; // ONLINE, CHAT (default: ONLINE)
    }

    @Data
    static class RescheduleRequest {
        @NotNull(message = "New date is required")
        private LocalDate newDate;
        @NotBlank(message = "New time is required")
        @Pattern(regexp = "\\d{2}:\\d{2}", message = "Time must be in HH:mm format")
        private String newTime;
    }

    @Data
    static class CompleteRequest {
        private String consultationSummary;  // Brief visit summary
        private LocalDate followUpDate;      // Recommended follow-up
    }
}
