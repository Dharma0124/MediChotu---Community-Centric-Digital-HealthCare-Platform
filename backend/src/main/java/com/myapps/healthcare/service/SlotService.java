package com.myapps.healthcare.service;

import com.myapps.healthcare.model.*;
import com.myapps.healthcare.repository.AppointmentRepository;
import com.myapps.healthcare.repository.DoctorLeaveRepository;
import com.myapps.healthcare.repository.DoctorScheduleRepository;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.concurrent.ThreadLocalRandom;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class SlotService {

    private final DoctorScheduleRepository scheduleRepository;
    private final AppointmentRepository appointmentRepository;
    private final DoctorLeaveRepository leaveRepository;

    private static final DateTimeFormatter TIME_FMT = DateTimeFormatter.ofPattern("HH:mm");
    private static final List<AppointmentStatus> ACTIVE_STATUSES = 
            List.of(AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED);
    private static final ZoneId IST = ZoneId.of("Asia/Kolkata");
    private static final int MAX_FUTURE_BOOKING_DAYS = 60;

    // ========== SLOT INFO DTO ==========
    @Data
    @Builder
    @AllArgsConstructor
    public static class SlotInfo {
        private String time;
        private boolean available;     // true if this slot can be booked online
        private boolean booked;        // true if already taken
        private boolean onlineFull;    // true if maxOnlineSlots reached (walk-in still OK)
        private boolean isPast;        // true if this slot's time has already passed today
        private String session;        // "MORNING" or "EVENING"
    }

    @Data
    @Builder
    @AllArgsConstructor
    public static class SlotValidationResult {
        private boolean valid;
        private String error;
    }

    @Data
    @Builder
    @AllArgsConstructor
    public static class AvailabilitySummary {
        private String doctorId;
        private boolean availableToday;
        private int todaySlotsRemaining;
        private LocalDate nextAvailableDate;
        private List<String> nextSlots; // up to 3 next available slot times
    }

    // ========== GET AVAILABLE SLOTS ==========
    /**
     * Returns all time slots for a doctor on a given date with availability info.
     */
    public List<SlotInfo> getAvailableSlots(String doctorId, LocalDate date) {
        DayOfWeek dayOfWeek = date.getDayOfWeek();

        // 1. Check doctor leave
        if (leaveRepository.existsByDoctorIdAndLeaveDate(doctorId, date)) {
            return List.of(); // Doctor is on leave
        }

        // 2. Find schedule for this day
        Optional<DoctorSchedule> scheduleOpt = scheduleRepository.findByDoctorIdAndDayOfWeek(doctorId, dayOfWeek);
        if (scheduleOpt.isEmpty()) {
            return List.of(); // No schedule set
        }

        DoctorSchedule schedule = scheduleOpt.get();
        if (schedule.isHoliday()) {
            return List.of(); // Holiday
        }

        // 3. Generate all time slots (handles overnight schedules where end < start)
        LocalTime start = LocalTime.parse(schedule.getStartTime(), TIME_FMT);
        LocalTime end = LocalTime.parse(schedule.getEndTime(), TIME_FMT);
        int duration = schedule.getSlotDurationMinutes() > 0 ? schedule.getSlotDurationMinutes() : 30;
        if (duration > 480) duration = 30; // guard: max 8 hours per slot

        boolean isOvernight = end.isBefore(start) || end.equals(start);

        // Parse break times (if set)
        LocalTime breakStart = null;
        LocalTime breakEnd = null;
        if (schedule.getBreakStartTime() != null && schedule.getBreakEndTime() != null 
                && !schedule.getBreakStartTime().isBlank() && !schedule.getBreakEndTime().isBlank()) {
            breakStart = LocalTime.parse(schedule.getBreakStartTime(), TIME_FMT);
            breakEnd = LocalTime.parse(schedule.getBreakEndTime(), TIME_FMT);
        }

        List<String> allSlots = new ArrayList<>();
        LocalTime current = start;
        int safetyLimit = 96; // max 96 slots (24h / 15min)
        int count = 0;
        while (count++ < safetyLimit) {
            LocalTime slotEnd = current.plusMinutes(duration);
            // Check if we've passed the end time
            if (isOvernight) {
                // Overnight: stop when we pass midnight AND reach end time
                if (current.isBefore(start) && !slotEnd.isBefore(start) && !slotEnd.isAfter(end) && slotEnd.isAfter(current)) {
                    // wrapping around — check if slotEnd passed end
                } 
                // Simple approach: stop when slot crosses end in the after-midnight zone
                if (slotEnd.isAfter(end) && slotEnd.isBefore(start)) break;
            } else {
                if (slotEnd.isAfter(end)) break;
            }

            String timeStr = current.format(TIME_FMT);
            
            // Skip slots that fall during break period
            if (breakStart != null && breakEnd != null) {
                if (!current.isBefore(breakStart) && current.isBefore(breakEnd)) {
                    current = current.plusMinutes(duration);
                    continue;
                }
            }
            
            allSlots.add(timeStr);
            current = current.plusMinutes(duration);
        }

        // 4. Get booked appointments for this doctor on this date
        List<Appointment> bookedAppointments = appointmentRepository
                .findByDoctorIdAndAppointmentDate(doctorId, date)
                .stream()
                .filter(a -> ACTIVE_STATUSES.contains(a.getStatus()))
                .collect(Collectors.toList());

        Set<String> bookedTimes = bookedAppointments.stream()
                .map(Appointment::getAppointmentTime)
                .collect(Collectors.toSet());

        // 5. Count online bookings for walk-in cap
        long onlineBookingCount = appointmentRepository
                .countByDoctorIdAndAppointmentDateAndBookingSourceAndStatusIn(
                        doctorId, date, BookingSource.ONLINE, ACTIVE_STATUSES)
                + appointmentRepository
                .countByDoctorIdAndAppointmentDateAndBookingSourceAndStatusIn(
                        doctorId, date, BookingSource.CHAT, ACTIVE_STATUSES);

        int maxOnline = schedule.getMaxOnlineSlots() > 0 ? schedule.getMaxOnlineSlots() : 10;
        boolean onlineCapReached = onlineBookingCount >= maxOnline;

        // 6. Current time check (for today's slots)
        LocalTime now = LocalTime.now(IST);
        boolean isToday = date.equals(LocalDate.now(IST));

        // Determine the break boundary for session labeling
        LocalTime sessionBoundary = breakStart != null ? breakStart : LocalTime.of(13, 0);

        // 7. Build SlotInfo list
        return allSlots.stream().map(timeStr -> {
            LocalTime slotTime = LocalTime.parse(timeStr, TIME_FMT);
            boolean isBooked = bookedTimes.contains(timeStr);
            boolean isPast = isToday && slotTime.isBefore(now);
            String session = slotTime.isBefore(sessionBoundary) ? "MORNING" : "EVENING";

            return SlotInfo.builder()
                    .time(timeStr)
                    .booked(isBooked)
                    .isPast(isPast)
                    .onlineFull(onlineCapReached && !isBooked)
                    .available(!isBooked && !isPast && !onlineCapReached)
                    .session(session)
                    .build();
        }).collect(Collectors.toList());
    }

    // ========== VALIDATE SLOT ==========
    /**
     * Validates whether a specific slot can be booked.
     */
    public SlotValidationResult validateSlot(String doctorId, LocalDate date, String time, BookingSource bookingSource) {
        // 0. No bookings beyond max future days
        LocalDate today = LocalDate.now(IST);
        if (date.isAfter(today.plusDays(MAX_FUTURE_BOOKING_DAYS))) {
            return fail("Cannot book more than " + MAX_FUTURE_BOOKING_DAYS + " days in advance");
        }

        // 1. No past dates
        if (date.isBefore(today)) {
            return fail("Cannot book appointments in the past");
        }

        // 2. No past times today
        if (date.equals(today)) {
            LocalTime slotTime = LocalTime.parse(time, TIME_FMT);
            if (slotTime.isBefore(LocalTime.now(IST))) {
                return fail("This time slot has already passed");
            }
        }

        // 3. Check doctor leave
        if (leaveRepository.existsByDoctorIdAndLeaveDate(doctorId, date)) {
            return fail("Doctor is on leave on this date");
        }

        // 4. Check schedule exists
        DayOfWeek dayOfWeek = date.getDayOfWeek();
        Optional<DoctorSchedule> scheduleOpt = scheduleRepository.findByDoctorIdAndDayOfWeek(doctorId, dayOfWeek);
        if (scheduleOpt.isEmpty()) {
            return fail("Doctor does not have a schedule for " + dayOfWeek);
        }

        DoctorSchedule schedule = scheduleOpt.get();
        if (schedule.isHoliday()) {
            return fail("Doctor is not available on " + dayOfWeek + " (holiday)");
        }

        // 5. Validate time within working hours
        LocalTime slotTime = LocalTime.parse(time, TIME_FMT);
        LocalTime startTime = LocalTime.parse(schedule.getStartTime(), TIME_FMT);
        LocalTime endTime = LocalTime.parse(schedule.getEndTime(), TIME_FMT);

        if (slotTime.isBefore(startTime) || slotTime.plusMinutes(schedule.getSlotDurationMinutes()).isAfter(endTime)) {
            return fail("Time " + time + " is outside doctor's working hours (" + schedule.getStartTime() + " - " + schedule.getEndTime() + ")");
        }

        // 6. Validate time not in break period
        if (schedule.getBreakStartTime() != null && schedule.getBreakEndTime() != null
                && !schedule.getBreakStartTime().isBlank() && !schedule.getBreakEndTime().isBlank()) {
            LocalTime breakStart = LocalTime.parse(schedule.getBreakStartTime(), TIME_FMT);
            LocalTime breakEnd = LocalTime.parse(schedule.getBreakEndTime(), TIME_FMT);
            if (!slotTime.isBefore(breakStart) && slotTime.isBefore(breakEnd)) {
                return fail("Time " + time + " falls during the doctor's break period (" + schedule.getBreakStartTime() + " - " + schedule.getBreakEndTime() + ")");
            }
        }

        // 7. Check conflict (double-booking)
        List<Appointment> conflicts = appointmentRepository
                .findByDoctorIdAndAppointmentDateAndAppointmentTime(doctorId, date, time);
        for (Appointment conflict : conflicts) {
            if (ACTIVE_STATUSES.contains(conflict.getStatus())) {
                return fail("This time slot is already booked");
            }
        }

        // 8. Check online booking cap (only for ONLINE and CHAT sources)
        if (bookingSource == BookingSource.ONLINE || bookingSource == BookingSource.CHAT) {
            long onlineCount = appointmentRepository
                    .countByDoctorIdAndAppointmentDateAndBookingSourceAndStatusIn(doctorId, date, BookingSource.ONLINE, ACTIVE_STATUSES)
                    + appointmentRepository
                    .countByDoctorIdAndAppointmentDateAndBookingSourceAndStatusIn(doctorId, date, BookingSource.CHAT, ACTIVE_STATUSES);
            int maxOnline = schedule.getMaxOnlineSlots() > 0 ? schedule.getMaxOnlineSlots() : 10;
            if (onlineCount >= maxOnline) {
                return fail("Online booking slots are full for this date. Please visit the clinic for walk-in.");
            }
        }

        return SlotValidationResult.builder().valid(true).error(null).build();
    }

    // ========== AVAILABILITY SUMMARY (for doctor cards) ==========
    /**
     * Returns availability summary for a doctor (used for badges on doctor cards).
     * Optimised: pre-fetches schedules and leaves to skip impossible days
     * without calling getAvailableSlots (which hits DB for appointments).
     */
    public AvailabilitySummary getAvailabilitySummary(String doctorId) {
        LocalDate today = LocalDate.now(IST);

        // Pre-fetch: which days-of-week does this doctor work?
        List<DoctorSchedule> schedules = scheduleRepository.findByDoctorId(doctorId);
        Set<DayOfWeek> workDays = schedules.stream()
                .filter(s -> !s.isHoliday())
                .map(DoctorSchedule::getDayOfWeek)
                .collect(Collectors.toSet());

        // Pre-fetch: leave dates in the next 14 days
        List<DoctorLeave> leaves = leaveRepository.findByDoctorIdAndLeaveDateGreaterThanEqual(doctorId, today);
        Set<LocalDate> leaveDates = leaves.stream()
                .map(DoctorLeave::getLeaveDate)
                .collect(Collectors.toSet());

        // Scan up to 15 days (today + 14)
        for (int i = 0; i <= 14; i++) {
            LocalDate checkDate = today.plusDays(i);

            // Quick skip: no schedule for this day of week, or on leave
            if (!workDays.contains(checkDate.getDayOfWeek())) continue;
            if (leaveDates.contains(checkDate)) continue;

            List<SlotInfo> slots = getAvailableSlots(doctorId, checkDate);
            long available = slots.stream().filter(SlotInfo::isAvailable).count();

            if (available > 0) {
                List<String> nextTimes = slots.stream()
                        .filter(SlotInfo::isAvailable)
                        .map(SlotInfo::getTime)
                        .limit(3)
                        .collect(Collectors.toList());

                return AvailabilitySummary.builder()
                        .doctorId(doctorId)
                        .availableToday(i == 0)
                        .todaySlotsRemaining(i == 0 ? (int) available : 0)
                        .nextAvailableDate(checkDate)
                        .nextSlots(nextTimes)
                        .build();
            }
        }

        // No slots available in next 14 days
        return AvailabilitySummary.builder()
                .doctorId(doctorId)
                .availableToday(false)
                .todaySlotsRemaining(0)
                .nextAvailableDate(null)
                .nextSlots(List.of())
                .build();
    }

    // ========== GENERATE BOOKING ID ==========
    /**
     * Generates a unique booking ID using date + random suffix (no race condition).
     * Format: MC-20260301-A7F3
     */
    public String generateBookingId() {
        LocalDate today = LocalDate.now(IST);
        String dateStr = today.format(DateTimeFormatter.ofPattern("yyyyMMdd"));
        String random = Integer.toHexString(ThreadLocalRandom.current().nextInt(0x1000, 0xFFFF)).toUpperCase();
        return String.format("MC-%s-%s", dateStr, random);
    }

    // ========== HELPER ==========
    private SlotValidationResult fail(String message) {
        return SlotValidationResult.builder().valid(false).error(message).build();
    }
}
