package com.myapps.healthcare.controller;

import com.myapps.healthcare.common.InvalidOperationException;
import com.myapps.healthcare.common.ResourceNotFoundException;
import com.myapps.healthcare.model.*;
import com.myapps.healthcare.repository.*;
import com.myapps.healthcare.service.DoctorManagementService;
import com.myapps.healthcare.service.NotificationService;
import com.myapps.healthcare.service.ReminderJobService;
import com.myapps.healthcare.service.SlotService;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeParseException;
import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/doctor")
@RequiredArgsConstructor
@Slf4j
public class DoctorController {

    private final DoctorRepository doctorRepository;
    private final DoctorScheduleRepository scheduleRepository;
    private final AppointmentRepository appointmentRepository;
    private final PatientRepository patientRepository;
    private final DoctorLeaveRepository leaveRepository;
    private final DoctorManagementService doctorManagementService;
    private final NotificationService notificationService;
    private final SlotService slotService;
    private final ReminderJobService reminderJobService;
    private final org.springframework.security.crypto.password.PasswordEncoder passwordEncoder;
    private final com.myapps.healthcare.service.GeocodingService geocodingService;

    private Doctor getLoggedInDoctor() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String email = ((UserDetails) auth.getPrincipal()).getUsername();
        return doctorRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("Doctor profile not found"));
    }

    // ==================== PROFILE ====================

    @GetMapping("/profile")
    public ResponseEntity<Doctor> getMyProfile() {
        return ResponseEntity.ok(getLoggedInDoctor());
    }

    @PutMapping("/profile/update")
    public ResponseEntity<?> updateProfile(@Valid @RequestBody ProfileUpdateRequest request) {
        Doctor me = getLoggedInDoctor();
        
        // Allow both INDIVIDUAL and HOSPITAL doctors to edit their personal/professional profile
        // Admin-only fields (hospitalId, doctorType, managedBy, email, password) cannot be changed here
        
        boolean profileChanged = false;
        
        // Personal & Professional Details (All doctors can edit)
        if (request.getFirstName() != null) { me.setFirstName(request.getFirstName()); profileChanged = true; }
        if (request.getLastName() != null) { me.setLastName(request.getLastName()); profileChanged = true; }
        if (request.getSpecialty() != null) { me.setSpecialty(request.getSpecialty()); profileChanged = true; }
        if (request.getSpecializations() != null) { me.setSpecializations(request.getSpecializations()); profileChanged = true; }
        if (request.getContact() != null) { me.setContact(request.getContact()); profileChanged = true; }
        if (request.getLocation() != null) { me.setLocation(request.getLocation()); profileChanged = true; }
        if (request.getAvailable() != null) { me.setAvailable(request.getAvailable()); profileChanged = true; }
        if (request.getLatitude() != null) { me.setLatitude(request.getLatitude()); profileChanged = true; }
        if (request.getLongitude() != null) { me.setLongitude(request.getLongitude()); profileChanged = true; }
        
        // Extended Profile Fields (Doctor-Editable)
        if (request.getGender() != null) { me.setGender(request.getGender()); profileChanged = true; }
        if (request.getDateOfBirth() != null) { me.setDateOfBirth(request.getDateOfBirth()); profileChanged = true; }
        if (request.getQualifications() != null) { me.setQualifications(request.getQualifications()); profileChanged = true; }
        if (request.getLicenseNumber() != null) { me.setLicenseNumber(request.getLicenseNumber()); profileChanged = true; }
        if (request.getYearsOfExperience() != null) { me.setYearsOfExperience(request.getYearsOfExperience()); profileChanged = true; }
        if (request.getBio() != null) { me.setBio(request.getBio()); profileChanged = true; }
        if (request.getLanguagesSpoken() != null) { me.setLanguagesSpoken(request.getLanguagesSpoken()); profileChanged = true; }
        if (request.getConsultationFee() != null && me.getDoctorType() == DoctorType.INDIVIDUAL) { 
            me.setConsultationFee(request.getConsultationFee()); 
            profileChanged = true; 
        }
        if (request.getEmergencyContactName() != null) { me.setEmergencyContactName(request.getEmergencyContactName()); profileChanged = true; }
        if (request.getEmergencyContactPhone() != null) { me.setEmergencyContactPhone(request.getEmergencyContactPhone()); profileChanged = true; }
        
        doctorRepository.save(me);
        
        // Notify receptionists of profile changes
        if (profileChanged) {
            doctorManagementService.notifyReceptionistsOfProfileChange(me);
        }
        
        return ResponseEntity.ok(me);
    }

    // ==================== CHECK-IN / CHECK-OUT ====================

    @PostMapping("/check-in")
    public ResponseEntity<?> checkIn() {
        Doctor me = getLoggedInDoctor();
        return ResponseEntity.ok(doctorManagementService.checkIn(me, null));
    }

    @PostMapping("/check-out")
    public ResponseEntity<?> checkOut() {
        Doctor me = getLoggedInDoctor();
        return ResponseEntity.ok(doctorManagementService.checkOut(me, null));
    }

    @GetMapping("/check-in/status")
    public ResponseEntity<?> getCheckInStatus() {
        Doctor me = getLoggedInDoctor();
        return ResponseEntity.ok(Map.of(
                "checkedIn", me.isCheckedIn(),
                "checkedInAt", me.getCheckedInAt() != null ? me.getCheckedInAt().toString() : "",
                "autoOfflineTime", me.getAutoOfflineTime() != null ? me.getAutoOfflineTime() : ""
        ));
    }

    // ==================== SCHEDULE ====================

    @GetMapping("/schedule")
    public ResponseEntity<List<DoctorSchedule>> getMySchedule() {
        Doctor me = getLoggedInDoctor();
        return ResponseEntity.ok(scheduleRepository.findByDoctorId(me.getId()));
    }

    @PostMapping("/schedule/update")
    public ResponseEntity<?> updateMySchedule(@Valid @RequestBody ScheduleRequest request) {
        Doctor me = getLoggedInDoctor();
        DoctorSchedule schedule = doctorManagementService.updateSchedule(
                me.getId(), request.getDayOfWeek(),
                request.getStartTime(), request.getEndTime(),
                request.getSlotDurationMinutes(), request.isHoliday(),
                request.getBreakStartTime(), request.getBreakEndTime(),
                request.getMaxOnlineSlots());
        return ResponseEntity.ok(schedule);
    }

    // ==================== DOCTOR LEAVE ====================

    @GetMapping("/leave")
    public ResponseEntity<?> getMyLeaves() {
        Doctor me = getLoggedInDoctor();
        List<DoctorLeave> leaves = leaveRepository.findByDoctorIdAndLeaveDateGreaterThanEqual(me.getId(), LocalDate.now());
        return ResponseEntity.ok(leaves);
    }

    @PostMapping("/leave")
    public ResponseEntity<?> addLeave(@RequestBody LeaveRequest request) {
        Doctor me = getLoggedInDoctor();
        DoctorLeave leave = doctorManagementService.addLeaveNotifyingReceptionists(me, request.getLeaveDate(), request.getReason());
        return ResponseEntity.ok(Map.of(
                "message", "Leave added for " + request.getLeaveDate() + ". Affected appointments have been cancelled and patients notified.",
                "leave", leave
        ));
    }

    @DeleteMapping("/leave/{leaveDate}")
    public ResponseEntity<?> removeLeave(@PathVariable String leaveDate) {
        Doctor me = getLoggedInDoctor();
        LocalDate date;
        try {
            date = LocalDate.parse(leaveDate);
        } catch (DateTimeParseException e) {
            throw new InvalidOperationException("Invalid date format. Use YYYY-MM-DD.");
        }
        doctorManagementService.removeLeave(me.getId(), date);
        return ResponseEntity.ok("Leave removed for " + leaveDate);
    }

    // ==================== APPOINTMENTS ====================

    @GetMapping("/appointments")
    public ResponseEntity<?> getMyAppointments(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "100") int size) {
        Doctor me = getLoggedInDoctor();
        return ResponseEntity.ok(appointmentRepository.findByDoctorId(
                me.getId(), org.springframework.data.domain.PageRequest.of(page, Math.min(size, 200))).getContent());
    }

    /**
     * Today's patient list — all active appointments for today, sorted by time.
     * Used by the doctor dashboard's "Today's Patients" view.
     */
    @GetMapping("/appointments/today")
    public ResponseEntity<?> getTodayPatients() {
        Doctor me = getLoggedInDoctor();
        LocalDate today = LocalDate.now();
        List<Appointment> todayAppts = appointmentRepository.findByDoctorIdAndAppointmentDate(me.getId(), today)
                .stream()
                .filter(a -> a.getStatus() == AppointmentStatus.PENDING
                        || a.getStatus() == AppointmentStatus.CONFIRMED
                        || a.getStatus() == AppointmentStatus.COMPLETED)
                .sorted(Comparator.comparing(Appointment::getAppointmentTime))
                .collect(Collectors.toList());
        return ResponseEntity.ok(todayAppts);
    }

    // Walk-in booking — now supports phone OR email-based patient lookup
    @PostMapping("/appointments/book")
    public ResponseEntity<?> bookWalkInAppointment(@Valid @RequestBody WalkInBookingRequest request) {
        Doctor me = getLoggedInDoctor();
        if (me.getDoctorType() != DoctorType.INDIVIDUAL) {
            return ResponseEntity.badRequest().body("Only individual clinic doctors can book walk-in appointments.");
        }

        Appointment saved = doctorManagementService.bookWalkIn(me,
                request.getPatientPhone(), request.getPatientEmail(),
                request.getAppointmentDate(), request.getAppointmentTime(),
                request.getSymptoms(), request.getAllergies(),
                request.getPreExistingConditions(), request.getVisitPriority(), null);

        return ResponseEntity.ok(saved);
    }

    @PutMapping("/appointments/{appointmentId}/cancel")
    public ResponseEntity<?> cancelAppointment(@PathVariable String appointmentId) {
        Doctor me = getLoggedInDoctor();
        if (me.getDoctorType() != DoctorType.INDIVIDUAL) {
            return ResponseEntity.badRequest().body("Hospital doctors should contact their receptionist.");
        }

        Appointment appointment = appointmentRepository.findById(appointmentId).orElse(null);
        if (appointment == null) return ResponseEntity.badRequest().body("Appointment not found.");
        if (!appointment.getDoctorId().equals(me.getId())) return ResponseEntity.status(403).body("Not your appointment.");
        if (appointment.getStatus() == AppointmentStatus.CANCELLED) return ResponseEntity.badRequest().body("Already cancelled.");
        if (appointment.getStatus() == AppointmentStatus.COMPLETED) return ResponseEntity.badRequest().body("Cannot cancel a completed appointment.");

        appointment.setStatus(AppointmentStatus.CANCELLED);
        appointmentRepository.save(appointment);
        reminderJobService.cancelAppointmentReminder(appointment.getId(), "Appointment cancelled by doctor");

        String bookingRef = appointment.getBookingId() != null ? " (" + appointment.getBookingId() + ")" : "";
        notificationService.notify(appointment.getPatientId(),
                "Your appointment" + bookingRef +
                        " with Dr. " + appointment.getDoctorName() +
                        " on " + appointment.getAppointmentDate() + " at " + appointment.getAppointmentTime() + " was cancelled by the clinic.");

        return ResponseEntity.ok(appointment);
    }

    // ==================== CLINIC INFO ====================

    @GetMapping("/clinic")
    public ResponseEntity<?> getClinicInfo() {
        Doctor me = getLoggedInDoctor();
        if (me.getDoctorType() != DoctorType.INDIVIDUAL) {
            return ResponseEntity.badRequest().body("Only individual doctors have clinic info.");
        }
        ClinicInfo clinic = new ClinicInfo();
        clinic.setClinicName(me.getClinicName());
        clinic.setClinicAddress(me.getClinicAddress());
        clinic.setClinicContact(me.getClinicContact());
        clinic.setClinicCity(me.getClinicCity());
        return ResponseEntity.ok(clinic);
    }

    @PutMapping("/clinic/update")
    public ResponseEntity<?> updateClinicInfo(@Valid @RequestBody ClinicUpdateRequest request) {
        Doctor me = getLoggedInDoctor();
        if (me.getDoctorType() != DoctorType.INDIVIDUAL) {
            return ResponseEntity.badRequest().body("Only individual doctors can update clinic info.");
        }
        if (request.getClinicName() != null) me.setClinicName(request.getClinicName());
        if (request.getClinicAddress() != null) me.setClinicAddress(request.getClinicAddress());
        if (request.getClinicContact() != null) me.setClinicContact(request.getClinicContact());
        if (request.getClinicCity() != null) me.setClinicCity(request.getClinicCity());
        if (request.getLatitude() != null) me.setLatitude(request.getLatitude());
        if (request.getLongitude() != null) me.setLongitude(request.getLongitude());
        // Geocode fallback: derive lat/lng from clinic address if not provided
        if ((me.getLatitude() == null || me.getLongitude() == null)
                && me.getClinicAddress() != null && me.getClinicCity() != null) {
            try {
                double[] coords = geocodingService.forwardGeocode(me.getClinicAddress() + ", " + me.getClinicCity() + ", India");
                if (coords != null) { me.setLatitude(coords[0]); me.setLongitude(coords[1]); }
            } catch (Exception e) { log.debug("Geocoding failed for clinic update: {}", e.getMessage()); }
        }
        doctorRepository.save(me);
        return ResponseEntity.ok("Clinic info updated successfully.");
    }

    // ==================== PATIENT MANAGEMENT ====================

    /**
     * Phone-first patient lookup for walk-in flow.
     * Returns patient info if found, 404 if not (triggers quick-register on frontend).
     */
    @GetMapping("/patients/lookup")
    public ResponseEntity<?> lookupPatient(
            @RequestParam(required = false) String email,
            @RequestParam(required = false) String phone) {
        Doctor me = getLoggedInDoctor();
        if (me.getDoctorType() != DoctorType.INDIVIDUAL) {
            return ResponseEntity.badRequest().body("Only individual clinic doctors can look up patients.");
        }
        if ((phone == null || phone.isBlank()) && (email == null || email.isBlank())) {
            return ResponseEntity.badRequest().body("Provide 'phone' or 'email' parameter.");
        }

        Map<String, Object> result = doctorManagementService.lookupPatientInfo(phone, email);
        if (result == null) {
            return ResponseEntity.status(404).body("No registered patient found.");
        }
        return ResponseEntity.ok(result);
    }

    /**
     * Quick-register: create a minimal patient record for a walk-in who isn't registered.
     * Sets a random placeholder password (patient can later set their own via forgot-password).
     */
    @PostMapping("/patients/quick-register")
    public ResponseEntity<?> quickRegisterPatient(@Valid @RequestBody QuickRegisterRequest request) {
        Doctor me = getLoggedInDoctor();
        if (me.getDoctorType() != DoctorType.INDIVIDUAL) {
            return ResponseEntity.badRequest().body("Only individual clinic doctors can register walk-in patients.");
        }

        Patient saved = doctorManagementService.quickRegister(
                request.getFirstName(), request.getLastName(),
                request.getPhone(), request.getEmail(),
                request.getGender(), request.getAge(), null);

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("id", saved.getId());
        result.put("name", saved.getFirstName() + " " + (saved.getLastName() != null ? saved.getLastName() : ""));
        result.put("contactNumber", saved.getContactNumber());
        result.put("message", "Patient registered. They can set a password later via forgot-password.");
        return ResponseEntity.ok(result);
    }

    @GetMapping("/patients")
    public ResponseEntity<?> getMyPatients() {
        Doctor me = getLoggedInDoctor();
        if (me.getDoctorType() != DoctorType.INDIVIDUAL) {
            return ResponseEntity.badRequest().body("Only individual clinic doctors have a direct patient list.");
        }

        List<Appointment> allApps = appointmentRepository.findByDoctorId(me.getId());
        Set<String> patientIds = allApps.stream().map(Appointment::getPatientId).collect(Collectors.toSet());

        Map<String, Patient> patientMap = new HashMap<>();
        patientRepository.findAllById(patientIds).forEach(p -> patientMap.put(p.getId(), p));

        List<Map<String, Object>> patientList = new ArrayList<>();
        for (String pid : patientIds) {
            Patient p = patientMap.get(pid);
            if (p != null) {
                Map<String, Object> info = new LinkedHashMap<>();
                info.put("id", p.getId());
                info.put("name", p.getFirstName() + " " + p.getLastName());
                info.put("email", p.getEmail());
                info.put("contact", p.getContactNumber());
                info.put("gender", p.getGender());
                info.put("age", p.getAge());
                long total = allApps.stream().filter(a -> a.getPatientId().equals(pid)).count();
                long completed = allApps.stream().filter(a -> a.getPatientId().equals(pid) && a.getStatus() == AppointmentStatus.COMPLETED).count();
                info.put("totalAppointments", total);
                info.put("completedAppointments", completed);
                patientList.add(info);
            }
        }
        return ResponseEntity.ok(patientList);
    }

    // ==================== DTOs ====================

    @Data static class ScheduleRequest {
        private DayOfWeek dayOfWeek;
        private String startTime;
        private String endTime;
        private int slotDurationMinutes;
        private boolean isHoliday;
        // New fields for slot system
        private String breakStartTime;
        private String breakEndTime;
        private int maxOnlineSlots;
    }

    @Data static class LeaveRequest {
        @NotNull private LocalDate leaveDate;
        private String reason;
    }

    @Data static class ClinicInfo {
        private String clinicName;
        private String clinicAddress;
        private String clinicContact;
        private String clinicCity;
    }

    @Data static class ClinicUpdateRequest {
        @jakarta.validation.constraints.Size(max = 200) private String clinicName;
        @jakarta.validation.constraints.Size(max = 500) private String clinicAddress;
        @jakarta.validation.constraints.Size(max = 15) private String clinicContact;
        @jakarta.validation.constraints.Size(max = 100) private String clinicCity;
        private Double latitude;
        private Double longitude;
    }

    @Data static class ProfileUpdateRequest {
        // Personal & Professional Details (All doctors can edit)
        @jakarta.validation.constraints.Size(max = 100) private String firstName;
        @jakarta.validation.constraints.Size(max = 100) private String lastName;
        @jakarta.validation.constraints.Size(max = 100) private String specialty;
        @jakarta.validation.constraints.Size(max = 500) private String specializations; // Sub-specialties
        @jakarta.validation.constraints.Size(max = 15) private String contact;
        @jakarta.validation.constraints.Size(max = 200) private String location;
        private Boolean available;
        private Double latitude;
        private Double longitude;
        
        // Extended Profile Fields
        @jakarta.validation.constraints.Size(max = 20) private String gender; // MALE, FEMALE, OTHER
        @jakarta.validation.constraints.Size(max = 10) private String dateOfBirth; // YYYY-MM-DD
        @jakarta.validation.constraints.Size(max = 500) private String qualifications; // MBBS, MD, DM (comma-separated)
        @jakarta.validation.constraints.Size(max = 50) private String licenseNumber; // Medical license/registration
        private Integer yearsOfExperience;
        @jakarta.validation.constraints.Size(max = 1000) private String bio; // Professional bio
        @jakarta.validation.constraints.Size(max = 200) private String languagesSpoken; // Languages (comma-separated)
        private Double consultationFee; // For INDIVIDUAL doctors only
        @jakarta.validation.constraints.Size(max = 100) private String emergencyContactName;
        @jakarta.validation.constraints.Size(max = 15) private String emergencyContactPhone;
    }

    @Data static class WalkInBookingRequest {
        private String patientPhone;  // Primary lookup (phone-first)
        @Email(message = "Invalid email format")
        private String patientEmail;  // Fallback lookup
        @NotNull(message = "Appointment date is required")
        private LocalDate appointmentDate;
        @NotBlank(message = "Appointment time is required")
        @Pattern(regexp = "\\d{2}:\\d{2}", message = "Time must be in HH:mm format")
        private String appointmentTime;
        private String symptoms;
        private String allergies;
        private String preExistingConditions;
        private VisitPriority visitPriority;
    }

    @Data static class QuickRegisterRequest {
        @NotBlank(message = "First name is required")
        private String firstName;
        private String lastName;
        @NotBlank(message = "Phone number is required")
        private String phone;
        @Email(message = "Invalid email format")
        private String email;   // Optional for walk-ins
        private String gender;
        private int age;
    }
}