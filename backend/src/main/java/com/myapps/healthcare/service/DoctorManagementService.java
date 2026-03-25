package com.myapps.healthcare.service;

import com.myapps.healthcare.common.InvalidOperationException;
import com.myapps.healthcare.common.ResourceNotFoundException;
import com.myapps.healthcare.model.*;
import com.myapps.healthcare.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;

/**
 * Shared doctor-management operations used by both DoctorController (self-service)
 * and HospitalController (receptionist manages doctors).
 *
 * Issue #10: eliminates ~150 lines of duplicate code across controllers.
 * Issue #2:  adds @Transactional for multi-write operations.
 * Issue #19: introduces a proper service layer.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class DoctorManagementService {

    private final DoctorRepository doctorRepository;
    private final DoctorScheduleRepository scheduleRepository;
    private final DoctorLeaveRepository leaveRepository;
    private final AppointmentRepository appointmentRepository;
    private final PatientRepository patientRepository;
    private final ReceptionistRepository receptionistRepository;
    private final NotificationService notificationService;
    private final SlotService slotService;
    private final EmailService emailService;
    private final ReminderJobService reminderJobService;
    private final PasswordEncoder passwordEncoder;

    // ==================== CHECK-IN / CHECK-OUT ====================

    public Map<String, Object> checkIn(Doctor doctor, String receptionistId) {
        if (doctor.isCheckedIn()) {
            throw new InvalidOperationException("Already checked in.");
        }
        doctor.setCheckedIn(true);
        doctor.setCheckedInAt(LocalDateTime.now());

        DayOfWeek today = LocalDate.now().getDayOfWeek();
        scheduleRepository.findByDoctorIdAndDayOfWeek(doctor.getId(), today).ifPresent(schedule -> {
            if (!schedule.isHoliday()) {
                doctor.setAutoOfflineTime(schedule.getEndTime());
            }
        });

        doctorRepository.save(doctor);
        
        // Notify receptionist of check-in
        if (receptionistId != null) {
            notificationService.notify(receptionistId,
                    "Dr. " + doctor.getFirstName() + " " + doctor.getLastName() + " checked IN at " + 
                    doctor.getCheckedInAt().toLocalTime() + " — now available in clinic.");
        }

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("message", "Dr. " + doctor.getFirstName() + " " + doctor.getLastName() + " checked in.");
        response.put("checkedIn", true);
        response.put("checkedInAt", doctor.getCheckedInAt());
        response.put("autoOfflineTime", doctor.getAutoOfflineTime());
        return response;
    }

    public Map<String, Object> checkOut(Doctor doctor, String receptionistId) {
        if (!doctor.isCheckedIn()) {
            throw new InvalidOperationException("Not currently checked in.");
        }
        doctor.setCheckedIn(false);
        doctor.setCheckedInAt(null);
        doctor.setAutoOfflineTime(null);
        doctorRepository.save(doctor);
        
        // Notify receptionist of check-out
        if (receptionistId != null) {
            notificationService.notify(receptionistId,
                    "Dr. " + doctor.getFirstName() + " " + doctor.getLastName() + " checked OUT — no longer available.");
        }

        return Map.of(
                "message", "Dr. " + doctor.getFirstName() + " " + doctor.getLastName() + " checked out.",
                "checkedIn", false
        );
    }

    // ==================== SCHEDULE ====================

    public DoctorSchedule updateSchedule(String doctorId, DayOfWeek dayOfWeek,
                                          String startTime, String endTime,
                                          int slotDurationMinutes, boolean isHoliday,
                                          String breakStartTime, String breakEndTime,
                                          int maxOnlineSlots) {
        DoctorSchedule schedule = scheduleRepository.findByDoctorIdAndDayOfWeek(doctorId, dayOfWeek)
                .orElse(DoctorSchedule.builder()
                        .doctorId(doctorId)
                        .dayOfWeek(dayOfWeek)
                        .build());

        schedule.setStartTime(startTime);
        schedule.setEndTime(endTime);
        schedule.setSlotDurationMinutes(slotDurationMinutes);
        schedule.setHoliday(isHoliday);
        if (breakStartTime != null) schedule.setBreakStartTime(breakStartTime);
        if (breakEndTime != null) schedule.setBreakEndTime(breakEndTime);
        if (maxOnlineSlots > 0) schedule.setMaxOnlineSlots(maxOnlineSlots);

        return scheduleRepository.save(schedule);
    }

    // ==================== LEAVE ====================

    @Transactional
    public DoctorLeave addLeave(Doctor doctor, LocalDate leaveDate, String reason) {
        if (leaveDate.isBefore(LocalDate.now())) {
            throw new InvalidOperationException("Cannot add leave for past dates.");
        }
        if (leaveRepository.existsByDoctorIdAndLeaveDate(doctor.getId(), leaveDate)) {
            throw new InvalidOperationException("Leave already exists for this date.");
        }

        DoctorLeave leave = DoctorLeave.builder()
                .doctorId(doctor.getId())
                .leaveDate(leaveDate)
                .reason(reason)
                .build();
        DoctorLeave savedLeave = Objects.requireNonNull(
            leaveRepository.save(leave),
            "Saved leave cannot be null"
        );

        cancelAppointmentsForLeave(doctor, leaveDate, null);
        return savedLeave;
    }
    
    @Transactional
    public DoctorLeave addLeaveWithNotification(Doctor doctor, LocalDate leaveDate, String reason, String receptionistId) {
        if (leaveDate.isBefore(LocalDate.now())) {
            throw new InvalidOperationException("Cannot add leave for past dates.");
        }
        if (leaveRepository.existsByDoctorIdAndLeaveDate(doctor.getId(), leaveDate)) {
            throw new InvalidOperationException("Leave already exists for this date.");
        }

        DoctorLeave leave = DoctorLeave.builder()
                .doctorId(doctor.getId())
                .leaveDate(leaveDate)
                .reason(reason)
                .build();
        DoctorLeave savedLeave = Objects.requireNonNull(
            leaveRepository.save(leave),
            "Saved leave cannot be null"
        );

        cancelAppointmentsForLeave(doctor, leaveDate, receptionistId);
        
        // Notify receptionist of leave added
        if (receptionistId != null) {
            String reasonMsg = reason != null && !reason.isBlank() ? " (Reason: " + reason + ")" : "";
            notificationService.notify(receptionistId,
                    "Dr. " + doctor.getFirstName() + " " + doctor.getLastName() + " marked on leave for " + 
                    leaveDate + reasonMsg + " — availability removed.");

            receptionistRepository.findById(receptionistId).ifPresent(receptionist -> {
                if (receptionist.getEmail() != null && !receptionist.getEmail().isBlank()) {
                    emailService.sendReceptionistCriticalAlertEmail(
                            receptionist.getEmail(),
                            receptionist.getFirstName() + " " + receptionist.getLastName(),
                            "Doctor leave created",
                            "Doctor: Dr. " + doctor.getFirstName() + " " + doctor.getLastName() +
                                    "\nDate: " + leaveDate +
                                    (reasonMsg.isBlank() ? "" : "\nReason: " + reason)
                    );
                }
            });
        }
        
        return savedLeave;
    }

    /**
     * Add leave and notify ALL hospital receptionists (for doctor self-service).
     * If doctor is part of a hospital, all receptionists managing that hospital are notified.
     * If doctor is independent, no receptionist notification (cannot notify whom).
     */
    @Transactional
    public DoctorLeave addLeaveNotifyingReceptionists(Doctor doctor, LocalDate leaveDate, String reason) {
        if (leaveDate.isBefore(LocalDate.now())) {
            throw new InvalidOperationException("Cannot add leave for past dates.");
        }
        if (leaveRepository.existsByDoctorIdAndLeaveDate(doctor.getId(), leaveDate)) {
            throw new InvalidOperationException("Leave already exists for this date.");
        }

        DoctorLeave leave = DoctorLeave.builder()
                .doctorId(doctor.getId())
                .leaveDate(leaveDate)
                .reason(reason)
                .build();
        DoctorLeave savedLeave = Objects.requireNonNull(
            leaveRepository.save(leave),
            "Saved leave cannot be null"
        );

        // Cancel appointments and notify affected patients
        cancelAppointmentsForLeave(doctor, leaveDate, null);
        
        // If doctor is in a hospital, notify all hospital receptionists
        if (doctor.getHospitalId() != null && !doctor.getHospitalId().isBlank()) {
            List<Receptionist> receptionists = receptionistRepository.findByHospitalId(doctor.getHospitalId());
            String reasonMsg = reason != null && !reason.isBlank() ? " (Reason: " + reason + ")" : "";
            
            for (Receptionist receptionist : receptionists) {
                notificationService.notify(receptionist.getId(),
                        "Dr. " + doctor.getFirstName() + " " + doctor.getLastName() + " marked on leave for " + 
                        leaveDate + reasonMsg + " — availability removed.");

                if (receptionist.getEmail() != null && !receptionist.getEmail().isBlank()) {
                    emailService.sendReceptionistCriticalAlertEmail(
                            receptionist.getEmail(),
                            receptionist.getFirstName() + " " + receptionist.getLastName(),
                            "Doctor leave created",
                            "Doctor: Dr. " + doctor.getFirstName() + " " + doctor.getLastName() +
                                    "\nDate: " + leaveDate +
                                    (reasonMsg.isBlank() ? "" : "\nReason: " + reason)
                    );
                }
            }
        }
        
        return savedLeave;
    }

    public void removeLeave(String doctorId, LocalDate date) {
        leaveRepository.deleteByDoctorIdAndLeaveDate(doctorId, date);
    }

    /**
     * Cancel all pending/confirmed appointments for a doctor on a given date
     * and notify affected patients.
     * Issue #10: was duplicated in DoctorController + HospitalController.
     */
    @Transactional
    public void cancelAppointmentsForLeave(Doctor doctor, LocalDate leaveDate, String receptionistId) {
        List<Appointment> appointments = appointmentRepository
                .findByDoctorIdAndAppointmentDate(doctor.getId(), leaveDate);
        
        int cancelledCount = 0;

        for (Appointment apt : appointments) {
            if (apt.getStatus() == AppointmentStatus.PENDING || apt.getStatus() == AppointmentStatus.CONFIRMED) {
                apt.setStatus(AppointmentStatus.CANCELLED);
                appointmentRepository.save(apt);
                reminderJobService.cancelAppointmentReminder(apt.getId(), "Appointment cancelled due to doctor leave");
                cancelledCount++;

                String bookingRef = apt.getBookingId() != null ? " (" + apt.getBookingId() + ")" : "";
                notificationService.notify(apt.getPatientId(),
                        "Your appointment" + bookingRef +
                                " with Dr. " + doctor.getFirstName() + " " + doctor.getLastName() +
                                " on " + leaveDate + " has been cancelled (doctor on leave). Please reschedule.");
            }
        }
        
        // Notify receptionist of leave cancellation summary
        if (receptionistId != null && cancelledCount > 0) {
            final int finalCancelledCount = cancelledCount;
            notificationService.notify(receptionistId,
                finalCancelledCount + " appointment(s) auto-cancelled for Dr. " + doctor.getFirstName() + " " +
                    doctor.getLastName() + " on " + leaveDate + ". All patients notified.");

            receptionistRepository.findById(receptionistId).ifPresent(receptionist -> {
                if (receptionist.getEmail() != null && !receptionist.getEmail().isBlank()) {
                    emailService.sendReceptionistCriticalAlertEmail(
                            receptionist.getEmail(),
                            receptionist.getFirstName() + " " + receptionist.getLastName(),
                            "Appointments auto-cancelled due to leave",
                            "Doctor: Dr. " + doctor.getFirstName() + " " + doctor.getLastName() +
                                    "\nLeave date: " + leaveDate +
                                    "\nCancelled appointments: " + finalCancelledCount
                    );
                }
            });
        }
    }

    // ==================== WALK-IN BOOKING ====================

    @Transactional
    public Appointment bookWalkIn(Doctor doctor, String patientPhone, String patientEmail,
                                   LocalDate appointmentDate, String appointmentTime,
                                   String symptoms, String allergies,
                                   String preExistingConditions, VisitPriority visitPriority, String receptionistId) {
        Patient patient = resolvePatient(patientPhone, patientEmail);
        if (patient == null) {
            throw new ResourceNotFoundException("Patient not found. Register them first using quick-register.");
        }

        SlotService.SlotValidationResult validation = slotService.validateSlot(
                doctor.getId(), appointmentDate, appointmentTime, BookingSource.WALK_IN);
        if (!validation.isValid()) {
            // Notify receptionist of booking failure
            if (receptionistId != null) {
                notificationService.notify(receptionistId,
                        "❌ Walk-in booking failed for Dr. " + doctor.getFirstName() + " " + doctor.getLastName() + 
                        " on " + appointmentDate + " at " + appointmentTime + ": " + validation.getError());
            }
            throw new InvalidOperationException(validation.getError());
        }

        Appointment appointment = new Appointment();
        appointment.setBookingId(slotService.generateBookingId());
        appointment.setBookingSource(BookingSource.WALK_IN);
        appointment.setDoctorId(doctor.getId());
        appointment.setDoctorName(doctor.getFirstName() + " " + doctor.getLastName());
        appointment.setPatientId(patient.getId());
        appointment.setPatientName(patient.getFirstName() + " " + patient.getLastName());
        appointment.setAppointmentDate(appointmentDate);
        appointment.setAppointmentTime(appointmentTime);
        if (symptoms != null && !symptoms.isBlank()) appointment.setSymptoms(symptoms);
        if (allergies != null && !allergies.isBlank()) appointment.setAllergies(allergies);
        if (preExistingConditions != null && !preExistingConditions.isBlank())
            appointment.setPreExistingConditions(preExistingConditions);
        appointment.setVisitPriority(visitPriority != null ? visitPriority : VisitPriority.NORMAL);
        appointment.setStatus(AppointmentStatus.CONFIRMED);

        Appointment saved = appointmentRepository.save(appointment);
        reminderJobService.upsertAppointmentReminder(saved);

        // Notify doctor of walk-in appointment (CONFIRMED immediately)
        notificationService.notify(doctor.getId(),
                "Walk-in appointment (" + saved.getBookingId() + ") confirmed for " + patient.getFirstName() + " " + 
                patient.getLastName() + " on " + appointmentDate + " at " + appointmentTime +
                (visitPriority != null && visitPriority != VisitPriority.NORMAL ? " — Priority: " + visitPriority : ""));
        
        // Notify patient of walk-in appointment
        notificationService.notify(patient.getId(),
                "Walk-in appointment (" + saved.getBookingId() + ") booked with Dr. " +
                        doctor.getFirstName() + " " + doctor.getLastName() +
                        " on " + appointmentDate + " at " + appointmentTime);
        
        // Notify receptionist of walk-in booking
        if (receptionistId != null) {
            notificationService.notify(receptionistId,
                    "Walk-in appointment (" + saved.getBookingId() + ") created for " + patient.getFirstName() + " " +
                    patient.getLastName() + " with Dr. " + doctor.getFirstName() + " " + doctor.getLastName() +
                    " on " + appointmentDate + " at " + appointmentTime);
        }

        return saved;
    }

    // ==================== PATIENT LOOKUP & QUICK-REGISTER ====================

    public Patient resolvePatient(String phone, String email) {
        Patient patient = null;
        if (phone != null && !phone.isBlank()) {
            patient = patientRepository.findByContactNumber(phone).orElse(null);
        }
        if (patient == null && email != null && !email.isBlank()) {
            patient = patientRepository.findByEmail(email).orElse(null);
        }
        return patient;
    }

    public Map<String, Object> lookupPatientInfo(String phone, String email) {
        Patient patient = resolvePatient(phone, email);
        if (patient == null) {
            return null;
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("id", patient.getId());
        result.put("name", patient.getFirstName() + " " + patient.getLastName());
        result.put("email", patient.getEmail());
        result.put("contactNumber", patient.getContactNumber());
        result.put("age", patient.getComputedAge());
        result.put("gender", patient.getGender());
        result.put("bloodGroup", patient.getBloodGroup());
        result.put("allergies", patient.getAllergies());
        result.put("preExistingConditions", patient.getPreExistingConditions());
        return result;
    }

    public Patient quickRegister(String firstName, String lastName, String phone,
                                  String email, String gender, int age, String receptionistId) {
        if (phone == null || phone.isBlank()) {
            throw new InvalidOperationException("Phone number is required.");
        }
        if (patientRepository.findByContactNumber(phone).isPresent()) {
            throw new InvalidOperationException("A patient with this phone number already exists.");
        }
        if (email != null && !email.isBlank() && patientRepository.findByEmail(email).isPresent()) {
            throw new InvalidOperationException("Email already in use by another patient.");
        }

        Patient patient = new Patient();
        patient.setFirstName(firstName);
        patient.setLastName(lastName != null ? lastName : "");
        patient.setContactNumber(phone);
        patient.setGender(gender);
        patient.setAge(age);
        if (email != null && !email.isBlank()) {
            patient.setEmail(email);
        }
        patient.setPassword(passwordEncoder.encode(UUID.randomUUID().toString()));
        Patient saved = patientRepository.save(patient);
        
        // Notify receptionist of quick-registration
        if (receptionistId != null) {
            notificationService.notify(receptionistId,
                    "New patient registered: " + firstName + " " + (lastName != null ? lastName : "") + 
                    " (ID: " + saved.getId() + ") — ready to book appointments.");
        }
        
        return saved;
    }

    // ==================== PROFILE NOTIFICATIONS ====================

    public void notifyReceptionistsOfProfileChange(Doctor doctor) {
        // If doctor is managed by a hospital (has hospitalId), notify all receptionists for that hospital
        if (doctor.getHospitalId() != null && !doctor.getHospitalId().isBlank()) {
            List<Receptionist> receptionists = receptionistRepository.findByHospitalId(doctor.getHospitalId());
            
            for (Receptionist receptionist : receptionists) {
                notificationService.notify(receptionist.getId(),
                        "Dr. " + doctor.getFirstName() + " " + doctor.getLastName() + 
                        " updated their profile — specialty: " + 
                        (doctor.getSpecialty() != null ? doctor.getSpecialty() : "updated") + ".");
            }
        }
    }
}
