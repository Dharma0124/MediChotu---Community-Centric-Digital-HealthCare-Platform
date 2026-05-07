package com.myapps.healthcare.config;

import com.myapps.healthcare.model.*;
import com.myapps.healthcare.repository.AppointmentRepository;
import com.myapps.healthcare.repository.DoctorRepository;
import com.myapps.healthcare.repository.HospitalRepository;
import com.myapps.healthcare.repository.NotificationRepository;
import com.myapps.healthcare.repository.PatientRepository;
import com.myapps.healthcare.service.ReminderJobService;
import com.myapps.healthcare.service.SlotService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Description;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Registers Spring AI tool-call functions as beans.
 * Extracted from ChatController so @Bean lives in a @Configuration class (not @RestController).
 */
@Configuration
@RequiredArgsConstructor
@Slf4j
public class ChatFunctionConfig {

    private final DoctorRepository doctorRepository;
    private final HospitalRepository hospitalRepository;
    private final PatientRepository patientRepository;
    private final AppointmentRepository appointmentRepository;
    private final NotificationRepository notificationRepository;
    private final SlotService slotService;
    private final ReminderJobService reminderJobService;

    /** Get the email of the currently authenticated user (available on the request thread). */
    private String getAuthenticatedEmail() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof UserDetails ud) {
            return ud.getUsername();
        }
        return null;
    }

    /** Resolve the city a doctor belongs to (INDIVIDUAL → clinicCity, HOSPITAL → hospital.city). */
    private String resolveDoctorCity(Doctor d) {
        if (d.getDoctorType() == DoctorType.INDIVIDUAL) {
            return d.getClinicCity();
        }
        if (d.getHospitalId() != null) {
            return hospitalRepository.findById(d.getHospitalId())
                    .map(Hospital::getCity).orElse(null);
        }
        return d.getLocation();
    }

    /** Find doctors by specialty + optional city, handling both INDIVIDUAL and HOSPITAL types. */
    private List<Doctor> findDoctors(String specialty, String city) {
        List<Doctor> bySpecialty = doctorRepository.findBySpecialtyContainingIgnoreCase(specialty);
        if (city == null || city.isBlank()) return bySpecialty;

        return bySpecialty.stream().filter(d -> {
            String resolved = resolveDoctorCity(d);
            return resolved != null && resolved.toLowerCase().contains(city.toLowerCase());
        }).collect(Collectors.toList());
    }

    /** Build a structured map for a doctor (used to populate ChatToolContext). */
    private Map<String, Object> buildDoctorMap(Doctor d) {
        Map<String, Object> doc = new LinkedHashMap<>();
        doc.put("id", d.getId());
        doc.put("name", d.getFirstName() + " " + d.getLastName());
        doc.put("specialty", d.getSpecialty());
        doc.put("contact", d.getContact());
        String city = resolveDoctorCity(d);
        doc.put("city", city != null ? city : d.getLocation());
        doc.put("clinicName", d.getClinicName());
        doc.put("hospitalId", d.getHospitalId());
        doc.put("checkedIn", d.isCheckedIn());
        doc.put("latitude", d.getLatitude());
        doc.put("longitude", d.getLongitude());
        try {
            SlotService.AvailabilitySummary summary = slotService.getAvailabilitySummary(d.getId());
            doc.put("availableToday", summary.isAvailableToday());
            doc.put("todaySlotsRemaining", summary.getTodaySlotsRemaining());
            doc.put("nextAvailableDate", summary.getNextAvailableDate() != null
                    ? summary.getNextAvailableDate().toString() : null);
            doc.put("nextSlots", summary.getNextSlots());
        } catch (Exception e) {
            doc.put("availableToday", false);
            doc.put("todaySlotsRemaining", 0);
            doc.put("nextAvailableDate", null);
            doc.put("nextSlots", List.of());
        }
        return doc;
    }

    @Bean
    @Description("Search the hospital database for available doctors by specialty and optional city. Returns doctor details with available appointment slots.")
    public Function<DoctorSearchRequest, String> searchDoctors() {
        return request -> {
            log.info("🔍 searchDoctors called: specialty='{}', city='{}'", request.specialty(), request.city());
            
            List<Doctor> doctors = findDoctors(request.specialty(), request.city());

            if (doctors.isEmpty()) {
                String msg = "No " + request.specialty() + " doctors found";
                if (request.city() != null && !request.city().isBlank()) {
                    msg += " in " + request.city();
                }
                log.warn("⚠️ No doctors found for specialty: {}", request.specialty());
                return msg + ". Try searching without a city filter.";
            }

            log.info("✅ Found {} doctors for specialty: {}", doctors.size(), request.specialty());

            // Capture structured data for the ChatController to return as DOCTOR_LIST
            List<Map<String, Object>> structured = doctors.stream()
                    .map(this::buildDoctorMap).collect(Collectors.toList());
            ChatToolContext.get().setDoctors(structured);

            // Still return a text summary for Gemini to weave into its conversational reply
            return doctors.stream().map(d -> {
                StringBuilder sb = new StringBuilder();
                sb.append(String.format("Dr. %s %s (%s)", d.getFirstName(), d.getLastName(), d.getSpecialty()));
                sb.append(String.format(" | ID: %s", d.getId()));
                if (d.getContact() != null) sb.append(String.format(" | Contact: %s", d.getContact()));
                String resolvedCity = resolveDoctorCity(d);
                if (resolvedCity != null) sb.append(String.format(" | City: %s", resolvedCity));
                else if (d.getLocation() != null) sb.append(String.format(" | Location: %s", d.getLocation()));

                if (d.isCheckedIn()) sb.append(" | ✅ IN CLINIC NOW");

                try {
                    SlotService.AvailabilitySummary summary = slotService.getAvailabilitySummary(d.getId());
                    if (summary.isAvailableToday()) {
                        sb.append(String.format(" | Today: %d slots available (%s)",
                                summary.getTodaySlotsRemaining(),
                                String.join(", ", summary.getNextSlots())));
                    } else if (summary.getNextAvailableDate() != null) {
                        sb.append(String.format(" | Next available: %s (%s)",
                                summary.getNextAvailableDate(),
                                String.join(", ", summary.getNextSlots())));
                    } else {
                        sb.append(" | No slots available in next 14 days");
                    }
                } catch (Exception e) {
                    // slot lookup failure — skip
                    log.debug("Could not fetch slots for doctor {}: {}", d.getId(), e.getMessage());
                }

                return sb.toString();
            }).collect(Collectors.joining("\n"));
        };
    }

    @Bean
    @Description("Book an appointment for the patient with a specific doctor on a given date and time. Requires doctorId, date (YYYY-MM-DD), and time (HH:mm).")
    public Function<BookAppointmentRequest, String> bookAppointment() {
        return request -> {
            try {
                // Security: always use authenticated email (ignore AI-supplied patientEmail)
                String authenticatedEmail = getAuthenticatedEmail();
                if (authenticatedEmail == null) {
                    return "Authentication required to book appointments.";
                }

                Doctor doctor = doctorRepository.findById(request.doctorId()).orElse(null);
                if (doctor == null) return "Doctor not found. Please check the doctor ID.";

                Patient patient = patientRepository.findByEmail(authenticatedEmail).orElse(null);
                if (patient == null) return "Patient not found. Please register first.";

                LocalDate date = LocalDate.parse(request.date(), DateTimeFormatter.ISO_LOCAL_DATE);

                SlotService.SlotValidationResult validation = slotService.validateSlot(
                        request.doctorId(), date, request.time(), BookingSource.CHAT);
                if (!validation.isValid()) return "Cannot book: " + validation.getError();

                Appointment appointment = new Appointment();
                appointment.setBookingId(slotService.generateBookingId());
                appointment.setBookingSource(BookingSource.CHAT);
                appointment.setDoctorId(doctor.getId());
                appointment.setDoctorName(doctor.getFirstName() + " " + doctor.getLastName());
                appointment.setPatientId(patient.getId());
                appointment.setPatientName(patient.getFirstName() + " " + patient.getLastName());
                appointment.setAppointmentDate(date);
                appointment.setAppointmentTime(request.time());
                if (request.symptoms() != null) appointment.setSymptoms(request.symptoms());
                appointment.setStatus(AppointmentStatus.PENDING);

                Appointment saved = appointmentRepository.save(appointment);
                reminderJobService.upsertAppointmentReminder(saved);

                Notification notif = Notification.builder()
                        .userId(patient.getId())
                        .message("Appointment " + saved.getBookingId() + " booked via MediChotu with Dr. " +
                                doctor.getFirstName() + " " + doctor.getLastName() +
                                " on " + date + " at " + request.time())
                        .timestamp(LocalDateTime.now())
                        .build();
                notificationRepository.save(notif);

                // Capture structured booking data for rich card rendering
                Map<String, Object> bookingData = new LinkedHashMap<>();
                bookingData.put("bookingId", saved.getBookingId());
                bookingData.put("doctorName", "Dr. " + doctor.getFirstName() + " " + doctor.getLastName());
                bookingData.put("specialty", doctor.getSpecialty());
                bookingData.put("date", date.toString());
                bookingData.put("time", request.time());
                bookingData.put("status", "PENDING");
                String city = resolveDoctorCity(doctor);
                bookingData.put("location", city != null ? city : doctor.getLocation());
                ChatToolContext.get().setBooking(bookingData);

                return String.format("✅ Appointment booked successfully!\n" +
                                "Booking ID: %s\n" +
                                "Doctor: Dr. %s %s\n" +
                                "Date: %s\n" +
                                "Time: %s\n" +
                                "Status: PENDING (awaiting confirmation)\n" +
                                "You can track this in your dashboard.",
                        saved.getBookingId(), doctor.getFirstName(), doctor.getLastName(),
                        date, request.time());

            } catch (Exception e) {
                log.error("Chat booking failed: {}", e.getMessage());
                return "Booking failed: " + e.getMessage() + ". Please try again or book from the dashboard.";
            }
        };
    }

    // DTO records for Spring AI function calling
    public record DoctorSearchRequest(String specialty, String city) {}
    public record BookAppointmentRequest(String doctorId, String patientEmail, String date, String time, String symptoms) {}
}
