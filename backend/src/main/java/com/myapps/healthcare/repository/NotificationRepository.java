package com.myapps.healthcare.repository;

import com.myapps.healthcare.model.Notification;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;
import java.util.List;

@Repository
public interface NotificationRepository extends MongoRepository<Notification, String> {
    List<Notification> findByUserId(String userId);

    // Paginated + sorted (newest first)
    Page<Notification> findByUserIdOrderByTimestampDesc(String userId, Pageable pageable);

    // Unread only
    List<Notification> findByUserIdAndIsReadFalse(String userId);
    long countByUserIdAndIsReadFalse(String userId);
}