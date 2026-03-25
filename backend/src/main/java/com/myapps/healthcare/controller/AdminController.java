package com.myapps.healthcare.controller;

import com.myapps.healthcare.common.ResourceNotFoundException;
import com.myapps.healthcare.model.*;
import com.myapps.healthcare.repository.*;
import com.myapps.healthcare.service.GeocodingService;
import com.myapps.healthcare.service.ReminderJobService;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Admin endpoints for hospital verification and platform statistics.
 * Protected by a simple admin secret key (no separate admin role needed).
 * 
 * Usage: Pass header "X-Admin-Key: <secret>" with every request.
 */
@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
@Slf4j
public class AdminController {

    private final HospitalRepository hospitalRepository;
    private final DoctorRepository doctorRepository;
    private final PatientRepository patientRepository;
    private final ReceptionistRepository receptionistRepository;
    private final AppointmentRepository appointmentRepository;
    private final GeocodingService geocodingService;
    private final ReminderJobService reminderJobService;

    @Value("${medichotu.admin.secret-key:MediChotu-Admin-2026}")
    private String adminSecretKey;

    private void validateAdminKey(String key) {
        if (key == null || !key.equals(adminSecretKey)) {
            throw new com.myapps.healthcare.common.UnauthorizedException("Invalid admin key");
        }
    }

    // ==================== HOSPITAL VERIFICATION ====================

    /**
     * List hospitals filtered by verification status.
     * GET /api/admin/hospitals?status=PENDING
     */
    @GetMapping("/hospitals")
    public ResponseEntity<List<Hospital>> listHospitals(
            @RequestHeader("X-Admin-Key") String adminKey,
            @RequestParam(required = false) VerificationStatus status) {
        validateAdminKey(adminKey);
        if (status != null) {
            return ResponseEntity.ok(hospitalRepository.findByVerificationStatus(status));
        }
        return ResponseEntity.ok(hospitalRepository.findAll());
    }

    /**
     * Verify a hospital (set status to VERIFIED).
     * PUT /api/admin/hospitals/{id}/verify
     */
    @PutMapping("/hospitals/{id}/verify")
    public ResponseEntity<?> verifyHospital(
            @RequestHeader("X-Admin-Key") String adminKey,
            @PathVariable String id,
            @RequestBody(required = false) VerificationRequest request) {
        validateAdminKey(adminKey);

        Hospital hospital = hospitalRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Hospital not found"));

        hospital.setVerificationStatus(VerificationStatus.VERIFIED);
        hospital.setVerifiedAt(LocalDateTime.now());
        hospital.setVerifiedBy("admin");
        if (request != null && request.getNote() != null) {
            hospital.setVerificationNote(request.getNote());
        }
        hospitalRepository.save(hospital);

        return ResponseEntity.ok(Map.of(
                "message", "Hospital '" + hospital.getName() + "' has been verified.",
                "hospital", hospital
        ));
    }

    /**
     * Reject a hospital (set status to REJECTED).
     * PUT /api/admin/hospitals/{id}/reject
     */
    @PutMapping("/hospitals/{id}/reject")
    public ResponseEntity<?> rejectHospital(
            @RequestHeader("X-Admin-Key") String adminKey,
            @PathVariable String id,
            @RequestBody VerificationRequest request) {
        validateAdminKey(adminKey);

        Hospital hospital = hospitalRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Hospital not found"));

        hospital.setVerificationStatus(VerificationStatus.REJECTED);
        hospital.setVerifiedAt(LocalDateTime.now());
        hospital.setVerifiedBy("admin");
        hospital.setVerificationNote(request.getNote());
        hospitalRepository.save(hospital);

        return ResponseEntity.ok(Map.of(
                "message", "Hospital '" + hospital.getName() + "' has been rejected.",
                "hospital", hospital
        ));
    }

    // ==================== PLATFORM STATS ====================

    @GetMapping("/stats")
    public ResponseEntity<?> getPlatformStats(@RequestHeader("X-Admin-Key") String adminKey) {
        validateAdminKey(adminKey);

        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("totalHospitals", hospitalRepository.count());
        stats.put("verifiedHospitals", hospitalRepository.countByVerificationStatus(VerificationStatus.VERIFIED));
        stats.put("pendingHospitals", hospitalRepository.countByVerificationStatus(VerificationStatus.PENDING));
        stats.put("rejectedHospitals", hospitalRepository.countByVerificationStatus(VerificationStatus.REJECTED));
        stats.put("totalDoctors", doctorRepository.count());
        stats.put("individualDoctors", doctorRepository.countByDoctorType(DoctorType.INDIVIDUAL));
        stats.put("hospitalDoctors", doctorRepository.countByDoctorType(DoctorType.HOSPITAL));
        stats.put("liveDoctorsNow", doctorRepository.countByCheckedInTrue());
        stats.put("totalPatients", patientRepository.count());
        stats.put("totalReceptionists", receptionistRepository.count());
        stats.put("totalAppointments", appointmentRepository.count());
        stats.put("todayAppointments", appointmentRepository.countByAppointmentDate(LocalDate.now()));
        stats.put("completedAppointments", appointmentRepository.countByStatus(AppointmentStatus.COMPLETED));
        stats.put("cancelledAppointments", appointmentRepository.countByStatus(AppointmentStatus.CANCELLED));
        return ResponseEntity.ok(stats);
    }

    // ==================== ALL DOCTORS (Read-only) ====================

    @GetMapping("/doctors")
    public ResponseEntity<?> listDoctors(
            @RequestHeader("X-Admin-Key") String adminKey,
            @RequestParam(required = false) String type) {
        validateAdminKey(adminKey);
        if (type != null) {
            DoctorType dt = DoctorType.valueOf(type.toUpperCase());
            return ResponseEntity.ok(doctorRepository.findByDoctorType(dt));
        }
        return ResponseEntity.ok(doctorRepository.findAll());
    }

    // ==================== ALL PATIENTS (Read-only) ====================

    @GetMapping("/patients")
    public ResponseEntity<?> listPatients(@RequestHeader("X-Admin-Key") String adminKey) {
        validateAdminKey(adminKey);
        return ResponseEntity.ok(patientRepository.findAll());
    }

    // ==================== RECENT APPOINTMENTS (Read-only) ====================

    @GetMapping("/appointments/recent")
    public ResponseEntity<?> recentAppointments(@RequestHeader("X-Admin-Key") String adminKey) {
        validateAdminKey(adminKey);
        return ResponseEntity.ok(appointmentRepository.findTop50ByOrderByCreatedAtDesc());
    }

    // ==================== GEOCODE EXISTING RECORDS ====================

    /**
     * Backfill lat/lng for all hospitals and doctors that have address but no coordinates.
     * POST /api/admin/geocode-backfill
     */
    @PostMapping("/geocode-backfill")
    public ResponseEntity<?> geocodeBackfill(@RequestHeader("X-Admin-Key") String adminKey) {
        validateAdminKey(adminKey);
        int hospitalCount = 0, doctorCount = 0, patientCount = 0;

        // Hospitals — only load those needing geocoding
        for (Hospital h : hospitalRepository.findByLatitudeIsNullAndAddressIsNotNull()) {
            if (h.getCity() != null) {
                try {
                    String query = h.getAddress() + ", " + h.getCity()
                            + (h.getState() != null ? ", " + h.getState() : "") + ", India";
                    double[] coords = geocodingService.forwardGeocode(query);
                    if (coords != null) {
                        h.setLatitude(coords[0]); h.setLongitude(coords[1]);
                        hospitalRepository.save(h);
                        hospitalCount++;
                    }
                } catch (Exception e) { log.debug("Geocoding failed for hospital {}: {}", h.getId(), e.getMessage()); }
            }
        }

        // Pre-fetch all hospital coordinates into a map (eliminates N+1)
        Map<String, double[]> hospitalCoords = new HashMap<>();
        hospitalRepository.findAll().forEach(h -> {
            if (h.getLatitude() != null && h.getLongitude() != null) {
                hospitalCoords.put(h.getId(), new double[]{h.getLatitude(), h.getLongitude()});
            }
        });

        // Doctors — only load those needing geocoding
        for (Doctor d : doctorRepository.findByLatitudeIsNull()) {
            String addr = d.getClinicAddress();
            String city = d.getClinicCity();
            if (addr == null && d.getHospitalId() != null) {
                double[] hCoords = hospitalCoords.get(d.getHospitalId());
                if (hCoords != null) {
                    d.setLatitude(hCoords[0]);
                    d.setLongitude(hCoords[1]);
                    doctorRepository.save(d);
                    doctorCount++;
                    continue;
                }
            }
            if (addr != null && city != null) {
                try {
                    double[] coords = geocodingService.forwardGeocode(addr + ", " + city + ", India");
                    if (coords != null) {
                        d.setLatitude(coords[0]); d.setLongitude(coords[1]);
                        doctorRepository.save(d);
                        doctorCount++;
                    }
                } catch (Exception e) { log.debug("Geocoding failed for doctor {}: {}", d.getId(), e.getMessage()); }
            }
        }

        // Patients — only load those needing geocoding
        for (Patient p : patientRepository.findByLatitudeIsNullAndAddressIsNotNull()) {
            if (p.getCity() != null) {
                try {
                    double[] coords = geocodingService.forwardGeocode(p.getAddress() + ", " + p.getCity() + ", India");
                    if (coords != null) {
                        p.setLatitude(coords[0]); p.setLongitude(coords[1]);
                        patientRepository.save(p);
                        patientCount++;
                    }
                } catch (Exception e) { log.debug("Geocoding failed for patient {}: {}", p.getId(), e.getMessage()); }
            }
        }

        return ResponseEntity.ok(Map.of(
                "message", "Geocode backfill complete",
                "hospitalsGeocoded", hospitalCount,
                "doctorsGeocoded", doctorCount,
                "patientsGeocoded", patientCount
        ));
    }

    // ==================== ANALYTICS ====================

    /**
     * Rich analytics for charts: daily trends, status breakdown, booking source distribution,
     * specialty popularity, and peak hours.
     * GET /api/admin/analytics?days=7
     */
    @GetMapping("/analytics")
    public ResponseEntity<?> getAnalytics(
            @RequestHeader("X-Admin-Key") String adminKey,
            @RequestParam(defaultValue = "7") int days) {
        validateAdminKey(adminKey);

        LocalDate today = LocalDate.now();
        LocalDate startDate = today.minusDays(days - 1);

        // Only load appointments in the requested date range (not ALL appointments)
        List<Appointment> rangeAppointments = appointmentRepository.findByAppointmentDateBetween(startDate, today);

        // 1. Daily appointment trend
        List<Map<String, Object>> dailyTrend = new ArrayList<>();
        Map<LocalDate, Long> dateCounts = rangeAppointments.stream()
                .filter(a -> a.getAppointmentDate() != null)
                .collect(Collectors.groupingBy(Appointment::getAppointmentDate, Collectors.counting()));
        for (int i = 0; i < days; i++) {
            LocalDate date = startDate.plusDays(i);
            dailyTrend.add(Map.of("date", date.toString(), "count", dateCounts.getOrDefault(date, 0L)));
        }

        // 2. Status breakdown
        Map<String, Long> statusBreakdown = rangeAppointments.stream()
                .collect(Collectors.groupingBy(
                        a -> a.getStatus().name(),
                        Collectors.counting()));

        // 3. Booking source distribution
        Map<String, Long> sourceBreakdown = rangeAppointments.stream()
                .filter(a -> a.getBookingSource() != null)
                .collect(Collectors.groupingBy(
                        a -> a.getBookingSource().name(),
                        Collectors.counting()));

        // 4. Top specialties — build doctor→specialty map (lightweight query)
        Map<String, String> doctorSpecialtyMap = doctorRepository.findAllIdAndSpecialty().stream()
                .collect(Collectors.toMap(Doctor::getId, d -> d.getSpecialty() != null ? d.getSpecialty() : "Unknown", (a, b) -> a));
        Map<String, Long> specialtyPopularity = rangeAppointments.stream()
                .collect(Collectors.groupingBy(
                        a -> doctorSpecialtyMap.getOrDefault(a.getDoctorId(), "Unknown"),
                        Collectors.counting()));
        List<Map<String, Object>> topSpecialties = specialtyPopularity.entrySet().stream()
                .sorted(Map.Entry.<String, Long>comparingByValue().reversed())
                .limit(8)
                .map(e -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("specialty", e.getKey());
                    m.put("count", e.getValue());
                    return m;
                })
                .collect(Collectors.toList());

        // 5. Peak hours
        List<Map<String, Object>> peakHours = rangeAppointments.stream()
                .filter(a -> a.getAppointmentTime() != null && a.getAppointmentTime().contains(":"))
                .collect(Collectors.groupingBy(
                        a -> a.getAppointmentTime().split(":")[0] + ":00",
                        Collectors.counting()))
                .entrySet().stream()
                .sorted(Map.Entry.comparingByKey())
                .map(e -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("hour", e.getKey());
                    m.put("count", e.getValue());
                    return m;
                })
                .collect(Collectors.toList());

        Map<String, Object> analytics = new LinkedHashMap<>();
        analytics.put("dailyTrend", dailyTrend);
        analytics.put("statusBreakdown", statusBreakdown);
        analytics.put("sourceBreakdown", sourceBreakdown);
        analytics.put("topSpecialties", topSpecialties);
        analytics.put("peakHours", peakHours);
        return ResponseEntity.ok(analytics);
    }

    // ==================== REMINDER OPS (Phase 2) ====================

    /**
     * Reminder worker metrics for monitoring dashboard.
     */
    @GetMapping("/reminders/metrics")
    public ResponseEntity<?> reminderMetrics(@RequestHeader("X-Admin-Key") String adminKey) {
        validateAdminKey(adminKey);
        return ResponseEntity.ok(reminderJobService.getReminderMetrics());
    }

    /**
     * Dashboard-ready reminder health payload with alerts and job samples.
     */
    @GetMapping("/reminders/dashboard")
    public ResponseEntity<?> reminderDashboard(@RequestHeader("X-Admin-Key") String adminKey) {
        validateAdminKey(adminKey);
        return ResponseEntity.ok(reminderJobService.getReminderDashboard());
    }

    /**
     * List reminder jobs for operations triage.
     */
    @GetMapping("/reminders/jobs")
    public ResponseEntity<?> listReminderJobs(
            @RequestHeader("X-Admin-Key") String adminKey,
            @RequestParam(required = false) ReminderJobStatus status,
            @RequestParam(defaultValue = "100") int limit) {
        validateAdminKey(adminKey);
        return ResponseEntity.ok(reminderJobService.listJobs(status, limit));
    }

    /**
     * Retry one reminder job immediately (except SENT/CANCELLED).
     */
    @PostMapping("/reminders/jobs/{jobId}/retry")
    public ResponseEntity<?> retryReminderJob(
            @RequestHeader("X-Admin-Key") String adminKey,
            @PathVariable String jobId) {
        validateAdminKey(adminKey);
        boolean queued = reminderJobService.retryJobById(jobId);
        if (!queued) {
            return ResponseEntity.badRequest().body(Map.of(
                    "message", "Job cannot be retried or does not exist",
                    "jobId", jobId
            ));
        }
        return ResponseEntity.ok(Map.of(
                "message", "Reminder job queued for retry",
                "jobId", jobId
        ));
    }

    /**
     * Retry failed reminder jobs in bulk with a safety limit.
     */
    @PostMapping("/reminders/retry-failed")
    public ResponseEntity<?> retryFailedReminderJobs(
            @RequestHeader("X-Admin-Key") String adminKey,
            @RequestParam(defaultValue = "100") int limit) {
        validateAdminKey(adminKey);
        int retried = reminderJobService.retryFailedJobs(limit);
        return ResponseEntity.ok(Map.of(
                "message", "Failed reminder jobs queued for retry",
                "retriedCount", retried,
                "limit", Math.max(1, Math.min(limit, 500))
        ));
    }

    // ==================== DTO ====================

    @Data
    static class VerificationRequest {
        private String note;
    }
}
