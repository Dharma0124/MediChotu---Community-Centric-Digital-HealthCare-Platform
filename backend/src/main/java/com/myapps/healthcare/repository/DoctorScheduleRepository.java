package com.myapps.healthcare.repository;

import com.myapps.healthcare.model.DoctorSchedule;
import org.springframework.data.mongodb.repository.MongoRepository;
import java.time.DayOfWeek;
import java.util.List;
import java.util.Optional;

public interface DoctorScheduleRepository extends MongoRepository<DoctorSchedule, String> {
    List<DoctorSchedule> findByDoctorId(String doctorId);
    Optional<DoctorSchedule> findByDoctorIdAndDayOfWeek(String doctorId, DayOfWeek dayOfWeek);
}