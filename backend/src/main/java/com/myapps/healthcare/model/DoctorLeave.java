package com.myapps.healthcare.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "doctor_leaves")
@CompoundIndex(def = "{'doctorId': 1, 'leaveDate': 1}", unique = true)
public class DoctorLeave {
    @Id
    private String id;

    @Indexed
    private String doctorId;

    @Indexed
    private LocalDate leaveDate;

    private String reason; // optional

    @CreatedDate
    private LocalDateTime createdAt;
}
