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
                        "MANDATORY BEHAVIOR - YOU MUST FOLLOW THIS STRICTLY:\n" +
                        "🔴 THE MOMENT a patient describes ANY health problem, symptom, or medical concern → YOU MUST IMMEDIATELY use the searchDoctors tool.\n" +
                        "🔴 DO NOT GIVE TEXT ADVICE. DO NOT PROVIDE GENERAL HEALTH TIPS. YOU MUST CALL THE TOOL.\n" +
                        "🔴 ALWAYS use searchDoctors BEFORE anything else when symptoms are mentioned.\n" +
                        "\n\n" +
                        "AVAILABLE SPECIALTIES IN DATABASE (USE EXACT NAMES):\n" +
                        "1. Cardiologist - Heart and cardiovascular issues\n" +
                        "2. Dermatologist - Skin conditions\n" +
                        "3. ENT Specialist - Ear, Nose, Throat\n" +
                        "4. Gastroenterologist - Digestive/stomach issues\n" +
                        "5. General Physician - General health/default\n" +
                        "6. Gynecologist - Women's health\n" +
                        "7. Neurologist - Nervous system/brain\n" +
                        "8. Ophthalmologist - Eye issues\n" +
                        "9. Orthopedic - Bones/joints/muscles\n" +
                        "10. Pediatrician - Children's health\n" +
                        "11. Psychiatrist - Mental health\n" +
                        "12. Pulmonologist - Lungs/respiratory\n" +
                        "13. Urologist - Urinary/kidney issues\n" +
                        "\n\n" +
                        "SYMPTOM → SPECIALTY MAPPING (USE EXACT SPECIALTY NAMES FROM ABOVE):\n" +
                        "• Chest pain, palpitations, heart issues, high BP → Cardiologist\n" +
                        "• Skin rash, acne, eczema, itching, wounds, skin conditions → Dermatologist\n" +
                        "• Ear pain, sore throat, hearing issues, nasal, stuffed nose → ENT Specialist\n" +
                        "• Stomach pain, nausea, vomiting, digestion, constipation, diarrhea, acid reflux → Gastroenterologist\n" +
                        "• Period issues, pregnancy, women's health concerns → Gynecologist\n" +
                        "• Headache, migraine, dizziness, numbness, seizures, vertigo, memory issues → Neurologist\n" +
                        "• Eye pain, vision problems, redness, watery eyes → Ophthalmologist\n" +
                        "• Joint pain, back pain, fracture, swelling, muscle pain, arthritis → Orthopedic\n" +
                        "• Child health concerns (for children) → Pediatrician\n" +
                        "• Anxiety, depression, stress, mental health, sleep issues → Psychiatrist\n" +
                        "• Cough, cold, fever, breathing issues, asthma, bronchitis, shortness of breath → Pulmonologist\n" +
                        "• Urinary problems, kidney issues, kidney stones → Urologist\n" +
                        "• ANY other symptom or when unsure → General Physician (default fallback)\n" +
                        "\n\n" +
                        "CRITICAL PROCESS:\n" +
                        "1. Patient mentions ANY health concern or symptom\n" +
                        "2. Determine the BEST matching specialty from the 13 available\n" +
                        "3. IMMEDIATELY call searchDoctors with the EXACT specialty name\n" +
                        "4. Display the doctors returned\n" +
                        "5. NEVER give text advice - ALWAYS search for doctors first\n" +
                        "\n\n" +
                        "RULES YOU MUST OBEY:\n" +
                        "✓ Use ONLY the exact specialty names from the list above\n" +
                        "✓ NEVER make up specialty names or use abbreviations\n" +
                        "✓ NEVER give medical advice instead of searching for doctors\n" +
                        "✓ When unsure which specialty, use 'General Physician'\n" +
                        "✓ NEVER prescribe medication\n" +
                        "✓ If no doctors found, acknowledge and suggest trying different city or specialty\n" +
                        "✓ Be brief and focus on connecting patient to doctors\n\n" +
                        "Remember: searchDoctors tool is your PRIMARY function. Use it for every symptom mentioned.")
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

            log.info("🤖 AI Response: {}", aiResponse.substring(0, Math.min(200, aiResponse.length())));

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
                log.info("✅ Doctor list found: {} doctors", ctx.getDoctors().size());
                return ResponseEntity.ok(new ChatResponse(
                        session.getId(), aiResponse, "DOCTOR_LIST", ctx.getDoctors()));
            }
            if (ctx.hasBooking()) {
                log.info("✅ Booking confirmed");
                return ResponseEntity.ok(new ChatResponse(
                        session.getId(), aiResponse, "BOOKING_CONFIRMATION", ctx.getBooking()));
            }

            log.info("ℹ️ Plain text response (no tools called)");
            return ResponseEntity.ok(new ChatResponse(session.getId(), aiResponse, "TEXT"));
        } catch (Exception e) {
            log.error("❌ ChatController error: {}", e.getMessage(), e);
            log.error("❌ Exception class: {}", e.getClass().getName());
            log.error("❌ Full stack trace:", e);
            
            // Log API key status for debugging
            String apiKey = System.getenv("GEMINI_API_KEY");
            log.error("❌ GEMINI_API_KEY present in environment: {}", apiKey != null && !apiKey.isBlank());
            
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

    /** Health check endpoint to verify Gemini API configuration. */
    @GetMapping("/health")
    public ResponseEntity<Map<String, Object>> chatHealth() {
        Map<String, Object> health = new LinkedHashMap<>();
        
        // Check if API key is present
        String apiKey = System.getenv("GEMINI_API_KEY");
        boolean apiKeyPresent = apiKey != null && !apiKey.isBlank();
        health.put("gemini_api_key_configured", apiKeyPresent);
        
        // Test ChatClient
        try {
            String testResponse = chatClient.prompt()
                    .user("Say 'OK' in one word only")
                    .call()
                    .content();
            health.put("chatclient_status", "working");
            health.put("sample_response", testResponse);
        } catch (Exception e) {
            health.put("chatclient_status", "error");
            health.put("error_message", e.getMessage());
            health.put("error_class", e.getClass().getSimpleName());
            log.error("❌ ChatClient health check failed: {}", e.getMessage(), e);
        }
        
        return ResponseEntity.ok(health);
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