package com.myapps.healthcare.service;

import com.myapps.healthcare.model.*;
import com.myapps.healthcare.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Sends daily operation summaries to all receptionists at their hospital.
 * Runs once per day at configured time to summarize appointments, patients, and doctor availability.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class DailyReceptionistSummaryService {

    private final AppointmentRepository appointmentRepository;
    private final PatientRepository patientRepository;
    private final DoctorRepository doctorRepository;
    private final ReceptionistRepository receptionistRepository;
    private final NotificationService notificationService;
    private final DoctorLeaveRepository leaveRepository;

    /**
     * Runs daily at 9:00 PM (21:00) to send daily summaries to all receptionists.
     * Cron: second minute hour day month dayOfWeek
     * - 0 0 21 * * * means: 9 PM every day
     */
    @Scheduled(cron = "0 0 21 * * *", zone = "Asia/Kolkata")
    public void sendDailySummariesToReceptionists() {
        log.info("Starting daily summary generation for all hospitals...");
        
        try {
            // Get all hospitals (via unique hospitalIds from receptionists)
            List<Receptionist> allReceptionists = (List<Receptionist>) receptionistRepository.findAll();
            Set<String> hospitalIds = allReceptionists.stream()
                .filter(r -> r.getHospitalId() != null && !r.getHospitalId().isBlank())
                .map(Receptionist::getHospitalId)
                .collect(Collectors.toSet());

            LocalDate today = LocalDate.now();

            // Generate summary for each hospital
            for (String hospitalId : hospitalIds) {
                try {
                    generateAndSendSummaryForHospital(hospitalId, today);
                } catch (Exception e) {
                    log.error("Error generating summary for hospital {}: {}", hospitalId, e.getMessage(), e);
                }
            }

            log.info("Daily summary generation completed for {} hospitals", hospitalIds.size());
        } catch (Exception e) {
            log.error("Error in daily summary generation: {}", e.getMessage(), e);
        }
    }

    /**
     * Generate metrics for a specific hospital and send to all its receptionists.
     */
    private void generateAndSendSummaryForHospital(String hospitalId, LocalDate date) {
        // Get all receptionists for this hospital
        List<Receptionist> receptionists = receptionistRepository.findByHospitalId(hospitalId);
        if (receptionists.isEmpty()) {
            return;
        }

        // Get all doctors at this hospital
        List<Doctor> doctors = doctorRepository.findByHospitalId(hospitalId);
        if (doctors.isEmpty()) {
            return;
        }

        // Extract doctor IDs
        Set<String> doctorIds = doctors.stream()
            .map(Doctor::getId)
            .collect(Collectors.toSet());

        // Calculate metrics for today
        Map<String, Object> metrics = calculateDailyMetrics(doctorIds, date);

        // Build summary message
        String summaryMessage = buildSummaryMessage(hospitalId, metrics);

        // Send to all receptionists
        for (Receptionist receptionist : receptionists) {
            try {
                notificationService.notify(receptionist.getId(), summaryMessage);
                log.debug("Daily summary sent to receptionist {} in hospital {}", receptionist.getEmail(), hospitalId);
            } catch (Exception e) {
                log.error("Failed to send summary to receptionist {}: {}", receptionist.getEmail(), e.getMessage());
            }
        }
    }

    /**
     * Calculate daily metrics for the given doctors on the given date.
     */
    private Map<String, Object> calculateDailyMetrics(Set<String> doctorIds, LocalDate date) {
        Map<String, Object> metrics = new LinkedHashMap<>();

        try {
            // Appointments today
            List<Appointment> appointmentsToday = appointmentRepository.findAll().stream()
                .filter(a -> a.getAppointmentDate().equals(date) && doctorIds.contains(a.getDoctorId()))
                .collect(Collectors.toList());

            long completedCount = appointmentsToday.stream()
                .filter(a -> "COMPLETED".equals(a.getStatus()))
                .count();

            long confirmedCount = appointmentsToday.stream()
                .filter(a -> "CONFIRMED".equals(a.getStatus()))
                .count();

            long pendingCount = appointmentsToday.stream()
                .filter(a -> "PENDING".equals(a.getStatus()))
                .count();

            long cancelledCount = appointmentsToday.stream()
                .filter(a -> "CANCELLED".equals(a.getStatus()))
                .count();

            metrics.put("totalAppointments", appointmentsToday.size());
            metrics.put("completedAppointments", completedCount);
            metrics.put("confirmedAppointments", confirmedCount);
            metrics.put("pendingAppointments", pendingCount);
            metrics.put("cancelledAppointments", cancelledCount);

            // New patients today
            List<Patient> newPatientsToday = patientRepository.findAll().stream()
                .filter(p -> p.getCreatedAt() != null && 
                        p.getCreatedAt().toLocalDate().equals(date))
                .collect(Collectors.toList());
            metrics.put("newPatients", newPatientsToday.size());

            // Doctor availability today
            List<Doctor> doctorsToday = doctorRepository.findAllById(doctorIds);
            long availableDoctorsCount = doctorsToday.stream()
                .filter(d -> d.isAvailable() && !d.isDeleted())
                .count();

            long checkedInCount = doctorsToday.stream()
                .filter(Doctor::isCheckedIn)
                .count();

            long onLeaveCount = leaveRepository.findAll().stream()
                .filter(l -> l.getLeaveDate().equals(date) && 
                        doctorIds.contains(l.getDoctorId()))
                .count();

            metrics.put("totalDoctors", doctorsToday.size());
            metrics.put("availableDoctors", availableDoctorsCount);
            metrics.put("checkedInDoctors", checkedInCount);
            metrics.put("doctorsOnLeave", onLeaveCount);

            // Average wait time (rough estimate based on appointment count)
            int avgWaitTime = appointmentsToday.isEmpty() ? 0 : 
                (completedCount > 0) ? Math.max(10, (int)(480 / completedCount)) : 0; // 480 = 8 hours in minutes
            metrics.put("avgWaitTimeMinutes", avgWaitTime);

        } catch (Exception e) {
            log.error("Error calculating metrics: {}", e.getMessage());
        }

        return metrics;
    }

    /**
     * Build a formatted daily summary message.
     */
    private String buildSummaryMessage(String hospitalId, Map<String, Object> metrics) {
        StringBuilder sb = new StringBuilder();
        sb.append("📊 Daily Operations Summary\n");
        sb.append("─────────────────────────────\n\n");

        sb.append("📅 Appointments:\n");
        sb.append("  ✓ Completed: ").append(metrics.get("completedAppointments")).append("\n");
        sb.append("  ⏳ Pending: ").append(metrics.get("pendingAppointments")).append("\n");
        sb.append("  ✅ Confirmed: ").append(metrics.get("confirmedAppointments")).append("\n");
        sb.append("  ❌ Cancelled: ").append(metrics.get("cancelledAppointments")).append("\n");
        sb.append("  Total: ").append(metrics.get("totalAppointments")).append("\n\n");

        sb.append("👨‍⚕️ Doctors:\n");
        sb.append("  Available: ").append(metrics.get("availableDoctors")).append("/")
            .append(metrics.get("totalDoctors")).append("\n");
        sb.append("  Checked-in: ").append(metrics.get("checkedInDoctors")).append("\n");
        sb.append("  On Leave: ").append(metrics.get("doctorsOnLeave")).append("\n\n");

        sb.append("👥 Patients:\n");
        sb.append("  New Registrations: ").append(metrics.get("newPatients")).append("\n\n");

        sb.append("⏱️ Metrics:\n");
        sb.append("  Avg Wait Time: ").append(metrics.get("avgWaitTimeMinutes")).append(" mins\n");

        return sb.toString();
    }
}
