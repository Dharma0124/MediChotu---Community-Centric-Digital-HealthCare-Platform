package com.myapps.healthcare.service;

import com.myapps.healthcare.model.Appointment;
import com.myapps.healthcare.model.AppointmentStatus;
import com.myapps.healthcare.model.Patient;
import com.myapps.healthcare.model.ReminderJob;
import com.myapps.healthcare.model.ReminderJobStatus;
import com.myapps.healthcare.model.ReminderType;
import com.myapps.healthcare.repository.PatientRepository;
import com.myapps.healthcare.repository.ReminderJobRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.event.EventListener;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.scheduling.annotation.Async;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.boot.context.event.ApplicationReadyEvent;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Service
@RequiredArgsConstructor
@Slf4j
public class ReminderJobService {

    private static final ZoneId IST = ZoneId.of("Asia/Kolkata");
    private static final DateTimeFormatter TIME_FORMATTER = DateTimeFormatter.ofPattern("H:mm");

    private final ReminderJobRepository reminderJobRepository;
    private final PatientRepository patientRepository;
    private final EmailService emailService;
    private final MongoTemplate mongoTemplate;

    @Value("${medichotu.reminder.before-minutes:0}")
    private int reminderLeadMinutes;

    @Value("${medichotu.reminder.worker.batch-size:100}")
    private int workerBatchSize;

    @Value("${medichotu.reminder.worker.max-retries:5}")
    private int maxRetries;

    @Value("${medichotu.reminder.worker.retry-base-seconds:30}")
    private int retryBaseSeconds;

    @Value("${medichotu.reminder.alert.failed-threshold:20}")
    private long failedAlertThreshold;

    @Value("${medichotu.reminder.alert.overdue-threshold:50}")
    private long overdueAlertThreshold;

    @Value("${medichotu.reminder.alert.retry-threshold:100}")
    private long retryAlertThreshold;

    @Value("${medichotu.reminder.retention.sent-days:30}")
    private int sentRetentionDays;

    @Value("${medichotu.reminder.retention.cancelled-days:14}")
    private int cancelledRetentionDays;

    @Scheduled(fixedDelayString = "${medichotu.reminder.worker.fixed-delay-ms:60000}")
    @Async
    public void processDueReminderJobs() {
        processDueReminderJobs("scheduled");
    }

    @EventListener(ApplicationReadyEvent.class)
    public void processMissedReminderJobsOnStartup() {
        processDueReminderJobs("startup-catchup");
    }

    @Scheduled(cron = "${medichotu.reminder.retention.cleanup-cron:0 30 2 * * *}")
    public void normalizeTerminalJobExpiry() {
        LocalDateTime now = LocalDateTime.now(IST);

        Query sentMissingExpiry = new Query(Criteria.where("status").is(ReminderJobStatus.SENT)
                .and("expiresAt").is(null));
        Update sentUpdate = new Update().set("expiresAt", now.plusDays(Math.max(1, sentRetentionDays)));
        var sentResult = mongoTemplate.updateMulti(sentMissingExpiry, sentUpdate, ReminderJob.class);

        Query cancelledMissingExpiry = new Query(Criteria.where("status").is(ReminderJobStatus.CANCELLED)
                .and("expiresAt").is(null));
        Update cancelledUpdate = new Update().set("expiresAt", now.plusDays(Math.max(1, cancelledRetentionDays)));
        var cancelledResult = mongoTemplate.updateMulti(cancelledMissingExpiry, cancelledUpdate, ReminderJob.class);

        Query activeWithExpiry = new Query(Criteria.where("status")
                .in(List.of(ReminderJobStatus.PENDING, ReminderJobStatus.RETRY, ReminderJobStatus.PROCESSING, ReminderJobStatus.FAILED))
                .and("expiresAt").ne(null));
        Update activeUpdate = new Update().unset("expiresAt");
        var clearedResult = mongoTemplate.updateMulti(activeWithExpiry, activeUpdate, ReminderJob.class);

        long totalTouched = sentResult.getModifiedCount() + cancelledResult.getModifiedCount() + clearedResult.getModifiedCount();
        if (totalTouched > 0) {
            log.info("[REMINDER] Retention normalization updated {} job(s)", totalTouched);
        }
    }

    public Map<String, Object> getReminderMetrics() {
        LocalDateTime now = LocalDateTime.now(IST);
        long total = reminderJobRepository.count();
        long pending = reminderJobRepository.countByStatus(ReminderJobStatus.PENDING);
        long processing = reminderJobRepository.countByStatus(ReminderJobStatus.PROCESSING);
        long retry = reminderJobRepository.countByStatus(ReminderJobStatus.RETRY);
        long sent = reminderJobRepository.countByStatus(ReminderJobStatus.SENT);
        long failed = reminderJobRepository.countByStatus(ReminderJobStatus.FAILED);
        long cancelled = reminderJobRepository.countByStatus(ReminderJobStatus.CANCELLED);

        long overdue = mongoTemplate.count(
                new Query(Criteria.where("status").in(List.of(ReminderJobStatus.PENDING, ReminderJobStatus.RETRY))
                        .and("nextAttemptAt").lte(now)),
                ReminderJob.class
        );

        List<Map<String, Object>> alerts = new ArrayList<>();
        if (failed >= failedAlertThreshold) {
            alerts.add(buildAlert("FAILED_JOBS_HIGH", failed, failedAlertThreshold, "high"));
        }
        if (overdue >= overdueAlertThreshold) {
            alerts.add(buildAlert("OVERDUE_JOBS_HIGH", overdue, overdueAlertThreshold, "high"));
        }
        if (retry >= retryAlertThreshold) {
            alerts.add(buildAlert("RETRY_JOBS_HIGH", retry, retryAlertThreshold, "medium"));
        }

        Map<String, Object> metrics = new LinkedHashMap<>();
        metrics.put("totalJobs", total);
        metrics.put("pendingJobs", pending);
        metrics.put("processingJobs", processing);
        metrics.put("retryJobs", retry);
        metrics.put("sentJobs", sent);
        metrics.put("failedJobs", failed);
        metrics.put("cancelledJobs", cancelled);
        metrics.put("overdueJobs", overdue);
        metrics.put("healthStatus", alerts.isEmpty() ? "HEALTHY" : "ATTENTION_REQUIRED");
        metrics.put("alerts", alerts);
        metrics.put("generatedAt", now.toString());
        return metrics;
    }

        public Map<String, Object> getReminderDashboard() {
        LocalDateTime now = LocalDateTime.now(IST);
        Query nextDueQuery = new Query(Criteria.where("status")
            .in(List.of(ReminderJobStatus.PENDING, ReminderJobStatus.RETRY))
            .and("nextAttemptAt").gte(now))
            .with(Sort.by(Sort.Direction.ASC, "nextAttemptAt"))
            .limit(5);

        Query oldestOverdueQuery = new Query(Criteria.where("status")
            .in(List.of(ReminderJobStatus.PENDING, ReminderJobStatus.RETRY))
            .and("nextAttemptAt").lte(now))
            .with(Sort.by(Sort.Direction.ASC, "nextAttemptAt"))
            .limit(1);

        Query failedSamplesQuery = new Query(Criteria.where("status").is(ReminderJobStatus.FAILED))
            .with(Sort.by(Sort.Direction.DESC, "updatedAt"))
            .limit(5);

        Map<String, Object> dashboard = new LinkedHashMap<>();
        dashboard.put("metrics", getReminderMetrics());
        dashboard.put("nextDueJobs", mongoTemplate.find(nextDueQuery, ReminderJob.class));
        dashboard.put("oldestOverdueJob", mongoTemplate.find(oldestOverdueQuery, ReminderJob.class));
        dashboard.put("failedJobSamples", mongoTemplate.find(failedSamplesQuery, ReminderJob.class));
        dashboard.put("retentionPolicy", Map.of(
            "sentDays", Math.max(1, sentRetentionDays),
            "cancelledDays", Math.max(1, cancelledRetentionDays)
        ));
        return dashboard;
        }

    public List<ReminderJob> listJobs(ReminderJobStatus status, int limit) {
        int safeLimit = Math.max(1, Math.min(limit, 500));
        Query query = new Query().with(Sort.by(Sort.Direction.ASC, "nextAttemptAt")).limit(safeLimit);
        if (status != null) {
            query.addCriteria(Criteria.where("status").is(status));
        }
        return mongoTemplate.find(query, ReminderJob.class);
    }

    public boolean retryJobById(String jobId) {
        Optional<ReminderJob> jobOpt = reminderJobRepository.findById(jobId);
        if (jobOpt.isEmpty()) {
            return false;
        }

        ReminderJob job = jobOpt.get();
        if (job.getStatus() == ReminderJobStatus.SENT || job.getStatus() == ReminderJobStatus.CANCELLED) {
            return false;
        }

        resetJobForRetry(job.getId());
        return true;
    }

    public int retryFailedJobs(int limit) {
        int safeLimit = Math.max(1, Math.min(limit, 500));
        Query query = new Query(Criteria.where("status").is(ReminderJobStatus.FAILED))
                .with(Sort.by(Sort.Direction.ASC, "nextAttemptAt"))
                .limit(safeLimit);
        List<ReminderJob> failedJobs = mongoTemplate.find(query, ReminderJob.class);

        for (ReminderJob failedJob : failedJobs) {
            resetJobForRetry(failedJob.getId());
        }

        return failedJobs.size();
    }

    public void upsertAppointmentReminder(Appointment appointment) {
        if (appointment == null || appointment.getId() == null) {
            return;
        }

        if (appointment.getStatus() != AppointmentStatus.PENDING && appointment.getStatus() != AppointmentStatus.CONFIRMED) {
            cancelAppointmentReminder(appointment.getId(), "Appointment is no longer active for reminders");
            return;
        }

        Optional<Patient> patientOpt = patientRepository.findById(appointment.getPatientId());
        if (patientOpt.isEmpty()) {
            log.warn("[REMINDER] Patient not found for appointment {}", appointment.getId());
            return;
        }

        Patient patient = patientOpt.get();
        if (patient.getEmail() == null || patient.getEmail().isBlank()) {
            log.warn("[REMINDER] Patient has no email for appointment {}", appointment.getId());
            return;
        }

        LocalDateTime appointmentAt = parseAppointmentDateTime(appointment.getAppointmentDate(), appointment.getAppointmentTime());
        if (appointmentAt == null) {
            log.warn("[REMINDER] Invalid appointment date/time for appointment {}", appointment.getId());
            return;
        }

        LocalDateTime now = LocalDateTime.now(IST);
        LocalDateTime dueAt = appointmentAt.minusMinutes(reminderLeadMinutes);
        LocalDateTime nextAttemptAt = dueAt.isBefore(now) ? now : dueAt;

        ReminderJob job = reminderJobRepository
                .findByAppointmentIdAndType(appointment.getId(), ReminderType.APPOINTMENT_START)
                .orElse(new ReminderJob());

        job.setAppointmentId(appointment.getId());
        job.setType(ReminderType.APPOINTMENT_START);
        job.setPatientId(patient.getId());
        job.setPatientEmail(patient.getEmail());
        job.setPatientName(patient.getFirstName() + " " + patient.getLastName());
        job.setDoctorName(appointment.getDoctorName());
        job.setAppointmentDate(String.valueOf(appointment.getAppointmentDate()));
        job.setAppointmentTime(appointment.getAppointmentTime());
        job.setDueAt(dueAt);
        job.setNextAttemptAt(nextAttemptAt);
        job.setRetryCount(0);
        job.setLastError(null);
        job.setSentAt(null);
        job.setCancelledAt(null);
        job.setExpiresAt(null);
        job.setStatus(ReminderJobStatus.PENDING);

        reminderJobRepository.save(job);
    }

    public void cancelAppointmentReminder(String appointmentId, String reason) {
        Query query = new Query(Criteria.where("appointmentId").is(appointmentId)
                .and("type").is(ReminderType.APPOINTMENT_START)
                .and("status").in(List.of(ReminderJobStatus.PENDING, ReminderJobStatus.RETRY, ReminderJobStatus.PROCESSING)));

        Update update = new Update()
                .set("status", ReminderJobStatus.CANCELLED)
                .set("cancelledAt", LocalDateTime.now(IST))
            .set("expiresAt", LocalDateTime.now(IST).plusDays(Math.max(1, cancelledRetentionDays)))
                .set("lastError", reason);

        mongoTemplate.updateMulti(query, update, ReminderJob.class);
    }

    private void processDueReminderJobs(String trigger) {
        LocalDateTime now = LocalDateTime.now(IST);
        int processed = 0;

        for (int i = 0; i < workerBatchSize; i++) {
            ReminderJob job = claimNextDueJob(now);
            if (job == null) {
                break;
            }

            processed++;
            try {
                emailService.sendAppointmentTimeReminderEmail(
                        job.getPatientEmail(),
                        job.getPatientName(),
                        job.getDoctorName(),
                        job.getAppointmentDate(),
                        job.getAppointmentTime()
                );

                markSent(job.getId(), now);
            } catch (Exception ex) {
                markRetryOrFailed(job, now, ex);
            }
        }

        if (processed > 0) {
            log.info("[REMINDER] {} processed {} reminder job(s)", trigger, processed);
        }
    }

    private ReminderJob claimNextDueJob(LocalDateTime now) {
        Query query = new Query(Criteria.where("status").in(List.of(ReminderJobStatus.PENDING, ReminderJobStatus.RETRY))
                .and("nextAttemptAt").lte(now))
                .with(Sort.by(Sort.Direction.ASC, "nextAttemptAt"));

        Update update = new Update().set("status", ReminderJobStatus.PROCESSING);

        return mongoTemplate.findAndModify(
                query,
                update,
                FindAndModifyOptions.options().returnNew(true),
                ReminderJob.class
        );
    }

    private void markSent(String jobId, LocalDateTime now) {
        Query query = new Query(Criteria.where("id").is(jobId));
        Update update = new Update()
                .set("status", ReminderJobStatus.SENT)
                .set("sentAt", now)
            .set("expiresAt", now.plusDays(Math.max(1, sentRetentionDays)))
                .set("lastError", null);

        mongoTemplate.updateFirst(query, update, ReminderJob.class);
    }

    private void markRetryOrFailed(ReminderJob job, LocalDateTime now, Exception ex) {
        int nextRetryCount = job.getRetryCount() + 1;
        String error = ex.getMessage() != null ? ex.getMessage() : ex.getClass().getSimpleName();

        Query query = new Query(Criteria.where("id").is(job.getId()));
        Update update = new Update()
                .set("retryCount", nextRetryCount)
            .set("lastError", error)
            .set("expiresAt", null);

        if (nextRetryCount > maxRetries) {
            update.set("status", ReminderJobStatus.FAILED);
            log.error("[REMINDER] Job {} failed permanently after {} retries", job.getId(), job.getRetryCount(), ex);
        } else {
            long delaySeconds = retryBaseSeconds * (1L << Math.max(0, nextRetryCount - 1));
            long boundedDelay = Math.min(delaySeconds, 1800L);
            update.set("status", ReminderJobStatus.RETRY)
                    .set("nextAttemptAt", now.plusSeconds(boundedDelay));
            log.warn("[REMINDER] Job {} failed, scheduled retry #{} in {}s", job.getId(), nextRetryCount, boundedDelay, ex);
        }

        mongoTemplate.updateFirst(query, update, ReminderJob.class);
    }

    private void resetJobForRetry(String jobId) {
        Query query = new Query(Criteria.where("id").is(jobId));
        Update update = new Update()
                .set("status", ReminderJobStatus.RETRY)
                .set("nextAttemptAt", LocalDateTime.now(IST))
                .set("retryCount", 0)
                .set("expiresAt", null)
                .set("lastError", null);
        mongoTemplate.updateFirst(query, update, ReminderJob.class);
    }

    private Map<String, Object> buildAlert(String code, long currentValue, long threshold, String severity) {
        Map<String, Object> alert = new LinkedHashMap<>();
        alert.put("code", code);
        alert.put("severity", severity);
        alert.put("currentValue", currentValue);
        alert.put("threshold", threshold);
        return alert;
    }

    private LocalDateTime parseAppointmentDateTime(LocalDate date, String time) {
        try {
            LocalTime parsedTime = LocalTime.parse(time, TIME_FORMATTER);
            return LocalDateTime.of(date, parsedTime);
        } catch (Exception ex) {
            return null;
        }
    }
}