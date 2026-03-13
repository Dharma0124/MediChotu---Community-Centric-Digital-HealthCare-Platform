package com.myapps.healthcare.service;

import com.myapps.healthcare.model.Appointment;
import com.myapps.healthcare.model.AppointmentStatus;
import com.myapps.healthcare.model.Doctor;
import com.myapps.healthcare.model.Patient;
import com.myapps.healthcare.repository.AppointmentRepository;
import com.myapps.healthcare.repository.DoctorRepository;
import com.myapps.healthcare.repository.PatientRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Scheduled tasks for sending email notifications:
 * 1. Doctor Daily Schedule — sent every morning at 7 AM
 * 2. Patient Appointment Reminder — sent every evening at 8 PM (for next day's appointments)
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class ScheduledEmailService {

    private final AppointmentRepository appointmentRepository;
    private final DoctorRepository doctorRepository;
    private final PatientRepository patientRepository;
    private final EmailService emailService;

    private static final ZoneId IST = ZoneId.of("Asia/Kolkata");

    /**
     * CRON JOB 1: Send Doctor Daily Schedule Email
     * Runs every day at 7:00 AM (configurable via application.properties)
     * 
     * Finds all PENDING + CONFIRMED appointments for today,
     * groups them by doctor, and sends each doctor a summary email.
     */
    @Scheduled(cron = "${medichotu.schedule.doctor-daily-cron}")
    public void sendDoctorDailySchedule() {
        LocalDate today = LocalDate.now(IST);
        log.info("📧 [SCHEDULER] Running Doctor Daily Schedule email for date: {}", today);

        // Get all appointments for today that are active (PENDING or CONFIRMED)
        List<Appointment> todayAppointments = appointmentRepository.findByAppointmentDate(today)
                .stream()
                .filter(a -> a.getStatus() == AppointmentStatus.PENDING || a.getStatus() == AppointmentStatus.CONFIRMED)
                .sorted(Comparator.comparing(Appointment::getAppointmentTime))
                .collect(Collectors.toList());

        if (todayAppointments.isEmpty()) {
            log.info("📧 [SCHEDULER] No appointments today. Skipping doctor emails.");
            return;
        }

        // Group appointments by doctorId
        Map<String, List<Appointment>> byDoctor = todayAppointments.stream()
                .collect(Collectors.groupingBy(Appointment::getDoctorId));

        // Batch-fetch all needed doctors in ONE query (fixes N+1)
        List<Doctor> doctorList = doctorRepository.findAllById(byDoctor.keySet());
        Map<String, Doctor> doctorMap = doctorList.stream()
                .collect(Collectors.toMap(Doctor::getId, Function.identity()));

        int emailsSent = 0;
        for (Map.Entry<String, List<Appointment>> entry : byDoctor.entrySet()) {
            String doctorId = entry.getKey();
            List<Appointment> doctorAppts = entry.getValue();

            Doctor doctor = doctorMap.get(doctorId);
            if (doctor == null) {
                log.warn("📧 [SCHEDULER] Doctor not found: {}", doctorId);
                continue;
            }

            if (doctor.getEmail() == null || doctor.getEmail().isBlank()) {
                log.warn("📧 [SCHEDULER] Doctor {} has no email. Skipping.", doctorId);
                continue;
            }

            // Build HTML table rows for each appointment
            StringBuilder tableRows = new StringBuilder();
            for (Appointment appt : doctorAppts) {
                String statusColor = appt.getStatus() == AppointmentStatus.CONFIRMED 
                    ? "#16a34a" : "#f59e0b";
                String statusBg = appt.getStatus() == AppointmentStatus.CONFIRMED 
                    ? "#ecfdf5" : "#fffbeb";

                tableRows.append(String.format("""
                    <tr style="border-bottom: 1px solid #f1f5f9;">
                        <td style="padding: 10px 12px; font-weight: 500;">%s</td>
                        <td style="padding: 10px 12px;">%s</td>
                        <td style="padding: 10px 12px;">
                            <span style="background: %s; color: %s; padding: 2px 8px; border-radius: 4px; font-size: 11px; font-weight: 600;">
                                %s
                            </span>
                        </td>
                    </tr>
                """, appt.getAppointmentTime(), 
                     appt.getPatientName() != null ? appt.getPatientName() : "Patient",
                     statusBg, statusColor,
                     appt.getStatus().name()));
            }

            String doctorName = doctor.getFirstName() + " " + doctor.getLastName();
            emailService.sendDoctorDailyScheduleEmail(
                    doctor.getEmail(),
                    doctorName,
                    today.toString(),
                    tableRows.toString(),
                    doctorAppts.size()
            );
            emailsSent++;
        }

        log.info("📧 [SCHEDULER] Doctor Daily Schedule — {} emails sent.", emailsSent);
    }

    /**
     * CRON JOB 2: Send Patient Appointment Reminder
     * Runs every day at 8:00 PM (configurable via application.properties)
     * 
     * Finds all PENDING + CONFIRMED appointments for TOMORROW,
     * and sends each patient a reminder email.
     */
    @Scheduled(cron = "${medichotu.schedule.patient-reminder-cron}")
    public void sendPatientReminders() {
        LocalDate tomorrow = LocalDate.now(IST).plusDays(1);
        log.info("📧 [SCHEDULER] Running Patient Reminder emails for date: {}", tomorrow);

        // Get all active appointments for tomorrow
        List<Appointment> tomorrowAppointments = appointmentRepository.findByAppointmentDate(tomorrow)
                .stream()
                .filter(a -> a.getStatus() == AppointmentStatus.PENDING || a.getStatus() == AppointmentStatus.CONFIRMED)
                .collect(Collectors.toList());

        if (tomorrowAppointments.isEmpty()) {
            log.info("📧 [SCHEDULER] No appointments tomorrow. Skipping patient reminders.");
            return;
        }

        // Batch-fetch all needed patients in ONE query (fixes N+1)
        Set<String> patientIds = tomorrowAppointments.stream()
                .map(Appointment::getPatientId)
                .collect(Collectors.toSet());
        Map<String, Patient> patientMap = patientRepository.findAllById(patientIds).stream()
                .collect(Collectors.toMap(Patient::getId, Function.identity()));

        int emailsSent = 0;
        for (Appointment appt : tomorrowAppointments) {
            Patient patient = patientMap.get(appt.getPatientId());
            if (patient == null) {
                log.warn("📧 [SCHEDULER] Patient not found: {}", appt.getPatientId());
                continue;
            }

            if (patient.getEmail() == null || patient.getEmail().isBlank()) {
                log.warn("📧 [SCHEDULER] Patient {} has no email. Skipping.", appt.getPatientId());
                continue;
            }

            String patientName = patient.getFirstName() + " " + patient.getLastName();
            String doctorName = appt.getDoctorName() != null ? appt.getDoctorName() : "your doctor";

            emailService.sendPatientReminderEmail(
                    patient.getEmail(),
                    patientName,
                    doctorName,
                    tomorrow.toString(),
                    appt.getAppointmentTime()
            );
            emailsSent++;
        }

        log.info("📧 [SCHEDULER] Patient Reminders — {} emails sent.", emailsSent);
    }

    /**
     * CRON JOB 3: Send Follow-Up Reminder Emails
     * Runs every day at 9:00 AM.
     * 
     * Finds all COMPLETED appointments where followUpDate = tomorrow,
     * and sends a reminder email to the patient.
     */
    @Scheduled(cron = "${medichotu.schedule.followup-reminder-cron}")
    public void sendFollowUpReminders() {
        LocalDate tomorrow = LocalDate.now(IST).plusDays(1);
        log.info("📧 [SCHEDULER] Running Follow-Up Reminder emails for follow-up date: {}", tomorrow);

        List<Appointment> followUpAppts = appointmentRepository.findByFollowUpDateAndStatus(
                tomorrow, AppointmentStatus.COMPLETED);

        if (followUpAppts.isEmpty()) {
            log.info("📧 [SCHEDULER] No follow-up reminders for tomorrow. Skipping.");
            return;
        }

        // Batch-fetch patients
        Set<String> patientIds = followUpAppts.stream()
                .map(Appointment::getPatientId)
                .collect(Collectors.toSet());
        Map<String, Patient> patientMap = patientRepository.findAllById(patientIds).stream()
                .collect(Collectors.toMap(Patient::getId, Function.identity()));

        int emailsSent = 0;
        for (Appointment appt : followUpAppts) {
            Patient patient = patientMap.get(appt.getPatientId());
            if (patient == null || patient.getEmail() == null || patient.getEmail().isBlank()) continue;

            String patientName = patient.getFirstName() + " " + patient.getLastName();
            String doctorName = appt.getDoctorName() != null ? appt.getDoctorName() : "your doctor";

            emailService.sendFollowUpReminderEmail(
                    patient.getEmail(),
                    patientName,
                    doctorName,
                    tomorrow.toString()
            );
            emailsSent++;
        }

        log.info("📧 [SCHEDULER] Follow-Up Reminders — {} emails sent.", emailsSent);
    }

    /**
     * CRON JOB 4: Auto-offline doctors past their schedule end time.
     * Runs every 15 minutes. Checks all checked-in doctors with an autoOfflineTime,
     * and sets them to offline if current time has passed that time.
     */
    @Scheduled(fixedRate = 900000) // every 15 minutes
    public void autoOfflineDoctors() {
        List<Doctor> checkedInDoctors = doctorRepository.findByCheckedInTrueAndAutoOfflineTimeIsNotNull();
        if (checkedInDoctors.isEmpty()) return;

        LocalTime now = LocalTime.now(IST);
        DateTimeFormatter fmt = DateTimeFormatter.ofPattern("HH:mm");
        int count = 0;

        for (Doctor doctor : checkedInDoctors) {
            try {
                LocalTime offlineTime = LocalTime.parse(doctor.getAutoOfflineTime(), fmt);

                // Midnight-crossing fix: if offlineTime is in the early morning (before 06:00),
                // the schedule likely crosses midnight (e.g., shift ended at 01:00).
                // In that case, auto-offline only if current time is also in that early window.
                boolean shouldOffline;
                if (offlineTime.isBefore(LocalTime.of(6, 0))) {
                    // Past-midnight schedule: offline if now is between offlineTime and 06:00
                    shouldOffline = now.isAfter(offlineTime) && now.isBefore(LocalTime.of(6, 0));
                } else {
                    // Normal schedule: offline if current time has passed the end time
                    shouldOffline = now.isAfter(offlineTime);
                }

                if (shouldOffline) {
                    doctor.setCheckedIn(false);
                    doctor.setCheckedInAt(null);
                    doctor.setAutoOfflineTime(null);
                    doctorRepository.save(doctor);
                    count++;
                    log.info("🔴 [AUTO-OFFLINE] Dr. {} {} auto-checked-out (past {})",
                            doctor.getFirstName(), doctor.getLastName(), offlineTime);
                }
            } catch (Exception e) {
                log.warn("⚠️ [AUTO-OFFLINE] Failed to parse autoOfflineTime for doctor {}: {}",
                        doctor.getId(), e.getMessage());
            }
        }

        if (count > 0) {
            log.info("🔴 [AUTO-OFFLINE] {} doctors auto-checked-out.", count);
        }
    }
}
