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
    private final NotificationService notificationService;
    private final SlotService slotService;
    private final PasswordEncoder passwordEncoder;

    // ==================== CHECK-IN / CHECK-OUT ====================

    public Map<String, Object> checkIn(Doctor doctor) {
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

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("message", "Dr. " + doctor.getFirstName() + " " + doctor.getLastName() + " checked in.");
        response.put("checkedIn", true);
        response.put("checkedInAt", doctor.getCheckedInAt());
        response.put("autoOfflineTime", doctor.getAutoOfflineTime());
        return response;
    }

    public Map<String, Object> checkOut(Doctor doctor) {
        if (!doctor.isCheckedIn()) {
            throw new InvalidOperationException("Not currently checked in.");
        }
        doctor.setCheckedIn(false);
        doctor.setCheckedInAt(null);
        doctor.setAutoOfflineTime(null);
        doctorRepository.save(doctor);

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
        leaveRepository.save(leave);

        cancelAppointmentsForLeave(doctor, leaveDate);
        return leave;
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
    public void cancelAppointmentsForLeave(Doctor doctor, LocalDate leaveDate) {
        List<Appointment> appointments = appointmentRepository
                .findByDoctorIdAndAppointmentDate(doctor.getId(), leaveDate);

        for (Appointment apt : appointments) {
            if (apt.getStatus() == AppointmentStatus.PENDING || apt.getStatus() == AppointmentStatus.CONFIRMED) {
                apt.setStatus(AppointmentStatus.CANCELLED);
                appointmentRepository.save(apt);

                String bookingRef = apt.getBookingId() != null ? " (" + apt.getBookingId() + ")" : "";
                notificationService.notify(apt.getPatientId(),
                        "Your appointment" + bookingRef +
                                " with Dr. " + doctor.getFirstName() + " " + doctor.getLastName() +
                                " on " + leaveDate + " has been cancelled (doctor on leave). Please reschedule.");
            }
        }
    }

    // ==================== WALK-IN BOOKING ====================

    @Transactional
    public Appointment bookWalkIn(Doctor doctor, String patientPhone, String patientEmail,
                                   LocalDate appointmentDate, String appointmentTime,
                                   String symptoms, String allergies,
                                   String preExistingConditions, VisitPriority visitPriority) {
        Patient patient = resolvePatient(patientPhone, patientEmail);
        if (patient == null) {
            throw new ResourceNotFoundException("Patient not found. Register them first using quick-register.");
        }

        SlotService.SlotValidationResult validation = slotService.validateSlot(
                doctor.getId(), appointmentDate, appointmentTime, BookingSource.WALK_IN);
        if (!validation.isValid()) {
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

        notificationService.notify(patient.getId(),
                "Walk-in appointment (" + saved.getBookingId() + ") booked with Dr. " +
                        doctor.getFirstName() + " " + doctor.getLastName() +
                        " on " + appointmentDate + " at " + appointmentTime);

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
                                  String email, String gender, int age) {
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
        return patientRepository.save(patient);
    }
}
