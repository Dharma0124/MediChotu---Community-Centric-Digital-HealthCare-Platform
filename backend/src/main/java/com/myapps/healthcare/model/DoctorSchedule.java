package com.myapps.healthcare.model;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.Id;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;
import java.time.DayOfWeek;
import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "doctor_schedules")
// Index: Ensures a doctor only has one rule per day (e.g., can't have two "Mondays")
@CompoundIndex(def = "{'doctorId': 1, 'dayOfWeek': 1}", unique = true)
public class DoctorSchedule {
    @Id
    private String id;

    private String doctorId;
    
    private DayOfWeek dayOfWeek;
    
    private String startTime;
    private String endTime;
    
    // Break/lunch period (slots during this window are excluded)
    private String breakStartTime; // e.g., "13:00"
    private String breakEndTime;   // e.g., "16:00"
    
    private int slotDurationMinutes; // e.g., 30 mins

    // Maximum online bookings allowed per day (rest reserved for walk-ins)
    @Builder.Default
    private int maxOnlineSlots = 10;

    @JsonProperty("isHoliday")
    private boolean isHoliday;

    // Audit fields
    @CreatedDate
    private LocalDateTime createdAt;
    @LastModifiedDate
    private LocalDateTime updatedAt;
}