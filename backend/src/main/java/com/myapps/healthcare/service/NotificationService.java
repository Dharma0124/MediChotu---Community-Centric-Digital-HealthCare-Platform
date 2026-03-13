package com.myapps.healthcare.service;

import com.myapps.healthcare.model.Notification;
import com.myapps.healthcare.repository.NotificationRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.stereotype.Service;

/**
 * Centralized notification service — replaces inline Notification creation
 * scattered across controllers (Issue #10, #19: duplicate code + no service layer).
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class NotificationService {

    private final NotificationRepository notificationRepository;
    private final MongoTemplate mongoTemplate;

    /**
     * Create and persist a notification for a user.
     */
    public Notification notify(String userId, String message) {
        Notification notification = Notification.builder()
                .userId(userId)
                .message(message)
                .isRead(false)
                .build();
        Notification saved = notificationRepository.save(notification);
        log.debug("Notification sent to user {}: {}", userId, message);
        return saved;
    }

    /**
     * Bulk mark-all-as-read using a single MongoDB updateMany
     * (Issue #15: was loading all unread notifications into memory).
     *
     * @return number of notifications updated
     */
    public long markAllAsRead(String userId) {
        Query query = new Query(Criteria.where("userId").is(userId).and("isRead").is(false));
        Update update = new Update().set("isRead", true);
        var result = mongoTemplate.updateMulti(query, update, Notification.class);
        return result.getModifiedCount();
    }
}
