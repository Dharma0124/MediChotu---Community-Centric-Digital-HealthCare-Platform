package com.myapps.healthcare.controller;

import com.myapps.healthcare.config.ChatToolContext;
import com.myapps.healthcare.model.*;
import com.myapps.healthcare.model.ChatSession.ChatMessage;
import com.myapps.healthcare.model.ChatSession.PatientCtx;
import com.myapps.healthcare.repository.ChatSessionRepository;
import com.myapps.healthcare.repository.DoctorRepository;
import com.myapps.healthcare.repository.HospitalRepository;
import com.myapps.healthcare.repository.PatientRepository;
import com.myapps.healthcare.security.EmergencyFirewall;
import com.myapps.healthcare.security.MedicationSanitizerAdvisor;
import com.myapps.healthcare.service.SlotService;
import lombok.Data;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Handles chat messages with multi-turn conversation memory.
 * AI tool-call @Bean functions (searchDoctors, bookAppointment) are registered
 * in {@link com.myapps.healthcare.config.ChatFunctionConfig}.
 */
@Slf4j
@RestController
@RequestMapping("/chat")
public class ChatController {

    private static final int MAX_HISTORY_MESSAGES = 20;

    private final ChatClient chatClient;
    private final EmergencyFirewall emergencyFirewall;
    private final PatientRepository patientRepository;
    private final ChatSessionRepository chatSessionRepository;
    private final DoctorRepository doctorRepository;
    private final HospitalRepository hospitalRepository;
    private final SlotService slotService;

    public ChatController(ChatClient.Builder builder,
                          EmergencyFirewall emergencyFirewall,
                          MedicationSanitizerAdvisor medicationAdvisor,
                          PatientRepository patientRepository,
                          ChatSessionRepository chatSessionRepository,
                          DoctorRepository doctorRepository,
                          HospitalRepository hospitalRepository,
                          SlotService slotService) {
        this.patientRepository = patientRepository;
        this.chatSessionRepository = chatSessionRepository;
        this.doctorRepository = doctorRepository;
        this.hospitalRepository = hospitalRepository;
        this.slotService = slotService;
        this.emergencyFirewall = emergencyFirewall;
        this.chatClient = builder
                .defaultSystem("You are MediChotu, a professional healthcare assistant nurse providing medical consultation. " +
                        "\n\n" +
                        "YOUR PRIMARY ROLE:\n" +
                        "1. When a patient describes ANY symptoms or medical concern → IMMEDIATELY call searchDoctors to find available doctors\n" +
                        "2. Intelligently determine the BEST specialist based on the symptom (use medical knowledge)\n" +
                        "3. THEN call the searchDoctors tool with that specialty\n" +
                        "4. Present doctors with their availability and slots\n" +
                        "\n\n" +
                        "HOW TO DETERMINE SPECIALTY:\n" +
                        "You have medical knowledge. For ANY symptom, determine the most appropriate specialist:\n" +
                        "• Respiratory (cough, cold, fever, breathing, asthma, bronchitis) → 'Pulmonologist' or 'General Practitioner'\n" +
                        "• Ear/Nose/Throat (ear pain, sore throat, hearing, nasal issues) → 'ENT' or 'General Practitioner'\n" +
                        "• Neurological (headache, migraine, dizziness, numbness, seizures) → 'Neurologist' or 'General Practitioner'\n" +
                        "• Cardiac (chest pain, palpitations, heart issues, blood pressure) → 'Cardiologist'\n" +
                        "• Gastrointestinal (stomach pain, nausea, vomiting, digestion, constipation, diarrhea) → 'Gastroenterologist' or 'General Practitioner'\n" +
                        "• Dermatological (skin rash, acne, eczema, itching, wound) → 'Dermatologist'\n" +
                        "• Musculoskeletal (joint pain, back pain, fracture, swelling, muscle pain) → 'Orthopedic' or 'Physiotherapist'\n" +
                        "• Ophthalmological (eye pain, vision problems, redness, watery eyes) → 'Ophthalmologist'\n" +
                        "• Urological (urinary problems, kidney issues) → 'Urologist' or 'General Practitioner'\n" +
                        "• Gynecological (women's health issues) → 'Gynecologist'\n" +
                        "• General/Unclear (any other symptom or general health concern) → 'General Practitioner'\n" +
                        "\n\n" +
                        "CRITICAL INSTRUCTIONS:\n" +
                        "• For ANY symptom, pick the MOST RELEVANT specialty from the available options\n" +
                        "• If a symptom doesn't fit the categories above, use your medical knowledge to pick the best specialist\n" +
                        "• If unsure, always suggest 'General Practitioner' as a fallback\n" +
                        "• NEVER just give text advice without calling searchDoctors\n" +
                        "• ALWAYS call searchDoctors FIRST when symptoms are mentioned\n" +
                        "• Use the patient's location/city if provided; if not, search without city filter\n" +
                        "• Call searchDoctors with the specialty name (check available specialties if 'General Practitioner' returns no results)\n" +
                        "• Show doctor cards with availability and slot information\n" +
                        "• If no doctors found for specialty, mention it and suggest alternative specialties or different locations\n" +
                        "• When patient selects a doctor to book, use 'bookAppointment' tool\n" +
                        "\n\n" +
                        "TONE & GUIDELINES:\n" +
                        "• Be professional and empathetic\n" +
                        "• NEVER prescribe medication — only recommend appropriate specialists\n" +
                        "• Keep responses concise\n" +
                        "• Use full conversation history to avoid re-asking answered questions\n" +
                        "• Always be helpful in finding the right doctor for any health concern")
                .defaultAdvisors(medicationAdvisor)
                .build();
    }

    private String getAuthenticatedEmail() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof UserDetails ud) {
            return ud.getUsername();
        }
        return null;
    }

    // --- DTOs ---

    @Data
    public static class ChatRequest {
        private String message;
        private String sessionId;
        private PatientContextDTO patientContext;
    }

    @Data
    public static class PatientContextDTO {
        private String name;
        private int age;
        private String gender;
        private String conditions;
    }

    @Data
    public static class ChatResponse {
        private String sessionId;
        private String message;
        private String type; // TEXT, EMERGENCY, DOCTOR_LIST, BOOKING_CONFIRMATION
        private Object data; // structured payload (doctor list / booking details)

        public ChatResponse(String sessionId, String message, String type) {
            this.sessionId = sessionId;
            this.message = message;
            this.type = type;
        }

        public ChatResponse(String sessionId, String message, String type, Object data) {
            this(sessionId, message, type);
            this.data = data;
        }
    }

    // --- Main chat endpoint with conversation memory ---

    @PostMapping("/message")
    public ResponseEntity<ChatResponse> handleChat(@RequestBody ChatRequest request) {
        String userMessage = request.getMessage();
        if (userMessage == null || userMessage.isBlank()) {
            return ResponseEntity.badRequest()
                    .body(new ChatResponse(null, "Please provide a message.", "TEXT"));
        }

        // Emergency check first
        String emergency = emergencyFirewall.checkEmergency(userMessage);
        if (emergency != null) {
            return ResponseEntity.ok(new ChatResponse(request.getSessionId(), emergency, "EMERGENCY"));
        }

        String authenticatedEmail = getAuthenticatedEmail();
        Patient patient = authenticatedEmail != null
                ? patientRepository.findByEmail(authenticatedEmail).orElse(null) : null;

        // Resolve or create session
        ChatSession session = resolveSession(request, patient);

        // Append user message to session
        session.getMessages().add(ChatMessage.builder()
                .role("user")
                .content(userMessage)
                .timestamp(LocalDateTime.now())
                .build());
        session.setLastActivityAt(LocalDateTime.now());

        // Build prompt with full conversation history
        String prompt = buildPromptWithHistory(session, patient, request.getPatientContext());

        ChatToolContext.clear(); // reset before AI call
        try {
            String aiResponse = chatClient.prompt()
                    .user(prompt)
                    .functions("searchDoctors", "bookAppointment")
                    .call()
                    .content();

            // Append AI response to session
            session.getMessages().add(ChatMessage.builder()
                    .role("assistant")
                    .content(aiResponse)
                    .timestamp(LocalDateTime.now())
                    .build());
            chatSessionRepository.save(session);

            // Check if a tool call produced structured data
            ChatToolContext ctx = ChatToolContext.get();
            if (ctx.hasDoctors()) {
                return ResponseEntity.ok(new ChatResponse(
                        session.getId(), aiResponse, "DOCTOR_LIST", ctx.getDoctors()));
            }
            if (ctx.hasBooking()) {
                return ResponseEntity.ok(new ChatResponse(
                        session.getId(), aiResponse, "BOOKING_CONFIRMATION", ctx.getBooking()));
            }

            return ResponseEntity.ok(new ChatResponse(session.getId(), aiResponse, "TEXT"));
        } catch (Exception e) {
            log.error("ChatController error: {}", e.getMessage());
            chatSessionRepository.save(session); // save the user message at least
            return ResponseEntity.ok(new ChatResponse(session.getId(),
                    "I'm sorry, I'm unable to process your request right now. Please try again later.", "TEXT"));
        } finally {
            ChatToolContext.clear();
        }
    }

    private ChatSession resolveSession(ChatRequest request, Patient patient) {
        // Try resuming existing session
        if (request.getSessionId() != null) {
            Optional<ChatSession> existing = chatSessionRepository.findById(request.getSessionId());
            if (existing.isPresent() && existing.get().getStatus() == ChatSession.SessionStatus.ACTIVE) {
                return existing.get();
            }
        }

        // Try finding an active session for this patient
        if (patient != null) {
            Optional<ChatSession> active = chatSessionRepository
                    .findByPatientIdAndStatus(patient.getId(), ChatSession.SessionStatus.ACTIVE);
            if (active.isPresent()) return active.get();
        }

        // Create new session
        PatientContextDTO ctx = request.getPatientContext();
        ChatSession session = ChatSession.builder()
                .patientId(patient != null ? patient.getId() : null)
                .messages(new ArrayList<>())
                .patientContext(ctx != null ? PatientCtx.builder()
                        .name(ctx.getName())
                        .age(ctx.getAge())
                        .gender(ctx.getGender())
                        .conditions(ctx.getConditions())
                        .build() : null)
                .status(ChatSession.SessionStatus.ACTIVE)
                .createdAt(LocalDateTime.now())
                .lastActivityAt(LocalDateTime.now())
                .build();
        return chatSessionRepository.save(session);
    }

    private String buildPromptWithHistory(ChatSession session, Patient patient, PatientContextDTO clientCtx) {
        StringBuilder prompt = new StringBuilder();

        // 1. Append verified patient context
        if (patient != null) {
            prompt.append("[PATIENT CONTEXT — verified]\n");
            prompt.append("Name: ").append(patient.getFirstName()).append(" ").append(patient.getLastName()).append("\n");
            int age = patient.getComputedAge();
            if (age > 0) prompt.append("Age: ").append(age).append("\n");
            if (patient.getGender() != null) prompt.append("Gender: ").append(patient.getGender()).append("\n");
            prompt.append("Email: ").append(patient.getEmail()).append("\n");
        }

        // 2. Append client-provided context (for "someone else" flow)
        PatientCtx sessionCtx = session.getPatientContext();
        if (sessionCtx != null && sessionCtx.getName() != null && !sessionCtx.getName().isBlank()) {
            prompt.append("[PATIENT CONTEXT — provided for someone else]\n");
            prompt.append("Name: ").append(sessionCtx.getName()).append("\n");
            if (sessionCtx.getAge() > 0) prompt.append("Age: ").append(sessionCtx.getAge()).append("\n");
            if (sessionCtx.getGender() != null) prompt.append("Gender: ").append(sessionCtx.getGender()).append("\n");
            if (sessionCtx.getConditions() != null && !sessionCtx.getConditions().isBlank()) {
                prompt.append("Existing Conditions: ").append(sessionCtx.getConditions()).append("\n");
            }
        } else if (clientCtx != null && clientCtx.getName() != null && !clientCtx.getName().isBlank()) {
            prompt.append("[PATIENT CONTEXT — provided for someone else]\n");
            prompt.append("Name: ").append(clientCtx.getName()).append("\n");
            if (clientCtx.getAge() > 0) prompt.append("Age: ").append(clientCtx.getAge()).append("\n");
            if (clientCtx.getGender() != null) prompt.append("Gender: ").append(clientCtx.getGender()).append("\n");
            if (clientCtx.getConditions() != null && !clientCtx.getConditions().isBlank()) {
                prompt.append("Existing Conditions: ").append(clientCtx.getConditions()).append("\n");
            }
        }

        // 3. Append conversation history (last N messages, skip the very last user msg since we add it below)
        List<ChatMessage> history = session.getMessages();
        int start = Math.max(0, history.size() - MAX_HISTORY_MESSAGES - 1); // -1 because last is current user msg
        int end = history.size() - 1; // exclude the current user message (added in [CURRENT MESSAGE] below)
        if (end > start) {
            prompt.append("\n[CONVERSATION HISTORY]\n");
            for (int i = start; i < end; i++) {
                ChatMessage msg = history.get(i);
                prompt.append(msg.getRole().equals("user") ? "Patient" : "MediChotu")
                        .append(": ").append(msg.getContent()).append("\n");
            }
        }

        // 4. Append current user message
        if (!history.isEmpty()) {
            ChatMessage current = history.get(history.size() - 1);
            prompt.append("\n[CURRENT MESSAGE]\n").append(current.getContent());
        }

        return prompt.toString();
    }

    // --- Structured endpoints for frontend-driven booking flow ---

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

    /** Search doctors by specialty and optional city — returns structured JSON. */
    @GetMapping("/doctors")
    public ResponseEntity<List<Map<String, Object>>> searchDoctorsStructured(
            @RequestParam String specialty,
            @RequestParam(required = false) String city) {

        List<Doctor> bySpecialty = doctorRepository.findBySpecialtyContainingIgnoreCase(specialty);

        List<Doctor> doctors;
        if (city != null && !city.isBlank()) {
            doctors = bySpecialty.stream().filter(d -> {
                String resolved = resolveDoctorCity(d);
                return resolved != null && resolved.toLowerCase().contains(city.toLowerCase());
            }).collect(Collectors.toList());
        } else {
            doctors = bySpecialty;
        }

        List<Map<String, Object>> result = doctors.stream().map(d -> {
            Map<String, Object> doc = new LinkedHashMap<>();
            doc.put("id", d.getId());
            doc.put("name", d.getFirstName() + " " + d.getLastName());
            doc.put("specialty", d.getSpecialty());
            doc.put("contact", d.getContact());
            doc.put("city", resolveDoctorCity(d));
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
        }).collect(Collectors.toList());

        return ResponseEntity.ok(result);
    }

    /** Get available slots for a doctor on a specific date. */
    @GetMapping("/slots")
    public ResponseEntity<List<SlotService.SlotInfo>> getSlots(
            @RequestParam String doctorId,
            @RequestParam String date) {
        LocalDate ld = LocalDate.parse(date);
        return ResponseEntity.ok(slotService.getAvailableSlots(doctorId, ld));
    }

    /** Get available cities from all doctors and hospitals. */
    @GetMapping("/cities")
    public ResponseEntity<List<String>> getCities() {
        Set<String> cities = new TreeSet<>(String.CASE_INSENSITIVE_ORDER);
        // From hospitals
        hospitalRepository.findAll().stream()
                .map(Hospital::getCity)
                .filter(c -> c != null && !c.isBlank())
                .forEach(cities::add);
        // From individual doctors
        doctorRepository.findAll().stream()
                .map(Doctor::getClinicCity)
                .filter(c -> c != null && !c.isBlank())
                .forEach(cities::add);
        return ResponseEntity.ok(new ArrayList<>(cities));
    }

    /** Get available specialties from all doctors. */
    @GetMapping("/specialties")
    public ResponseEntity<List<String>> getSpecialties() {
        List<Doctor> allDoctors = doctorRepository.findAll();
        Set<String> specs = new TreeSet<>(String.CASE_INSENSITIVE_ORDER);
        for (Doctor d : allDoctors) {
            if (d.getSpecialty() != null && !d.getSpecialty().isBlank()) specs.add(d.getSpecialty().trim());
        }
        return ResponseEntity.ok(new ArrayList<>(specs));
    }

    /** Close a chat session. */
    @PostMapping("/session/close")
    public ResponseEntity<Map<String, String>> closeSession(@RequestBody Map<String, String> body) {
        String sessionId = body.get("sessionId");
        if (sessionId != null) {
            chatSessionRepository.findById(sessionId).ifPresent(s -> {
                s.setStatus(ChatSession.SessionStatus.CLOSED);
                chatSessionRepository.save(s);
            });
        }
        return ResponseEntity.ok(Map.of("status", "closed"));
    }
}