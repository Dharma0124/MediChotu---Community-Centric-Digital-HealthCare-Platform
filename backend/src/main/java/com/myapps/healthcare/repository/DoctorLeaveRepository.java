package com.myapps.healthcare.repository;

import com.myapps.healthcare.model.DoctorLeave;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.time.LocalDate;
import java.util.List;

public interface DoctorLeaveRepository extends MongoRepository<DoctorLeave, String> {
    List<DoctorLeave> findByDoctorId(String doctorId);
    List<DoctorLeave> findByDoctorIdAndLeaveDateGreaterThanEqual(String doctorId, LocalDate fromDate);
    void deleteByDoctorIdAndLeaveDate(String doctorId, LocalDate leaveDate);
    boolean existsByDoctorIdAndLeaveDate(String doctorId, LocalDate leaveDate);
}
