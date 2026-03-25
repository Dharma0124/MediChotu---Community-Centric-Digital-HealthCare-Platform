package com.myapps.healthcare.service;

import com.myapps.healthcare.common.InvalidOperationException;
import com.myapps.healthcare.common.ResourceNotFoundException;
import com.myapps.healthcare.common.UnauthorizedException;
import com.myapps.healthcare.model.*;
import com.myapps.healthcare.repository.AppointmentRepository;
import com.myapps.healthcare.repository.DoctorRepository;
import com.myapps.healthcare.repository.PatientRepository;
import com.myapps.healthcare.repository.ReceptionistRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;

/**
 * Core appointment operations (book, cancel, reschedule, confirm, complete).
 *
 * Issue #2:  @Transactional on multi-write ops (save appointment + send notification).
 * Issue #3:  DuplicateKeyException caught for double-booking race condition — relies on
 *            the compound unique index {doctorId, appointmentDate, appointmentTime, status}
 *            on the appointments collection.
 * Issue #19: Proper service layer instead of inline business logic in controllers.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class AppointmentService {

    private final AppointmentRepository appointmentRepository;
    private final DoctorRepository doctorRepository;
    private final PatientRepository patientRepository;
    private final ReceptionistRepository receptionistRepository;
    private final NotificationService notificationService;
    private final SlotService slotService;
    private final EmailService emailService;
    private final ReminderJobService reminderJobService;

    @Transactional
    public Appointment book(String doctorId, String patientId,
                            LocalDate appointmentDate, String appointmentTime,
                            BookingSource bookingSource,
                            String symptoms, String allergies, String preExistingConditions) {

        Doctor doctor = doctorRepository.findById(doctorId)
                .orElseThrow(() -> new ResourceNotFoundException("Doctor not found"));
        Patient patient = patientRepository.findById(patientId)
                .orElseThrow(() -> new ResourceNotFoundException("Patient not found"));

        BookingSource source = bookingSource != null ? bookingSource : BookingSource.ONLINE;

        SlotService.SlotValidationResult validation = slotService.validateSlot(
                doctorId, appointmentDate, appointmentTime, source);
        if (!validation.isValid()) {
            throw new InvalidOperationException(validation.getError());
        }

        String bookingId = slotService.generateBookingId();
        Appointment appointment = new Appointment();
        appointment.setDoctorId(doctor.getId());
        appointment.setDoctorName(doctor.getFirstName() + " " + doctor.getLastName());
        appointment.setPatientId(patient.getId());
        appointment.setPatientName(patient.getFirstName() + " " + patient.getLastName());
        appointment.setAppointmentDate(appointmentDate);
        appointment.setAppointmentTime(appointmentTime);
        appointment.setStatus(AppointmentStatus.PENDING);
        appointment.setBookingId(bookingId);
        appointment.setBookingSource(source);
        if (symptoms != null) appointment.setSymptoms(symptoms);
        if (allergies != null) appointment.setAllergies(allergies);
        if (preExistingConditions != null) appointment.setPreExistingConditions(preExistingConditions);

        Appointment saved;
        try {
            saved = appointmentRepository.save(appointment);
        } catch (DuplicateKeyException ex) {
            // Issue #3: race condition — two concurrent bookings for same slot
            log.warn("Double-booking prevented for doctor {} at {} on {}", doctorId, appointmentTime, appointmentDate);
            throw new InvalidOperationException("This slot was just booked by another patient. Please choose a different time.");
        }

        log.info("Appointment booked: {} (bookingId: {})", saved.getId(), bookingId);

        reminderJobService.upsertAppointmentReminder(saved);

        notificationService.notify(doctor.getId(),
                "New appointment request from " + patient.getFirstName() + " " +
                        patient.getLastName() + " on " + appointmentDate + " at " +
                        appointmentTime + " (Booking: " + bookingId + ")");

        if (patient.getEmail() != null && !patient.getEmail().isBlank()) {
            emailService.sendAppointmentBookedEmail(
                patient.getEmail(),
                patient.getFirstName() + " " + patient.getLastName(),
                doctor.getFirstName() + " " + doctor.getLastName(),
                String.valueOf(appointmentDate),
                appointmentTime,
                bookingId
            );
        }

        return saved;
    }

    @Transactional
    public Appointment cancel(String appointmentId, String requestingPatientId) {
        Appointment appointment = appointmentRepository.findById(appointmentId)
                .orElseThrow(() -> new ResourceNotFoundException("Appointment not found"));

        if (!appointment.getPatientId().equals(requestingPatientId)) {
            throw new UnauthorizedException("You are not authorized to cancel this appointment");
        }
        if (appointment.getStatus() == AppointmentStatus.CANCELLED) {
            throw new InvalidOperationException("This appointment is already cancelled");
        }
        if (appointment.getStatus() == AppointmentStatus.COMPLETED) {
            throw new InvalidOperationException("Cannot cancel a completed appointment");
        }

        appointment.setStatus(AppointmentStatus.CANCELLED);
        Appointment updated = appointmentRepository.save(appointment);
        reminderJobService.cancelAppointmentReminder(appointment.getId(), "Appointment cancelled by patient");

        String bookingRef = appointment.getBookingId() != null ? " (Booking: " + appointment.getBookingId() + ")" : "";
        notificationService.notify(appointment.getPatientId(),
                "Your appointment with Dr. " + appointment.getDoctorName() +
                        " on " + appointment.getAppointmentDate() + " has been cancelled." + bookingRef);
        notificationService.notify(appointment.getDoctorId(),
                "Appointment cancelled for " + appointment.getPatientName() +
                        " on " + appointment.getAppointmentDate() + " at " +
                        appointment.getAppointmentTime() + "." + bookingRef);

        patientRepository.findById(appointment.getPatientId()).ifPresent(patient -> {
            if (patient.getEmail() != null && !patient.getEmail().isBlank()) {
                emailService.sendAppointmentCancellationEmail(
                        patient.getEmail(),
                        appointment.getPatientName(),
                        appointment.getDoctorName(),
                        String.valueOf(appointment.getAppointmentDate()),
                        appointment.getAppointmentTime(),
                        appointment.getBookingId()
                );
            }
        });

        doctorRepository.findById(appointment.getDoctorId()).ifPresent(doctor -> {
            if (doctor.getEmail() != null && !doctor.getEmail().isBlank()) {
                emailService.sendAppointmentCancellationEmail(
                        doctor.getEmail(),
                        doctor.getFirstName() + " " + doctor.getLastName(),
                        appointment.getDoctorName(),
                        String.valueOf(appointment.getAppointmentDate()),
                        appointment.getAppointmentTime(),
                        appointment.getBookingId()
                );
            }
        });
        
        // Notify receptionists if doctor is hospital-based
        doctorRepository.findById(appointment.getDoctorId()).ifPresent(doctor -> {
            if (doctor.getHospitalId() != null) {
                var receptionists = receptionistRepository.findByHospitalId(doctor.getHospitalId());
                for (Receptionist receptionist : receptionists) {
                    notificationService.notify(receptionist.getId(),
                            "Appointment cancelled: " + appointment.getPatientName() + " with Dr. " + 
                            appointment.getDoctorName() + " on " + appointment.getAppointmentDate() + 
                            " at " + appointment.getAppointmentTime() + bookingRef);

                    if (receptionist.getEmail() != null && !receptionist.getEmail().isBlank()) {
                        emailService.sendReceptionistCriticalAlertEmail(
                                receptionist.getEmail(),
                                receptionist.getFirstName() + " " + receptionist.getLastName(),
                                "Appointment cancelled",
                                "Patient: " + appointment.getPatientName() + "\nDoctor: Dr. " + appointment.getDoctorName() +
                                        "\nDate: " + appointment.getAppointmentDate() +
                                        "\nTime: " + appointment.getAppointmentTime() +
                                        "\nBooking: " + (appointment.getBookingId() != null ? appointment.getBookingId() : "N/A")
                        );
                    }
                }
            }
        });

        return updated;
    }

    @Transactional
    public Appointment reschedule(String appointmentId, String requestingPatientId,
                                   LocalDate newDate, String newTime) {
        Appointment oldAppointment = appointmentRepository.findById(appointmentId)
                .orElseThrow(() -> new ResourceNotFoundException("Appointment not found"));

        if (!oldAppointment.getPatientId().equals(requestingPatientId)) {
            throw new UnauthorizedException("You are not authorized to reschedule this appointment");
        }
        if (oldAppointment.getStatus() != AppointmentStatus.PENDING &&
                oldAppointment.getStatus() != AppointmentStatus.CONFIRMED) {
            throw new InvalidOperationException("Only pending or confirmed appointments can be rescheduled");
        }

        SlotService.SlotValidationResult validation = slotService.validateSlot(
                oldAppointment.getDoctorId(), newDate, newTime, oldAppointment.getBookingSource());
        if (!validation.isValid()) {
            throw new InvalidOperationException(validation.getError());
        }

        oldAppointment.setStatus(AppointmentStatus.RESCHEDULED);
        appointmentRepository.save(oldAppointment);
        reminderJobService.cancelAppointmentReminder(oldAppointment.getId(), "Appointment rescheduled");

        String newBookingId = slotService.generateBookingId();
        Appointment newAppointment = new Appointment();
        newAppointment.setDoctorId(oldAppointment.getDoctorId());
        newAppointment.setDoctorName(oldAppointment.getDoctorName());
        newAppointment.setPatientId(oldAppointment.getPatientId());
        newAppointment.setPatientName(oldAppointment.getPatientName());
        newAppointment.setAppointmentDate(newDate);
        newAppointment.setAppointmentTime(newTime);
        newAppointment.setStatus(AppointmentStatus.PENDING);
        newAppointment.setBookingId(newBookingId);
        newAppointment.setBookingSource(oldAppointment.getBookingSource());
        newAppointment.setRescheduledFrom(oldAppointment.getId());
        newAppointment.setSymptoms(oldAppointment.getSymptoms());
        newAppointment.setAllergies(oldAppointment.getAllergies());
        newAppointment.setPreExistingConditions(oldAppointment.getPreExistingConditions());
        newAppointment.setVisitPriority(oldAppointment.getVisitPriority());

        Appointment saved;
        try {
            saved = appointmentRepository.save(newAppointment);
        } catch (DuplicateKeyException ex) {
            log.warn("Double-booking prevented on reschedule for doctor {} at {} on {}",
                    oldAppointment.getDoctorId(), newTime, newDate);
            throw new InvalidOperationException("This slot was just booked by another patient. Please choose a different time.");
        }

        log.info("Appointment rescheduled: {} -> {} (bookingId: {})", appointmentId, saved.getId(), newBookingId);

        reminderJobService.upsertAppointmentReminder(saved);

        notificationService.notify(oldAppointment.getPatientId(),
                "Your appointment with Dr. " + oldAppointment.getDoctorName() +
                        " has been rescheduled to " + newDate + " at " + newTime +
                        ". New Booking: " + newBookingId);
        notificationService.notify(oldAppointment.getDoctorId(),
                "Appointment rescheduled by " + oldAppointment.getPatientName() +
                        " from " + oldAppointment.getAppointmentDate() + " " + oldAppointment.getAppointmentTime() +
                        " to " + newDate + " " + newTime + ". Booking: " + newBookingId);

        patientRepository.findById(oldAppointment.getPatientId()).ifPresent(patient -> {
            if (patient.getEmail() != null && !patient.getEmail().isBlank()) {
                emailService.sendAppointmentRescheduledEmail(
                        patient.getEmail(),
                        oldAppointment.getPatientName(),
                        oldAppointment.getDoctorName(),
                        String.valueOf(oldAppointment.getAppointmentDate()),
                        oldAppointment.getAppointmentTime(),
                        String.valueOf(newDate),
                        newTime,
                        newBookingId
                );
            }
        });

        doctorRepository.findById(oldAppointment.getDoctorId()).ifPresent(doctor -> {
            if (doctor.getEmail() != null && !doctor.getEmail().isBlank()) {
                emailService.sendAppointmentRescheduledEmail(
                        doctor.getEmail(),
                        doctor.getFirstName() + " " + doctor.getLastName(),
                        oldAppointment.getDoctorName(),
                        String.valueOf(oldAppointment.getAppointmentDate()),
                        oldAppointment.getAppointmentTime(),
                        String.valueOf(newDate),
                        newTime,
                        newBookingId
                );
            }
        });
        
        // Notify receptionists if doctor is hospital-based
        doctorRepository.findById(oldAppointment.getDoctorId()).ifPresent(doctor -> {
            if (doctor.getHospitalId() != null) {
                var receptionists = receptionistRepository.findByHospitalId(doctor.getHospitalId());
                for (Receptionist receptionist : receptionists) {
                    notificationService.notify(receptionist.getId(),
                            "Appointment rescheduled: " + oldAppointment.getPatientName() + " with Dr. " + 
                            oldAppointment.getDoctorName() + " from " + oldAppointment.getAppointmentDate() + 
                            " " + oldAppointment.getAppointmentTime() + " to " + newDate + " " + newTime);

                    if (receptionist.getEmail() != null && !receptionist.getEmail().isBlank()) {
                        emailService.sendReceptionistCriticalAlertEmail(
                                receptionist.getEmail(),
                                receptionist.getFirstName() + " " + receptionist.getLastName(),
                                "Appointment rescheduled",
                                "Patient: " + oldAppointment.getPatientName() +
                                        "\nDoctor: Dr. " + oldAppointment.getDoctorName() +
                                        "\nPrevious: " + oldAppointment.getAppointmentDate() + " " + oldAppointment.getAppointmentTime() +
                                        "\nUpdated: " + newDate + " " + newTime +
                                        "\nNew booking: " + newBookingId
                        );
                    }
                }
            }
        });

        return saved;
    }

    @Transactional
    public Appointment confirm(String appointmentId, String doctorId) {
        Appointment appointment = appointmentRepository.findById(appointmentId)
                .orElseThrow(() -> new ResourceNotFoundException("Appointment not found"));

        if (!appointment.getDoctorId().equals(doctorId)) {
            throw new UnauthorizedException("Only the assigned doctor can confirm this appointment");
        }
        if (appointment.getStatus() != AppointmentStatus.PENDING) {
            throw new InvalidOperationException("Only pending appointments can be confirmed");
        }

        appointment.setStatus(AppointmentStatus.CONFIRMED);
        Appointment updated = appointmentRepository.save(appointment);
        reminderJobService.upsertAppointmentReminder(updated);

        String bookingRef = appointment.getBookingId() != null ? " (Booking: " + appointment.getBookingId() + ")" : "";
        notificationService.notify(appointment.getPatientId(),
                "Your appointment with Dr. " + appointment.getDoctorName() +
                        " on " + appointment.getAppointmentDate() + " at " +
                        appointment.getAppointmentTime() + " has been confirmed." + bookingRef);

        // Send confirmation email to patient
        patientRepository.findById(appointment.getPatientId()).ifPresent(patient -> {
            if (patient.getEmail() != null && !patient.getEmail().isBlank()) {
                emailService.sendAppointmentConfirmationEmail(
                        patient.getEmail(),
                        appointment.getPatientName(),
                        appointment.getDoctorName(),
                        String.valueOf(appointment.getAppointmentDate()),
                        appointment.getAppointmentTime(),
                        appointment.getBookingId()
                );
            }
        });

        return updated;
    }

    @Transactional
    public Appointment complete(String appointmentId, String doctorId,
                                 String consultationSummary, java.time.LocalDate followUpDate) {
        Appointment appointment = appointmentRepository.findById(appointmentId)
                .orElseThrow(() -> new ResourceNotFoundException("Appointment not found"));

        if (!appointment.getDoctorId().equals(doctorId)) {
            throw new UnauthorizedException("Only the assigned doctor can complete this appointment");
        }
        if (appointment.getStatus() != AppointmentStatus.CONFIRMED) {
            throw new InvalidOperationException("Only confirmed appointments can be marked as complete");
        }

        appointment.setStatus(AppointmentStatus.COMPLETED);
        if (consultationSummary != null && !consultationSummary.isBlank()) {
            appointment.setConsultationSummary(consultationSummary);
        }
        if (followUpDate != null) {
            appointment.setFollowUpDate(followUpDate);
        }

        Appointment updated = appointmentRepository.save(appointment);
        reminderJobService.cancelAppointmentReminder(appointment.getId(), "Appointment marked completed");

        String followUpMsg = appointment.getFollowUpDate() != null
                ? " Follow-up recommended on " + appointment.getFollowUpDate() + "."
                : "";
        notificationService.notify(appointment.getPatientId(),
                "Your appointment with Dr. " + appointment.getDoctorName() +
                        " on " + appointment.getAppointmentDate() + " has been completed." +
                        followUpMsg + " We'd love to hear your feedback!");

        return updated;
    }
}
