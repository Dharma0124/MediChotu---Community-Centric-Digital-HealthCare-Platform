package com.myapps.healthcare.controller;

import com.myapps.healthcare.common.ResourceNotFoundException;
import com.myapps.healthcare.common.UnauthorizedException;
import com.myapps.healthcare.model.*;
import com.myapps.healthcare.repository.*;
import com.myapps.healthcare.service.DoctorManagementService;
import com.myapps.healthcare.service.GeocodingService;
import com.myapps.healthcare.service.SlotService;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/hospital")
@RequiredArgsConstructor
@Slf4j
public class HospitalController {

    private final DoctorRepository doctorRepository;
    private final ReceptionistRepository receptionistRepository;
    private final AppointmentRepository appointmentRepository;
    private final DoctorScheduleRepository scheduleRepository;
    private final HospitalRepository hospitalRepository;
    private final DoctorLeaveRepository leaveRepository;
    private final PatientRepository patientRepository;
    private final DoctorManagementService doctorManagementService;
    private final SlotService slotService;
    private final PasswordEncoder passwordEncoder;
    private final GeocodingService geocodingService;

    private Receptionist getLoggedInReceptionist() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String email = ((UserDetails) auth.getPrincipal()).getUsername();
        return receptionistRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("Receptionist profile not found"));
    }

    private Doctor getVerifiedDoctor(String doctorId, Receptionist admin) {
        Doctor doctor = doctorRepository.findById(doctorId)
                .orElseThrow(() -> new ResourceNotFoundException("Doctor not found"));
        if (!admin.getHospitalId().equals(doctor.getHospitalId())) {
            throw new UnauthorizedException("Access Denied: Doctor not in your hospital");
        }
        return doctor;
    }

    // ==================== PROFILE ====================

    @GetMapping("/profile")
    public ResponseEntity<ReceptionistProfileResponse> getProfile() {
        Receptionist admin = getLoggedInReceptionist();
        Hospital hospital = hospitalRepository.findById(admin.getHospitalId())
                .orElseThrow(() -> new ResourceNotFoundException("Hospital data not found"));

        ReceptionistProfileResponse response = new ReceptionistProfileResponse();
        response.setEmail(admin.getEmail());
        response.setDesignation(admin.getDesignation());
        response.setHospitalId(hospital.getId());
        response.setHospitalName(hospital.getName());
        return ResponseEntity.ok(response);
    }

    // --- Hospital details for receptionist ---
    @GetMapping("/details")
    public ResponseEntity<Hospital> getHospitalDetails() {
        Receptionist admin = getLoggedInReceptionist();
        Hospital hospital = hospitalRepository.findById(admin.getHospitalId())
                .orElseThrow(() -> new ResourceNotFoundException("Hospital not found"));
        return ResponseEntity.ok(hospital);
    }

    // ==================== DOCTOR MANAGEMENT ====================

    @GetMapping("/doctors/all-directory")
    public ResponseEntity<List<Doctor>> getAllHospitalDoctors() {
        Receptionist admin = getLoggedInReceptionist();
        return ResponseEntity.ok(doctorRepository.findByHospitalId(admin.getHospitalId()));
    }

    @GetMapping("/doctors/my-department")
    public ResponseEntity<List<Doctor>> getMyDoctors() {
        Receptionist admin = getLoggedInReceptionist();
        return ResponseEntity.ok(doctorRepository.findByHospitalIdAndManagedBy(
                admin.getHospitalId(), admin.getEmail()
        ));
    }

    @PostMapping("/doctors/add")
    public ResponseEntity<?> addDoctor(@Valid @RequestBody DoctorRequest request) {
        Receptionist admin = getLoggedInReceptionist();
        if (doctorRepository.findByEmail(request.getEmail()).isPresent()) {
            return ResponseEntity.badRequest().body("Error: Doctor email already exists.");
        }
        Doctor doctor = new Doctor();
        doctor.setFirstName(request.getFirstName());
        doctor.setLastName(request.getLastName());
        doctor.setEmail(request.getEmail());
        doctor.setSpecialty(request.getSpecialty());
        doctor.setContact(request.getContact());
        doctor.setDoctorType(DoctorType.HOSPITAL);
        doctor.setHospitalId(admin.getHospitalId());
        doctor.setManagedBy(admin.getEmail());

        String rawPassword = (request.getPassword() != null && !request.getPassword().isEmpty())
                ? request.getPassword()
                : "Hospital123";
        doctor.setPassword(passwordEncoder.encode(rawPassword));
        doctor.setAvailable(true);
        doctorRepository.save(doctor);
        return ResponseEntity.ok("Doctor added successfully.");
    }

    @GetMapping("/doctors/{id}")
    public ResponseEntity<?> getDoctorDetails(@PathVariable String id) {
        Receptionist admin = getLoggedInReceptionist();
        Doctor doctor = getVerifiedDoctor(id, admin);
        return ResponseEntity.ok(doctor);
    }

    @PutMapping("/doctors/{id}/update")
    public ResponseEntity<?> updateDoctorDetails(@PathVariable String id, @Valid @RequestBody DoctorUpdateRequest request) {
        Receptionist admin = getLoggedInReceptionist();
        Doctor doctor = getVerifiedDoctor(id, admin);

        if (doctor.getManagedBy() == null || !doctor.getManagedBy().equals(admin.getEmail())) {
            return ResponseEntity.status(403).body("Access Denied: You don't manage this doctor.");
        }

        // Admin can update hospital-specific fields and basic profile info
        // Note: Doctor can also update these via their own endpoint with different permissions
        
        if (request.getFirstName() != null) doctor.setFirstName(request.getFirstName());
        if (request.getLastName() != null) doctor.setLastName(request.getLastName());
        if (request.getSpecialty() != null) doctor.setSpecialty(request.getSpecialty());
        if (request.getSpecializations() != null) doctor.setSpecializations(request.getSpecializations());
        if (request.getContact() != null) doctor.setContact(request.getContact());
        if (request.getLocation() != null) doctor.setLocation(request.getLocation());
        if (request.getAvailable() != null) doctor.setAvailable(request.getAvailable());
        
        // Admin-only: Hospital assignment fields
        if (request.getHospitalId() != null) doctor.setHospitalId(request.getHospitalId());
        if (request.getManagedBy() != null) doctor.setManagedBy(request.getManagedBy());
        
        // Extended Profile (Admin can also update)
        if (request.getGender() != null) doctor.setGender(request.getGender());
        if (request.getDateOfBirth() != null) doctor.setDateOfBirth(request.getDateOfBirth());
        if (request.getQualifications() != null) doctor.setQualifications(request.getQualifications());
        if (request.getLicenseNumber() != null) doctor.setLicenseNumber(request.getLicenseNumber());
        if (request.getYearsOfExperience() != null) doctor.setYearsOfExperience(request.getYearsOfExperience());
        if (request.getBio() != null) doctor.setBio(request.getBio());
        if (request.getLanguagesSpoken() != null) doctor.setLanguagesSpoken(request.getLanguagesSpoken());
        if (request.getConsultationFee() != null && doctor.getDoctorType() == DoctorType.INDIVIDUAL) {
            doctor.setConsultationFee(request.getConsultationFee());
        }
        if (request.getEmergencyContactName() != null) doctor.setEmergencyContactName(request.getEmergencyContactName());
        if (request.getEmergencyContactPhone() != null) doctor.setEmergencyContactPhone(request.getEmergencyContactPhone());

        doctorRepository.save(doctor);
        return ResponseEntity.ok(doctor);
    }

    // ==================== DOCTOR CHECK-IN / CHECK-OUT ====================

    @PostMapping("/doctors/{id}/check-in")
    public ResponseEntity<?> checkInDoctor(@PathVariable String id) {
        Receptionist admin = getLoggedInReceptionist();
        Doctor doctor = getVerifiedDoctor(id, admin);
        return ResponseEntity.ok(doctorManagementService.checkIn(doctor, admin.getId()));
    }

    @PostMapping("/doctors/{id}/check-out")
    public ResponseEntity<?> checkOutDoctor(@PathVariable String id) {
        Receptionist admin = getLoggedInReceptionist();
        Doctor doctor = getVerifiedDoctor(id, admin);
        return ResponseEntity.ok(doctorManagementService.checkOut(doctor, admin.getId()));
    }

    // ==================== SCHEDULE ====================

    @GetMapping("/doctors/{id}/schedule")
    public ResponseEntity<?> getDoctorSchedule(@PathVariable String id) {
        Receptionist admin = getLoggedInReceptionist();
        getVerifiedDoctor(id, admin);
        return ResponseEntity.ok(scheduleRepository.findByDoctorId(id));
    }

    @PostMapping("/schedule/update")
    public ResponseEntity<?> updateSchedule(@RequestBody ScheduleRequest request) {
        Receptionist admin = getLoggedInReceptionist();
        Doctor doctor = getVerifiedDoctor(request.getDoctorId(), admin);

        if (doctor.getManagedBy() == null || !doctor.getManagedBy().equals(admin.getEmail())) {
            return ResponseEntity.status(403).body("Access Denied: You don't manage this doctor.");
        }

        DoctorSchedule schedule = doctorManagementService.updateSchedule(
                request.getDoctorId(), request.getDayOfWeek(),
                request.getStartTime(), request.getEndTime(),
                request.getSlotDurationMinutes(), request.isHoliday(),
                request.getBreakStartTime(), request.getBreakEndTime(),
                request.getMaxOnlineSlots());
        return ResponseEntity.ok(schedule);
    }

    // ==================== DOCTOR LEAVE ====================

    @GetMapping("/doctors/{id}/leave")
    public ResponseEntity<?> getDoctorLeaves(@PathVariable String id) {
        Receptionist admin = getLoggedInReceptionist();
        getVerifiedDoctor(id, admin);
        return ResponseEntity.ok(leaveRepository.findByDoctorIdAndLeaveDateGreaterThanEqual(id, LocalDate.now()));
    }

    @PostMapping("/doctors/{id}/leave")
    public ResponseEntity<?> addDoctorLeave(@PathVariable String id, @RequestBody LeaveRequest request) {
        Receptionist admin = getLoggedInReceptionist();
        Doctor doctor = getVerifiedDoctor(id, admin);

        DoctorLeave leave = doctorManagementService.addLeaveWithNotification(doctor, request.getLeaveDate(), request.getReason(), admin.getId());
        return ResponseEntity.ok(Map.of(
                "message", "Leave added for Dr. " + doctor.getFirstName() + " on " + request.getLeaveDate(),
                "leave", leave
        ));
    }

    @DeleteMapping("/doctors/{id}/leave/{leaveDate}")
    public ResponseEntity<?> removeDoctorLeave(@PathVariable String id, @PathVariable String leaveDate) {
        Receptionist admin = getLoggedInReceptionist();
        getVerifiedDoctor(id, admin);
        LocalDate date = LocalDate.parse(leaveDate);
        doctorManagementService.removeLeave(id, date);
        return ResponseEntity.ok("Leave removed for " + leaveDate);
    }

    // ==================== WALK-IN BOOKING (Receptionist) ====================

    /**
     * Phone-first patient lookup for walk-in flow (receptionists).
     */
    @GetMapping("/patients/lookup")
    public ResponseEntity<?> lookupPatient(
            @RequestParam(required = false) String phone,
            @RequestParam(required = false) String email) {
        getLoggedInReceptionist(); // auth check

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
     * Quick-register: create a minimal patient record for walk-in.
     */
    @PostMapping("/patients/quick-register")
    public ResponseEntity<?> quickRegisterPatient(@RequestBody QuickRegisterRequest request) {
        Receptionist admin = getLoggedInReceptionist(); // auth check

        Patient saved = doctorManagementService.quickRegister(
                request.getFirstName(), request.getLastName(),
                request.getPhone(), request.getEmail(),
                request.getGender(), request.getAge(), admin.getId());

        return ResponseEntity.ok(Map.of(
                "id", saved.getId(),
                "name", saved.getFirstName() + " " + (saved.getLastName() != null ? saved.getLastName() : ""),
                "contactNumber", saved.getContactNumber(),
                "message", "Patient registered successfully."
        ));
    }

    @PostMapping("/doctors/{id}/appointments/walk-in")
    public ResponseEntity<?> bookWalkIn(@PathVariable String id, @RequestBody WalkInRequest request) {
        Receptionist admin = getLoggedInReceptionist();
        Doctor doctor = getVerifiedDoctor(id, admin);

        Appointment saved = doctorManagementService.bookWalkIn(doctor,
                request.getPatientPhone(), request.getPatientEmail(),
                request.getAppointmentDate(), request.getAppointmentTime(),
                request.getSymptoms(), null, null, null, admin.getId());

        return ResponseEntity.ok(saved);
    }

    // ==================== APPOINTMENTS ====================

    @GetMapping("/doctors/{id}/appointments")
    public ResponseEntity<?> getDoctorAppointments(
            @PathVariable String id,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "100") int size) {
        Receptionist admin = getLoggedInReceptionist();
        getVerifiedDoctor(id, admin);
        return ResponseEntity.ok(appointmentRepository.findByDoctorId(
                id, org.springframework.data.domain.PageRequest.of(page, Math.min(size, 200))).getContent());
    }

    // ==================== LOCATION ====================

    @PutMapping("/location")
    public ResponseEntity<?> updateHospitalLocation(@Valid @RequestBody LocationUpdateRequest request) {
        Receptionist admin = getLoggedInReceptionist();
        Hospital hospital = hospitalRepository.findById(admin.getHospitalId())
                .orElseThrow(() -> new ResourceNotFoundException("Hospital not found"));
        if (request.getLatitude() != null) hospital.setLatitude(request.getLatitude());
        if (request.getLongitude() != null) hospital.setLongitude(request.getLongitude());
        if (request.getAddress() != null) hospital.setAddress(request.getAddress());
        if (request.getCity() != null) hospital.setCity(request.getCity());
        if (request.getState() != null) hospital.setState(request.getState());
        if (request.getContactNumber() != null) hospital.setContactNumber(request.getContactNumber());
        if (request.getHospitalType() != null) hospital.setHospitalType(request.getHospitalType());
        if (request.getTotalBeds() != null) hospital.setTotalBeds(request.getTotalBeds());
        if (request.getEmergencyServices() != null) hospital.setEmergencyServices(request.getEmergencyServices());
        if (request.getRegistrationDocument() != null) hospital.setRegistrationDocument(request.getRegistrationDocument());
        // Geocode fallback: derive lat/lng from address if not explicitly provided
        if ((hospital.getLatitude() == null || hospital.getLongitude() == null)
                && hospital.getAddress() != null && hospital.getCity() != null) {
            try {
                String query = hospital.getAddress() + ", " + hospital.getCity()
                        + (hospital.getState() != null ? ", " + hospital.getState() : "") + ", India";
                double[] coords = geocodingService.forwardGeocode(query);
                if (coords != null) { hospital.setLatitude(coords[0]); hospital.setLongitude(coords[1]); }
            } catch (Exception e) { log.debug("Geocoding failed for hospital location update: {}", e.getMessage()); }
        }
        hospitalRepository.save(hospital);
        return ResponseEntity.ok(hospital);
    }

    // ==================== DTOs ====================

    @Data static class LocationUpdateRequest {
        private Double latitude; private Double longitude;
        @Size(max = 500) private String address;
        @Size(max = 100) private String city;
        @Size(max = 100) private String state;
        @Size(max = 15) private String contactNumber;
        @Size(max = 50) private String hospitalType;
        private Integer totalBeds; private Boolean emergencyServices;
        @Size(max = 1000) private String registrationDocument;
    }

    @Data static class DoctorUpdateRequest {
        // Basic Profile (Both admin and doctor can edit)
        @Size(max = 100) private String firstName;
        @Size(max = 100) private String lastName;
        @Size(max = 100) private String specialty;
        @Size(max = 500) private String specializations;
        @Size(max = 15) private String contact;
        @Size(max = 200) private String location;
        private Boolean available;
        
        // Admin-Only: Hospital Assignment
        @Size(max = 100) private String hospitalId;
        @Size(max = 100) private String managedBy;
        
        // Extended Profile
        @Size(max = 20) private String gender;
        @Size(max = 10) private String dateOfBirth;
        @Size(max = 500) private String qualifications;
        @Size(max = 50) private String licenseNumber;
        private Integer yearsOfExperience;
        @Size(max = 1000) private String bio;
        @Size(max = 200) private String languagesSpoken;
        private Double consultationFee;
        @Size(max = 100) private String emergencyContactName;
        @Size(max = 15) private String emergencyContactPhone;
    }

    @Data static class ReceptionistProfileResponse {
        private String email; private String designation;
        private String hospitalId; private String hospitalName;
    }

    @Data static class DoctorRequest {
        @NotBlank(message = "First name is required") @Size(max = 100) private String firstName;
        @NotBlank(message = "Last name is required") @Size(max = 100) private String lastName;
        @NotBlank(message = "Email is required") @Email(message = "Invalid email") private String email;
        @NotBlank(message = "Specialty is required") @Size(max = 100) private String specialty;
        @Size(max = 15) private String contact;
        @Size(min = 8, max = 128, message = "Password must be 8-128 characters") private String password;
    }

    @Data static class ScheduleRequest {
        private String doctorId;
        private DayOfWeek dayOfWeek;
        private String startTime;
        private String endTime;
        private int slotDurationMinutes;
        private boolean isHoliday;
        // New fields
        private String breakStartTime;
        private String breakEndTime;
        private int maxOnlineSlots;
    }

    @Data static class LeaveRequest {
        @NotNull private LocalDate leaveDate;
        private String reason;
    }

    @Data static class WalkInRequest {
        private String patientPhone;  // Primary lookup
        private String patientEmail;  // Fallback
        private LocalDate appointmentDate;
        private String appointmentTime;
        private String symptoms;
    }

    @Data static class QuickRegisterRequest {
        private String firstName;
        private String lastName;
        private String phone;
        private String email;
        private String gender;
        private int age;
    }
}