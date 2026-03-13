package com.myapps.healthcare.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;
import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "reviews")
public class Review {

    @Id
    private String id;

    @Indexed
    private String doctorId;
    @Indexed
    private String patientId;

    @Indexed(unique = true) // One review per appointment
    private String appointmentId;

    // Denormalized names for display without extra lookups
    private String patientName;
    private String doctorName;

    private int rating; // 1 to 5
    private String comment;

    @CreatedDate
    private LocalDateTime timestamp;
}