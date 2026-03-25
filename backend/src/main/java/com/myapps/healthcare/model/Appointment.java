package com.myapps.healthcare.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.Id;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.CompoundIndexes;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "appointments")
@CompoundIndexes({
    @CompoundIndex(
            def = "{'doctorId': 1, 'appointmentDate': 1, 'appointmentTime': 1}",
            name = "idx_doctor_date_time",
            unique = true,
            partialFilter = "{ 'status': { '$in': ['PENDING', 'CONFIRMED'] } }"
    ),
    @CompoundIndex(def = "{'patientId': 1, 'status': 1}", name = "idx_patient_status"),
    @CompoundIndex(def = "{'doctorId': 1, 'appointmentDate': 1, 'bookingSource': 1, 'status': 1}", name = "idx_doctor_date_source_status"),
    @CompoundIndex(def = "{'followUpDate': 1, 'status': 1}", name = "idx_followup_status")
})
public class Appointment {
    @Id
    private String id;

    @Indexed
    private String doctorId;
    @Indexed
    private String patientId;
    
    // Denormalized names to avoid lookups
    private String doctorName; 
    private String patientName;

    @Indexed
    private LocalDate appointmentDate;
    private String appointmentTime; // Format: HH:mm

    @Indexed
    private AppointmentStatus status;
    
    // Human-readable booking ID (e.g., MC-20260301-001)
    @Indexed(unique = true, sparse = true)
    private String bookingId;
    
    // Source: ONLINE, WALK_IN, CHAT
    @Builder.Default
    private BookingSource bookingSource = BookingSource.ONLINE;
    
    // Links to original appointment ID when rescheduled
    private String rescheduledFrom;
    
    // Notes from patient
    private String symptoms;

    // Walk-in appointment details
    private String allergies;
    private String preExistingConditions; // e.g. "Diabetes,Hypertension"
    @Builder.Default
    private VisitPriority visitPriority = VisitPriority.NORMAL;

    // --- Consultation Summary (filled by doctor when completing) ---
    private String consultationSummary;  // Brief summary of the visit
    private LocalDate followUpDate;      // Recommended follow-up date

    // Audit fields
    @CreatedDate
    private LocalDateTime createdAt;
    @LastModifiedDate
    private LocalDateTime updatedAt;
}