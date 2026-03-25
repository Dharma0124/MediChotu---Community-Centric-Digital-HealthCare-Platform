package com.myapps.healthcare.repository;

import com.myapps.healthcare.model.ReminderJob;
import com.myapps.healthcare.model.ReminderJobStatus;
import com.myapps.healthcare.model.ReminderType;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;
import java.util.Optional;

public interface ReminderJobRepository extends MongoRepository<ReminderJob, String> {
    Optional<ReminderJob> findByAppointmentIdAndType(String appointmentId, ReminderType type);
    long countByStatus(ReminderJobStatus status);
    List<ReminderJob> findByStatusOrderByNextAttemptAtAsc(ReminderJobStatus status);
}