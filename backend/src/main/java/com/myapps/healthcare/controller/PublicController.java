package com.myapps.healthcare.controller;

import com.myapps.healthcare.common.ResourceNotFoundException;
import com.myapps.healthcare.model.Doctor;
import com.myapps.healthcare.model.Hospital;
import com.myapps.healthcare.model.Review;
import com.myapps.healthcare.repository.DoctorRepository;
import com.myapps.healthcare.repository.HospitalRepository;
import com.myapps.healthcare.repository.ReviewRepository;
import com.myapps.healthcare.service.GeocodingService;
import com.myapps.healthcare.service.SlotService;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/public")
@RequiredArgsConstructor
public class PublicController {

    private final DoctorRepository doctorRepository;
    private final HospitalRepository hospitalRepository;
    private final ReviewRepository reviewRepository;
    private final SlotService slotService;
    private final GeocodingService geocodingService;

    // --- 1. Get ALL Doctors with enriched info (Individual + Hospital) ---
    @GetMapping("/doctors/all")
    public List<DoctorResponse> getAllDoctors() {
        return doctorRepository.findAll().stream()
                .map(this::enrichDoctorResponse)
                .collect(Collectors.toList());
    }

    // --- Helper: Enrich doctor response with clinic or hospital info ---
    private DoctorResponse enrichDoctorResponse(Doctor doc) {
        DoctorResponse response = new DoctorResponse();
        response.setId(doc.getId());
        response.setFirstName(doc.getFirstName());
        response.setLastName(doc.getLastName());
        // Email intentionally excluded from public response
        response.setSpecialty(doc.getSpecialty());
        response.setContact(doc.getContact());
        response.setLocation(doc.getLocation());
        response.setDoctorType(doc.getDoctorType() != null ? doc.getDoctorType().name() : null);
        response.setAvailable(doc.isAvailable());
        response.setCheckedIn(doc.isCheckedIn());
        response.setCheckedInAt(doc.getCheckedInAt() != null ? doc.getCheckedInAt().toString() : null);
        response.setLatitude(doc.getLatitude());
        response.setLongitude(doc.getLongitude());
        response.setProfilePictureUrl(doc.getProfilePictureUrl());

        if (doc.getDoctorType() == com.myapps.healthcare.model.DoctorType.INDIVIDUAL) {
            response.setClinicName(doc.getClinicName());
            response.setClinicAddress(doc.getClinicAddress());
            response.setClinicContact(doc.getClinicContact());
            response.setClinicCity(doc.getClinicCity());
        } else if (doc.getDoctorType() == com.myapps.healthcare.model.DoctorType.HOSPITAL) {
            Optional<Hospital> hospital = hospitalRepository.findById(doc.getHospitalId());
            hospital.ifPresent(h -> {
                response.setHospitalId(h.getId());
                response.setHospitalName(h.getName());
                response.setHospitalAddress(h.getAddress());
                response.setHospitalCity(h.getCity());
            });
        }

        return response;
    }

    // --- 2. Get ALL Hospitals (verified ones first, include verification status) ---
    @GetMapping("/hospitals/all")
    public List<Hospital> getAllHospitals() {
        List<Hospital> all = hospitalRepository.findAll();
        // Sort: VERIFIED first, then PENDING, then REJECTED
        all.sort((a, b) -> {
            int orderA = a.getVerificationStatus() == com.myapps.healthcare.model.VerificationStatus.VERIFIED ? 0
                    : a.getVerificationStatus() == com.myapps.healthcare.model.VerificationStatus.PENDING ? 1 : 2;
            int orderB = b.getVerificationStatus() == com.myapps.healthcare.model.VerificationStatus.VERIFIED ? 0
                    : b.getVerificationStatus() == com.myapps.healthcare.model.VerificationStatus.PENDING ? 1 : 2;
            return Integer.compare(orderA, orderB);
        });
        return all;
    }

    // --- 3. Get a Single Hospital by ID (enriched with stats & real ratings) ---
    @GetMapping("/hospitals/{id}")
    public Map<String, Object> getHospitalById(@PathVariable String id) {
        Hospital hospital = hospitalRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Hospital not found"));

        List<Doctor> doctors = doctorRepository.findByHospitalId(id);

        // Compute real average rating from all doctors in this hospital
        double totalRating = 0;
        int totalReviewCount = 0;
        for (Doctor doc : doctors) {
            List<Review> reviews = reviewRepository.findByDoctorId(doc.getId());
            totalReviewCount += reviews.size();
            totalRating += reviews.stream().mapToInt(Review::getRating).sum();
        }
        double avgRating = totalReviewCount > 0 ? Math.round((totalRating / totalReviewCount) * 10.0) / 10.0 : 0.0;

        // Distinct specialties
        List<String> specialties = doctors.stream()
                .map(Doctor::getSpecialty)
                .filter(s -> s != null && !s.isBlank())
                .distinct()
                .sorted()
                .collect(Collectors.toList());

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("id", hospital.getId());
        result.put("name", hospital.getName());
        result.put("address", hospital.getAddress());
        result.put("city", hospital.getCity());
        result.put("contactNumber", hospital.getContactNumber());
        result.put("latitude", hospital.getLatitude());
        result.put("longitude", hospital.getLongitude());
        result.put("verificationStatus", hospital.getVerificationStatus().name());
        result.put("verified", hospital.isVerified());
        result.put("doctorCount", doctors.size());
        result.put("specialties", specialties);
        result.put("averageRating", avgRating);
        result.put("totalReviews", totalReviewCount);
        result.put("createdAt", hospital.getCreatedAt());
        return result;
    }

    // --- 4. Get Doctors belonging to a specific Hospital ---
    @GetMapping("/hospitals/{id}/doctors")
    public List<Doctor> getDoctorsByHospitalId(@PathVariable String id) {
        hospitalRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Hospital not found"));
        return doctorRepository.findByHospitalId(id);
    }

    // --- 5. Get Available Slots for a Doctor on a specific Date ---
    @GetMapping("/hospitals/doctors/{doctorId}/slots")
    public List<SlotService.SlotInfo> getAvailableSlots(@PathVariable String doctorId, @RequestParam String date) {
        LocalDate appointmentDate = LocalDate.parse(date);
        return slotService.getAvailableSlots(doctorId, appointmentDate);
    }

    // --- 6. Get Availability Summary for a single doctor ---
    @GetMapping("/doctors/{doctorId}/availability")
    public SlotService.AvailabilitySummary getDoctorAvailability(@PathVariable String doctorId) {
        return slotService.getAvailabilitySummary(doctorId);
    }

    // --- 7. Batch fetch availability for multiple doctors (capped at 50) ---
    @GetMapping("/doctors/availability-batch")
    public Map<String, SlotService.AvailabilitySummary> getDoctorsAvailabilityBatch(
            @RequestParam List<String> doctorIds) {
        // Cap at 50 to prevent abuse
        List<String> limitedIds = doctorIds.size() > 50 ? doctorIds.subList(0, 50) : doctorIds;
        Map<String, SlotService.AvailabilitySummary> result = new LinkedHashMap<>();
        for (String doctorId : limitedIds) {
            try {
                result.put(doctorId, slotService.getAvailabilitySummary(doctorId));
            } catch (Exception e) {
                // Skip doctors with errors
            }
        }
        return result;
    }

    // --- 8. Get currently checked-in doctors (optionally filtered by city) ---
    @GetMapping("/doctors/live")
    public List<DoctorResponse> getLiveDoctors(@RequestParam(required = false) String city) {
        List<Doctor> live = doctorRepository.findByCheckedInTrue();
        if (city != null && !city.isBlank()) {
            live = live.stream().filter(d -> {
                if (d.getDoctorType() == com.myapps.healthcare.model.DoctorType.INDIVIDUAL) {
                    return city.equalsIgnoreCase(d.getClinicCity());
                } else if (d.getHospitalId() != null) {
                    return hospitalRepository.findById(d.getHospitalId())
                            .map(h -> city.equalsIgnoreCase(h.getCity()))
                            .orElse(false);
                }
                return false;
            }).collect(Collectors.toList());
        }
        return live.stream()
                .map(this::enrichDoctorResponse)
                .collect(Collectors.toList());
    }

    // --- 9. Get all distinct specialties (for frontend dropdown) ---
    @GetMapping("/doctors/specialties")
    public List<String> getAllSpecialties() {
        return doctorRepository.findAll().stream()
                .map(Doctor::getSpecialty)
                .filter(s -> s != null && !s.isBlank())
                .distinct()
                .sorted()
                .collect(Collectors.toList());
    }

    // --- 10. Nearby Hospitals (Haversine) ---
    @GetMapping("/hospitals/nearby")
    public List<Map<String, Object>> getNearbyHospitals(
            @RequestParam double lat, @RequestParam double lng,
            @RequestParam(defaultValue = "25") double radiusKm) {
        List<Map<String, Object>> results = new ArrayList<>();
        for (Hospital h : hospitalRepository.findAll()) {
            if (h.getLatitude() == null || h.getLongitude() == null) continue;
            double dist = GeocodingService.haversineKm(lat, lng, h.getLatitude(), h.getLongitude());
            if (dist <= radiusKm) {
                Map<String, Object> entry = new LinkedHashMap<>();
                entry.put("id", h.getId());
                entry.put("name", h.getName());
                entry.put("address", h.getAddress());
                entry.put("city", h.getCity());
                entry.put("contactNumber", h.getContactNumber());
                entry.put("latitude", h.getLatitude());
                entry.put("longitude", h.getLongitude());
                entry.put("verificationStatus", h.getVerificationStatus() != null ? h.getVerificationStatus().name() : null);
                entry.put("distanceKm", Math.round(dist * 10.0) / 10.0);
                results.add(entry);
            }
        }
        results.sort(Comparator.comparingDouble(a -> (double) a.get("distanceKm")));
        return results;
    }

    // --- 11. Nearby Doctors / Clinics (Haversine) ---
    @GetMapping("/doctors/nearby")
    public List<Map<String, Object>> getNearbyDoctors(
            @RequestParam double lat, @RequestParam double lng,
            @RequestParam(defaultValue = "25") double radiusKm) {
        List<Map<String, Object>> results = new ArrayList<>();
        for (Doctor doc : doctorRepository.findAll()) {
            if (doc.getLatitude() == null || doc.getLongitude() == null) continue;
            double dist = GeocodingService.haversineKm(lat, lng, doc.getLatitude(), doc.getLongitude());
            if (dist <= radiusKm) {
                DoctorResponse dr = enrichDoctorResponse(doc);
                Map<String, Object> entry = new LinkedHashMap<>();
                entry.put("id", dr.getId());
                entry.put("firstName", dr.getFirstName());
                entry.put("lastName", dr.getLastName());
                entry.put("specialty", dr.getSpecialty());
                entry.put("doctorType", dr.getDoctorType());
                entry.put("clinicName", dr.getClinicName());
                entry.put("clinicAddress", dr.getClinicAddress());
                entry.put("clinicCity", dr.getClinicCity());
                entry.put("hospitalName", dr.getHospitalName());
                entry.put("latitude", doc.getLatitude());
                entry.put("longitude", doc.getLongitude());
                entry.put("checkedIn", dr.isCheckedIn());
                entry.put("available", dr.isAvailable());
                entry.put("distanceKm", Math.round(dist * 10.0) / 10.0);
                results.add(entry);
            }
        }
        results.sort(Comparator.comparingDouble(a -> (double) a.get("distanceKm")));
        return results;
    }

    // --- 12. Hospitals by city ---
    @GetMapping("/hospitals/by-city")
    public List<Hospital> getHospitalsByCity(@RequestParam String city) {
        return hospitalRepository.findByCityIgnoreCase(city.trim());
    }

    // --- 13. Doctors by city ---
    @GetMapping("/doctors/by-city")
    public List<DoctorResponse> getDoctorsByCity(@RequestParam String city) {
        List<Doctor> allDocs = doctorRepository.findAll();
        return allDocs.stream()
                .filter(d -> {
                    if (d.getDoctorType() == com.myapps.healthcare.model.DoctorType.INDIVIDUAL) {
                        return city.equalsIgnoreCase(d.getClinicCity());
                    } else if (d.getHospitalId() != null) {
                        return hospitalRepository.findById(d.getHospitalId())
                                .map(h -> city.equalsIgnoreCase(h.getCity()))
                                .orElse(false);
                    }
                    return false;
                })
                .map(this::enrichDoctorResponse)
                .collect(Collectors.toList());
    }

    // --- 14. All distinct cities (for frontend dropdown) ---
    @GetMapping("/cities")
    public List<String> getAllCities() {
        Set<String> cities = new TreeSet<>(String.CASE_INSENSITIVE_ORDER);
        hospitalRepository.findAll().stream()
                .map(Hospital::getCity)
                .filter(c -> c != null && !c.isBlank())
                .forEach(cities::add);
        doctorRepository.findAll().stream()
                .map(Doctor::getClinicCity)
                .filter(c -> c != null && !c.isBlank())
                .forEach(cities::add);
        return new ArrayList<>(cities);
    }

    // --- DTO: Enhanced Doctor Response (no email field) ---
    @Data
    public static class DoctorResponse {
        private String id;
        private String firstName;
        private String lastName;
        private String specialty;
        private String contact;
        private String location;
        private String doctorType;

        // For INDIVIDUAL doctors
        private String clinicName;
        private String clinicAddress;
        private String clinicContact;
        private String clinicCity;

        // For HOSPITAL doctors
        private String hospitalId;
        private String hospitalName;
        private String hospitalAddress;
        private String hospitalCity;

        private boolean available;

        // Live status
        private boolean checkedIn;
        private String checkedInAt;

        // Geo-coordinates for map view
        private Double latitude;
        private Double longitude;

        // Profile picture
        private String profilePictureUrl;
    }
}