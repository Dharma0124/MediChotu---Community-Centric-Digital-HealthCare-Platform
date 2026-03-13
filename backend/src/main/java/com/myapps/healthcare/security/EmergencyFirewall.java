package com.myapps.healthcare.security;

import org.ahocorasick.trie.Trie;
import org.ahocorasick.trie.Emit;
import org.springframework.stereotype.Component;
import jakarta.annotation.PostConstruct;
import java.util.Collection;

/**
 * High-speed Emergency Triage Scanner using Aho-Corasick.
 * Detects life-threatening keywords in microseconds to bypass AI latency.
 */
@Component
public class EmergencyFirewall {

    private Trie redFlagTrie;

    @PostConstruct
    public void init() {
        // Build the Trie automaton during server startup.
        // This makes the search O(n) regardless of the number of keywords.
        this.redFlagTrie = Trie.builder()
                .ignoreCase()
                .ignoreOverlaps()
                .onlyWholeWords() // Ensures 'pain' doesn't match 'paint'
                .addKeyword("chest pain")
                .addKeyword("cannot breathe")
                .addKeyword("shortness of breath")
                .addKeyword("unconscious")
                .addKeyword("heavy bleeding")
                .addKeyword("seizure")
                .addKeyword("stroke symptoms")
                .addKeyword("poisoning")
                .addKeyword("heart attack")
                .addKeyword("suicidal")
                .addKeyword("broken bone")
                .build();
    }

    /**
     * Scans the user message for emergency red flags.
     * @param userMessage The message typed by the patient.
     * @return An emergency response string if a match is found, otherwise null.
     */
    public String checkEmergency(String userMessage) {
        if (userMessage == null || userMessage.isEmpty()) {
            return null;
        }

        // Perform a high-speed scan
        Collection<Emit> matches = redFlagTrie.parseText(userMessage);
        
        if (!matches.isEmpty()) {
            // Get the first detected critical symptom for the warning message
            String detectedSymptom = matches.iterator().next().getKeyword();
            
            return "🚨 EMERGENCY ALERT: I've detected a critical symptom: '" + detectedSymptom + "'. " +
                   "\n\nThis platform is not for emergency use. Please stop this chat and call " +
                   "emergency services (108) or go to the nearest ER immediately.";
        }
        
        return null; // No critical red flags found
    }
}