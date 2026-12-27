package com.documind.ai.service;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class GeminiServiceTest {

    @Test
    void extractsTextFromValidGeminiPayload() {
        String body = "{\"candidates\":[{\"content\":{\"parts\":[{\"text\":\"The answer is 8.1/10.\","
                + "\"thoughtSignature\":\"abc\"}]}}]}";
        assertEquals("The answer is 8.1/10.", GeminiService.extractAnswer(body));
    }

    @Test
    void rejectsEmptyBlankMalformedAndMissingCandidates() {
        String[] badPayloads = {
                "{}",
                "{\"candidates\":[]}",
                "{\"candidates\":[{}]}",
                "{\"candidates\":[{\"content\":{\"parts\":[]}}]}",
                "{\"candidates\":[{\"content\":{\"parts\":[{\"thoughtSignature\":\"abc\"}]}}]}",
                "{\"candidates\":[{\"content\":{\"parts\":[{\"text\":\"   \"}]}}]}",
                "not-json"
        };
        for (String payload : badPayloads) {
            assertThrows(GeminiService.EmptyAnswerException.class,
                    () -> GeminiService.extractAnswer(payload),
                    "Expected EmptyAnswerException for: " + payload);
        }
    }
}
