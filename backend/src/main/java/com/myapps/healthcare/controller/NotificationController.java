package com.myapps.healthcare.controller;

import com.myapps.healthcare.common.ResourceNotFoundException;
import com.myapps.healthcare.common.UnauthorizedException;
import com.myapps.healthcare.model.Notification;
import com.myapps.healthcare.model.Patient;
import com.myapps.healthcare.repository.NotificationRepository;
import com.myapps.healthcare.repository.PatientRepository;
import com.myapps.healthcare.repository.DoctorRepository;
import com.myapps.healthcare.repository.ReceptionistRepository;
import com.myapps.healthcare.service.NotificationService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/notifications")
@RequiredArgsConstructor
public class NotificationController {

    private final NotificationRepository notificationRepository;
    private final NotificationService notificationService;
    private final PatientRepository patientRepository;
    private final DoctorRepository doctorRepository;
    private final ReceptionistRepository receptionistRepository;

    /**
     * Resolves the logged-in user's internal ID from their JWT email.
     */
    private String getLoggedInUserId() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String email = ((UserDetails) auth.getPrincipal()).getUsername();
        return patientRepository.findByEmail(email).map(Patient::getId)
                .or(() -> doctorRepository.findByEmail(email).map(d -> d.getId()))
                .or(() -> receptionistRepository.findByEmail(email).map(r -> r.getId()))
                .orElseThrow(() -> new UnauthorizedException("User not found"));
    }

    // Get notifications for the authenticated user (paginated, newest first)
    @GetMapping("/user/{userId}")
    public ResponseEntity<List<Notification>> getNotificationsForUser(
            @PathVariable String userId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {
        // Ownership check: only the owner can view their notifications
        String loggedInId = getLoggedInUserId();
        if (!loggedInId.equals(userId)) {
            throw new UnauthorizedException("You can only view your own notifications");
        }
        size = Math.min(size, 100); // Cap page size
        Page<Notification> notifications = notificationRepository
                .findByUserIdOrderByTimestampDesc(userId, PageRequest.of(page, size));
        return ResponseEntity.ok(notifications.getContent());
    }

    // Mark a specific notification as read (only the owner)
    @PutMapping("/{notificationId}/read")
    public ResponseEntity<Notification> markAsRead(@PathVariable String notificationId) {
        Notification notification = notificationRepository.findById(notificationId)
                .orElseThrow(() -> new ResourceNotFoundException("Notification not found"));

        // Ownership check
        String loggedInId = getLoggedInUserId();
        if (!loggedInId.equals(notification.getUserId())) {
            throw new UnauthorizedException("You can only update your own notifications");
        }

        notification.setRead(true);
        Notification updatedNotification = notificationRepository.save(notification);
        return ResponseEntity.ok(updatedNotification);
    }

    // Mark all notifications as read for authenticated user (bulk MongoDB update)
    @PutMapping("/read-all")
    public ResponseEntity<String> markAllAsRead() {
        String loggedInId = getLoggedInUserId();
        long count = notificationService.markAllAsRead(loggedInId);
        return ResponseEntity.ok(count + " notifications marked as read");
    }
}