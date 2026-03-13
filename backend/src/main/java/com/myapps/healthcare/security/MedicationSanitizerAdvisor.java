package com.myapps.healthcare.security;

import org.ahocorasick.trie.Trie;
import org.ahocorasick.trie.Emit;
import org.springframework.ai.chat.client.advisor.api.CallAroundAdvisor;
import org.springframework.ai.chat.client.advisor.api.CallAroundAdvisorChain;
import org.springframework.ai.chat.client.advisor.api.AdvisedRequest;
import org.springframework.ai.chat.client.advisor.api.AdvisedResponse;
import org.springframework.ai.chat.messages.AssistantMessage;
import org.springframework.ai.chat.model.ChatResponse;
import org.springframework.ai.chat.model.Generation;
import org.springframework.stereotype.Component;

import java.util.Collection;
import java.util.List;

@Component
public class MedicationSanitizerAdvisor implements CallAroundAdvisor {

    private final Trie drugTrie;

    public MedicationSanitizerAdvisor() {
        this.drugTrie = Trie.builder()
                .ignoreCase()
                .addKeyword("paracetamol")
                .addKeyword("aspirin")
                .addKeyword("ibuprofen")
                .addKeyword("crocin")
                .addKeyword("antibiotic")
                .build();
    }

    @Override
    public AdvisedResponse aroundCall(AdvisedRequest advisedRequest, CallAroundAdvisorChain chain) {
        // 1. Forward the request to get the response from Gemini
        AdvisedResponse advisedResponse = chain.nextAroundCall(advisedRequest);
        
        // 2. Extract content from the result
        String content = advisedResponse.response().getResult().getOutput().getText();

        // 3. Scan for drugs
        Collection<Emit> matches = drugTrie.parseText(content);
        
        if (!matches.isEmpty()) {
            // 4. Create a sanitized response if a match is found
            String sanitizedText = "I cannot recommend specific medications. Please consult a doctor.";
            
            AssistantMessage sanitizedMessage = new AssistantMessage(sanitizedText);
            Generation generation = new Generation(sanitizedMessage);
            ChatResponse sanitizedChatResponse = new ChatResponse(List.of(generation));
            
            // Return the modified response
            return AdvisedResponse.from(advisedResponse)
                    .response(sanitizedChatResponse)
                    .build();
        }

        return advisedResponse;
    }

    @Override
    public int getOrder() {
        return 0;
    }

    @Override
    public String getName() {
        return "MedicationSanitizerAdvisor";
    }
}