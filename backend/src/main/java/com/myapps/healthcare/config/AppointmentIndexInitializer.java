package com.myapps.healthcare.config;

import com.myapps.healthcare.model.Appointment;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.bson.Document;
import org.springframework.dao.DataAccessException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.index.Index;
import org.springframework.data.mongodb.core.index.IndexInfo;
import org.springframework.data.mongodb.core.index.PartialIndexFilter;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Optional;

/**
 * Ensures active-slot uniqueness at DB level even when auto-index-creation is disabled.
 *
 * Constraint: only one active (PENDING/CONFIRMED) appointment per doctor/date/time slot.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class AppointmentIndexInitializer {

    private static final String SLOT_INDEX_NAME = "idx_doctor_date_time";

    private final MongoTemplate mongoTemplate;

    @PostConstruct
    public void ensureAppointmentIndexes() {
        var indexOps = mongoTemplate.indexOps(Appointment.class);
        List<IndexInfo> existingIndexes;

        try {
            existingIndexes = indexOps.getIndexInfo();
        } catch (Exception ex) {
            log.error("[INDEX] Unable to read existing appointment indexes: {}", ex.getMessage());
            return;
        }

        Optional<IndexInfo> existingSlotIndex = existingIndexes.stream()
                .filter(info -> SLOT_INDEX_NAME.equals(info.getName()))
                .findFirst();

        if (existingSlotIndex.isPresent()) {
            IndexInfo info = existingSlotIndex.get();
            boolean unique = info.isUnique();
            Object partial = info.getPartialFilterExpression();
            String partialText = partial != null ? partial.toString() : "";
            boolean hasActivePartial = partialText.contains("PENDING")
                && partialText.contains("CONFIRMED");

            if (!unique || !hasActivePartial) {
                log.warn("[INDEX] Replacing legacy index '{}' with unique active-slot index", SLOT_INDEX_NAME);
                try {
                    indexOps.dropIndex(SLOT_INDEX_NAME);
                } catch (Exception dropEx) {
                    log.warn("[INDEX] Failed to drop legacy index '{}': {}", SLOT_INDEX_NAME, dropEx.getMessage());
                }
            }
        }

        try {
            indexOps.ensureIndex(new Index()
                    .named(SLOT_INDEX_NAME)
                    .on("doctorId", Sort.Direction.ASC)
                    .on("appointmentDate", Sort.Direction.ASC)
                    .on("appointmentTime", Sort.Direction.ASC)
                    .unique()
                    .partial(PartialIndexFilter.of(
                            new Document("status", new Document("$in", List.of("PENDING", "CONFIRMED")))
                    )));
            log.info("[INDEX] Active-slot unique index ensured: {}", SLOT_INDEX_NAME);
        } catch (DuplicateKeyException dupEx) {
            log.error("[INDEX] Cannot create unique active-slot index due to duplicate active appointments. " +
                    "Please clean duplicates for same doctorId+appointmentDate+appointmentTime in PENDING/CONFIRMED. Cause: {}",
                    dupEx.getMessage());
        } catch (DataAccessException ex) {
            log.error("[INDEX] Failed to ensure active-slot unique index '{}': {}", SLOT_INDEX_NAME, ex.getMessage());
        } catch (Exception ex) {
            log.error("[INDEX] Unexpected index initialization error: {}", ex.getMessage());
        }
    }
}
