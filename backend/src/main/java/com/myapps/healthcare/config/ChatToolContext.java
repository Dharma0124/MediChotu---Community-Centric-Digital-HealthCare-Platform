package com.myapps.healthcare.config;

import java.util.List;
import java.util.Map;

/**
 * ThreadLocal holder that captures structured data produced by AI tool-call
 * functions (searchDoctors, bookAppointment) so the ChatController can return
 * rich typed responses (DOCTOR_LIST, BOOKING_CONFIRMATION) instead of plain text.
 */
public class ChatToolContext {

    private static final ThreadLocal<ChatToolContext> HOLDER = ThreadLocal.withInitial(ChatToolContext::new);

    private List<Map<String, Object>> doctors;
    private Map<String, Object> booking;

    public static ChatToolContext get() {
        return HOLDER.get();
    }

    public static void clear() {
        HOLDER.remove();
    }

    // --- doctors ---
    public List<Map<String, Object>> getDoctors() { return doctors; }
    public void setDoctors(List<Map<String, Object>> doctors) { this.doctors = doctors; }
    public boolean hasDoctors() { return doctors != null && !doctors.isEmpty(); }

    // --- booking ---
    public Map<String, Object> getBooking() { return booking; }
    public void setBooking(Map<String, Object> booking) { this.booking = booking; }
    public boolean hasBooking() { return booking != null && !booking.isEmpty(); }
}
